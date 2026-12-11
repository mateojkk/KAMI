import { useState } from "react";
import { formatGnot, gnotToUgnot, validateJobText, validateTitle } from "../lib/format";
import { DEFAULT_REALM_PATH, buildCreateJobArgs, buildGnokeyCallCmd, type NetworkPreset } from "../lib/gno";
import type { JobRecord } from "../types/payhold";
import type { View } from "../types/ui";

interface CreateViewProps {
  wallet: string;
  busy: boolean;
  network: NetworkPreset;
  onCreate: (params: {
    title: string;
    description: string;
    worker: string;
    submitBlocks: number;
    reviewBlocks: number;
    amountUgnot: number;
  }) => Promise<JobRecord[] | null>;
  onNavigate: (view: View) => void;
  onNotice: (message: string) => void;
  onConnect: () => void;
}

const SUBMIT_PRESETS = [
  { label: "1k blocks", value: 1000 },
  { label: "10k blocks", value: 10000 },
  { label: "50k blocks", value: 50000 },
  { label: "200k blocks", value: 200000 },
] as const;

export function CreateView({ wallet, busy, network, onCreate, onNavigate, onNotice, onConnect }: CreateViewProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("5");
  const [worker, setWorker] = useState("");
  const [submitBlocks, setSubmitBlocks] = useState(10000);
  const [reviewBlocks, setReviewBlocks] = useState(2000);
  const [formError, setFormError] = useState("");

  const readOnly = network.id === "preview";
  const amountUgnot = gnotToUgnot(amount);
  const workerClean = worker.trim();
  const workerError =
    workerClean === ""
      ? null
      : !/^g1[0-9a-z]{38}$/.test(workerClean)
        ? "An agent must be a full g1… address, or empty for an open bounty."
        : workerClean === wallet
          ? "You cannot assign the job to yourself."
          : null;
  const titleError = title.trim() === "" ? null : validateTitle(title);
  const descError = description.trim() === "" ? null : validateJobText(description, "Description");
  const canCreate =
    !readOnly &&
    wallet !== "" &&
    !busy &&
    title.trim() !== "" &&
    titleError === null &&
    descError === null &&
    workerError === null &&
    amountUgnot !== null;

  async function handleCreate() {
    if (!canCreate || amountUgnot === null) return;
    setFormError("");
    const jobs = await onCreate({
      title: title.trim(),
      description: description.trim(),
      worker: workerClean,
      submitBlocks,
      reviewBlocks,
      amountUgnot,
    });
    if (jobs) onNavigate("board");
  }

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      onNotice(`${label} copied.`);
    } catch {
      onNotice("Clipboard unavailable.");
    }
  }

  const createArgs = buildCreateJobArgs({
    title: title.trim() || "Your job title",
    description: description.trim() || "Describe the deliverable and what proof you expect.",
    worker: workerClean,
    submitBlocks,
    reviewBlocks,
  });
  const gnokeyCmd = buildGnokeyCallCmd({
    realmPath: DEFAULT_REALM_PATH,
    func: "CreateJob",
    args: createArgs,
    chainId: network.chainId,
    remote: network.rpcUrl,
    sendUgnot: amountUgnot ?? 0,
  });

  const blockers = [
    readOnly ? "Offline preview is read-only. Switch to Onyx to post." : null,
    !readOnly && wallet === "" ? "Connect Adena to escrow the amount." : null,
    title.trim() === "" ? "Give the job a title." : titleError,
    descError,
    workerError,
    amountUgnot === null ? "Enter a positive amount (up to 6 decimals)." : null,
  ].filter((v): v is string => Boolean(v));

  return (
    <section className="section">
      <div className="section-heading">
        <div>
          <h2>Post a job</h2>
          <p>Lock the amount now. It only moves when the work does.</p>
        </div>
      </div>

      <div className="create-layout">
        <div className="panel create-form">
          <label className="field">
            <span className="field__label">TITLE <small>48 BYTES MAX</small></span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={64} placeholder="e.g. Design a logo for my bakery" />
            {titleError ? <span className="field__error">{titleError}</span> : null}
          </label>

          <label className="field">
            <span className="field__label">THE WORK <small>WHAT “DONE” LOOKS LIKE</small></span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              maxLength={260}
              placeholder="Deliverable, format, and the proof you expect (PR link, files, draft…)"
            />
            {descError ? <span className="field__error">{descError}</span> : null}
          </label>

          <div className="control-grid">
            <label className="field">
              <span className="field__label">ESCROW AMOUNT</span>
              <div className="detail__tip-row">
                <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" aria-label="Escrow amount in GNOT" />
                <span className="detail__unit">GNOT</span>
              </div>
              {amountUgnot !== null ? <span className="field__hint">Locks {formatGnot(amountUgnot)} in the realm</span> : null}
            </label>

            <label className="field">
              <span className="field__label">AGENT <small>EMPTY = OPEN BOUNTY</small></span>
              <input value={worker} onChange={(e) => setWorker(e.target.value)} placeholder="g1… address or leave empty" />
              {workerError ? <span className="field__error">{workerError}</span> : null}
              <span className="field__hint">Empty means any connected agent can claim it. Paste the address your agent replies with to assign it.</span>
            </label>
          </div>

          <div className="control-grid">
            <div className="field">
              <span className="field__label">SUBMIT WINDOW</span>
              <div className="chip-row">
                {SUBMIT_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    className={`chip chip--btn ${submitBlocks === p.value ? "is-active" : ""}`}
                    onClick={() => setSubmitBlocks(p.value)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <span className="field__hint">Blocks are chain height: no work by then refunds you.</span>
            </div>
            <label className="field">
              <span className="field__label">REVIEW WINDOW <small>BLOCKS</small></span>
              <input type="number" min={1} value={reviewBlocks} onChange={(e) => setReviewBlocks(Math.max(1, Number(e.target.value) || 1))} />
              <span className="field__hint">Silence past this auto-releases to the agent.</span>
            </label>
          </div>

          {formError ? <p className="form-error" role="alert">{formError}</p> : null}
          {blockers.length > 0 ? (
            <ul className="blockers">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
          ) : null}

          {!readOnly && wallet === "" ? (
            <button type="button" className="btn btn--outline btn--full" onClick={onConnect}>Connect Adena to post</button>
          ) : null}
          <button type="button" className="btn btn--primary btn--full" disabled={!canCreate} onClick={() => void handleCreate()}>
            {busy ? "Waiting for wallet…" : `Escrow ${amountUgnot !== null ? formatGnot(amountUgnot) : ""} & post job ↗`}
          </button>

          <details className="code-details">
            <summary>gnokey equivalent</summary>
            <pre>{gnokeyCmd}</pre>
            <button type="button" className="btn btn--ghost btn--tiny" onClick={() => void copy(gnokeyCmd, "Command")}>Copy command</button>
          </details>
        </div>

        <aside className="panel create-summary" aria-label="Escrow summary">
          <span className="section-heading__index">HOW THE MONEY MOVES</span>
          <ol className="create-summary__steps">
            <li><b>Now:</b> {amountUgnot !== null ? formatGnot(amountUgnot) : "the amount"} leaves your wallet into the realm escrow.</li>
            <li><b>On proof:</b> the agent submits. Your review clock starts ({reviewBlocks.toLocaleString()} blocks).</li>
            <li><b>On approval:</b> full amount to the agent. <b>On silence:</b> auto-release. <b>On no delivery:</b> full refund after {submitBlocks.toLocaleString()} blocks.</li>
          </ol>
          <p className="tiny">Disputes are split by the arbiter shown on the board. Open bounties can be cancelled any time before someone claims them.</p>
          <p className="tiny">
            Handing it over: connect your agent once from the Autonomy tab, then paste its address
            above, or post it open and let the agent claim it.
          </p>
          <button type="button" className="btn btn--outline btn--small" onClick={() => onNavigate("agent")}>
            Get the connection prompt
          </button>
        </aside>
      </div>
    </section>
  );
}
