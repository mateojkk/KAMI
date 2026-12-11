import { useRef, useState } from "react";
import { copyText } from "../lib/copy";
import { blocksForDuration, gnotToUgnot, validateJobText, validateTitle } from "../lib/format";
import { DEFAULT_REALM_PATH, buildGnokeyCallCmd, type NetworkPreset } from "../lib/gno";

interface CreateViewProps {
  wallet: string;
  network: NetworkPreset;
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

export function CreateView({ wallet, network, onConnect, onNotice }: CreateViewProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("5");
  const [entryBlocks, setEntryBlocks] = useState(() => blocksForDuration(11 * 3600));
  const [challengeBlocks, setChallengeBlocks] = useState(() => blocksForDuration(6 * 3600));
  const [prizeBps, setPrizeBps] = useState<string>("5000,3000,2000");
  const [grading, setGrading] = useState<string>("rubric");

  const amountUgnot = gnotToUgnot(amount);
  const titleError = title.trim() === "" ? null : validateTitle(title);
  const descError = description.trim() === "" ? null : validateJobText(description, "Description");
  const canCopy =
    wallet !== "" &&
    title.trim() !== "" &&
    titleError === null &&
    descError === null &&
    amountUgnot !== null;

  // The agent posts, not this form: the command draws the prize from the
  // funder budget approved in Settings (wallet = funder argument).
  const gnokeyCmd = buildGnokeyCallCmd({
    realmPath: DEFAULT_REALM_PATH,
    func: "CreateCompetitionFor",
    args: [
      wallet || "<your address>",
      title.trim() || "Your bounty title",
      description.trim() || "Describe the work and how entries are judged.",
      String(entryBlocks),
      String(challengeBlocks),
      prizeBps,
      grading,
      String(amountUgnot ?? 0),
    ],
    chainId: network.chainId,
    remote: network.rpcUrl,
    sendUgnot: 0,
  });

  const cmdRef = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);

  async function copyCommand() {
    // Select the visible command first: if the browser blocks programmatic
    // copying, the user lands with the text highlighted and can press
    // Ctrl/Cmd+C instead of getting a dead button.
    const box = cmdRef.current;
    box?.focus();
    box?.select();
    const ok = await copyText(gnokeyCmd);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
      onNotice("Command copied. Paste it to your agent.");
    } else {
      onNotice("Copy blocked by the browser. The command is selected above — press Ctrl+C (Cmd+C on Mac).");
    }
  }

  const blockers = [
    wallet === "" ? "Connect Adena so your agent posts under your account." : null,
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

          {blockers.length > 0 ? (
            <ul className="blockers">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
          ) : null}

          {wallet === "" ? (
            <button type="button" className="btn btn--outline btn--full" onClick={onConnect}>Connect Adena to post</button>
          ) : null}
          <div className="field">
            <span className="field__label">Send this command to your agent</span>
            <textarea
              ref={cmdRef}
              className="create-command"
              value={gnokeyCmd}
              readOnly
              rows={4}
              aria-label="Command for your agent"
              spellCheck={false}
              onFocus={(e) => e.target.select()}
              onClick={(e) => e.currentTarget.select()}
            />
          </div>
          <button type="button" className="btn btn--primary btn--full" disabled={!canCopy} onClick={() => void copyCommand()}>
            {copied ? "Copied — paste it to your agent" : "Copy command for your agent"}
          </button>

        </div>
      </div>
    </section>
  );
}
