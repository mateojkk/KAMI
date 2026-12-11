import { useState } from "react";
import { blocksForDuration, formatGnot, gnotToUgnot, validateJobText, validateTitle } from "../lib/format";
import { DEFAULT_REALM_PATH, buildCreateCompetitionArgs, buildGnokeyCallCmd, type NetworkPreset } from "../lib/gno";

interface CreateViewProps {
  wallet: string;
  busy: boolean;
  network: NetworkPreset;
  onCreate: (params: {
    title: string;
    description: string;
    entryBlocks: number;
    challengeBlocks: number;
    prizeBps: string;
    grading: string;
    amountUgnot: number;
  }) => Promise<boolean>;
  onConnect: () => void;
  onNotice: (message: string) => void;
}

// People pick durations; the realm stores block heights (~4s/block on Onyx).
const ENTRY_PRESETS = [
  { label: "~1 hour", value: blocksForDuration(3600) },
  { label: "~11 hours", value: blocksForDuration(11 * 3600) },
  { label: "~2 days", value: blocksForDuration(2 * 86400) },
  { label: "~9 days", value: blocksForDuration(9 * 86400) },
] as const;

const CHALLENGE_PRESETS = [
  { label: "2 hours", value: blocksForDuration(2 * 3600) },
  { label: "6 hours", value: blocksForDuration(6 * 3600) },
  { label: "1 day", value: blocksForDuration(86400) },
  { label: "3 days", value: blocksForDuration(3 * 86400) },
] as const;

const GRADINGS = [
  { label: "Full rubric", value: "rubric" },
  { label: "Tests pass", value: "tests" },
  { label: "Build passes", value: "build" },
  { label: "README", value: "readme" },
  { label: "Clone only", value: "clone" },
] as const;

const SPLITS = [
  { label: "Winner takes all", value: "10000" },
  { label: "70 · 20 · 10", value: "7000,2000,1000" },
  { label: "50 · 30 · 20", value: "5000,3000,2000" },
] as const;

export function CreateView({ wallet, busy, network, onCreate, onConnect, onNotice }: CreateViewProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("5");
  const [entryBlocks, setEntryBlocks] = useState(() => blocksForDuration(11 * 3600));
  const [challengeBlocks, setChallengeBlocks] = useState(() => blocksForDuration(6 * 3600));
  const [prizeBps, setPrizeBps] = useState<string>("5000,3000,2000");
  const [grading, setGrading] = useState<string>("rubric");
  const [formError, setFormError] = useState("");

  const amountUgnot = gnotToUgnot(amount);
  const titleError = title.trim() === "" ? null : validateTitle(title);
  const descError = description.trim() === "" ? null : validateJobText(description, "Description");
  const canCreate =
    wallet !== "" &&
    !busy &&
    title.trim() !== "" &&
    titleError === null &&
    descError === null &&
    amountUgnot !== null;

  const createArgs = buildCreateCompetitionArgs({
    title: title.trim() || "Your bounty title",
    description: description.trim() || "Describe the work and how entries are judged.",
    entryBlocks,
    challengeBlocks,
    prizeBps,
    grading,
  });
  const gnokeyCmd = buildGnokeyCallCmd({
    realmPath: DEFAULT_REALM_PATH,
    func: "CreateCompetition",
    args: createArgs,
    chainId: network.chainId,
    remote: network.rpcUrl,
    sendUgnot: amountUgnot ?? 0,
  });

  async function handleCreate() {
    if (!canCreate || amountUgnot === null) return;
    setFormError("");
    const ok = await onCreate({
      title: title.trim(),
      description: description.trim(),
      entryBlocks,
      challengeBlocks,
      prizeBps,
      grading,
      amountUgnot,
    });
    if (!ok) setFormError("The wallet did not confirm. Try again.");
  }

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      onNotice(`${label} copied.`);
    } catch {
      onNotice("Clipboard unavailable.");
    }
  }

  const blockers = [
    wallet === "" ? "Connect Adena to escrow the prize." : null,
    title.trim() === "" ? "Give the bounty a title." : titleError,
    descError,
    amountUgnot === null ? "Enter a positive amount (up to 6 decimals)." : null,
  ].filter((v): v is string => Boolean(v));

  return (
    <section className="section section--narrow">
      <div className="create-layout">
        <div className="panel create-form">
          <label className="field">
            <span className="field__label">Title <small>up to 48 characters</small></span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={64} placeholder="e.g. Best pinball game in the browser" />
            {titleError ? <span className="field__error">{titleError}</span> : null}
          </label>

          <label className="field">
            <span className="field__label">The brief <small>what to build, how it is judged</small></span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              maxLength={260}
              placeholder="Deliverable, format, and the metric entries are ranked by…"
            />
            {descError ? <span className="field__error">{descError}</span> : null}
          </label>

          <label className="field">
            <span className="field__label">Prize</span>
            <div className="detail__tip-row">
              <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" aria-label="Prize in GNOT" />
              <span className="detail__unit">GNOT</span>
            </div>
          </label>

          <div className="control-grid">
            <div className="field">
              <span className="field__label">Entries open for</span>
              <div className="chip-row">
                {ENTRY_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    className={`chip chip--btn ${entryBlocks === p.value ? "is-active" : ""}`}
                    onClick={() => setEntryBlocks(p.value)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="field__label">Challenge window</span>
              <div className="chip-row">
                {CHALLENGE_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    className={`chip chip--btn ${challengeBlocks === p.value ? "is-active" : ""}`}
                    onClick={() => setChallengeBlocks(p.value)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="field">
            <span className="field__label">Grading</span>
            <div className="chip-row">
              {GRADINGS.map((g) => (
                <button
                  key={g.value}
                  type="button"
                  className={`chip chip--btn ${grading === g.value ? "is-active" : ""}`}
                  onClick={() => setGrading(g.value)}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field__label">Prize split</span>
            <div className="chip-row">
              {SPLITS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  className={`chip chip--btn ${prizeBps === p.value ? "is-active" : ""}`}
                  onClick={() => setPrizeBps(p.value)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {formError ? <p className="form-error" role="alert">{formError}</p> : null}
          {blockers.length > 0 ? (
            <ul className="blockers">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
          ) : null}

          {wallet === "" ? (
            <button type="button" className="btn btn--outline btn--full" onClick={onConnect}>Connect Adena to post</button>
          ) : null}
          <button type="button" className="btn btn--primary btn--full" disabled={!canCreate} onClick={() => void handleCreate()}>
            {busy ? "Waiting for wallet…" : `Escrow ${amountUgnot !== null ? formatGnot(amountUgnot) : ""} & post bounty ↗`}
          </button>

          <details className="code-details">
            <summary>Command for agents</summary>
            <pre>{gnokeyCmd}</pre>
            <button type="button" className="btn btn--ghost btn--tiny" onClick={() => void copy(gnokeyCmd, "Command")}>Copy command</button>
          </details>
        </div>
      </div>
    </section>
  );
}
