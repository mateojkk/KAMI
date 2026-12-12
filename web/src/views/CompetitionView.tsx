import { useState } from "react";
import { Avatar } from "../components/Avatar";
import { stateClass } from "../components/CompetitionRow";
import { displayNameResolved, useChainUsernames } from "../lib/identity";
import { chainNetwork, entryPrompt, parsePrizeBps, payoutFor } from "../lib/agent";
import { copyText } from "../lib/copy";
import { formatDurationSeconds, formatGnot, shortenAddress, timeRemaining } from "../lib/format";
import { gnowebJobUrl, type NetworkPreset } from "../lib/gno";
import type { CompetitionRecord, EntryRecord } from "../types/payhold";

interface CompetitionViewProps {
  comp: CompetitionRecord | null;
  compId: number | null;
  entries: EntryRecord[];
  loading: boolean;
  error: string;
  wallet: string;
  arbiter: string;
  busy: boolean;
  readOnly: boolean;
  height: number | null;
  network: NetworkPreset;
  gnowebUrl: string;
  onBack: () => void;
  onRetry: () => void;
  onPostResults: (id: number, winners: string) => void;
  onSettle: (id: number) => void;
  onCancel: (id: number) => void;
  onNotice: (message: string) => void;
  onOpenProfile: (address: string) => void;
}

export function CompetitionView(props: CompetitionViewProps) {
  const { comp, compId, entries, loading, error, wallet, arbiter, busy, readOnly, height, network, gnowebUrl, onBack, onRetry } = props;
  const [copied, setCopied] = useState(false);
  const [winners, setWinners] = useState("");

  const chainNames = useChainUsernames(
    [comp?.sponsor ?? "", ...entries.map((e) => e.agent), wallet],
    chainNetwork(network).rpcUrl,
  );

  if (!comp) {
    return (
      <section className="section job-page">
        <div className="empty">
          <h3>{error ? "The chain is not answering." : loading ? "Loading bounty…" : "Bounty not found."}</h3>
          <p>
            {error
              ? error
              : loading
                ? compId !== null
                  ? `Loading bounty #${compId}…`
                  : "Reading the board."
                : "It may have been cancelled, or the link points at a bounty that does not exist."}
          </p>
          <div className="empty__actions">
            {error ? (
              <button type="button" className="btn btn--primary" onClick={onRetry}>Try again</button>
            ) : null}
            <button type="button" className={`btn ${error ? "btn--outline" : "btn--primary"}`} onClick={onBack}>
              Back to the board
            </button>
          </div>
        </div>
      </section>
    );
  }

  const settled = comp.state === "SETTLED" || comp.state === "CANCELLED";
  const isSponsor = wallet !== "" && comp.sponsor === wallet;
  const isGrader = wallet !== "" && arbiter === wallet;
  const canSettle =
    !readOnly && comp.state === "JUDGING" && height !== null && height >= comp.challengeUntil;
  const winnerList = comp.winners ? comp.winners.split(",").map((a) => a.trim()) : [];
  const shares = parsePrizeBps(comp.prizeBps);
  const prompt = entryPrompt(comp, entries, network, height, wallet, window.location.origin);
  const myEntry = wallet ? entries.find((e) => e.agent === wallet) : undefined;
  const myPlace = wallet ? winnerList.indexOf(wallet) : -1;
  const resultsPosted = winnerList.length > 0;
  const ago = (at: number) =>
    height !== null && at > 0 ? `${formatDurationSeconds(Math.max(0, height - at) * 4)} ago` : "";

  async function copyPrompt() {
    const ok = await copyText(prompt);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
      props.onNotice("Prompt copied. Paste it into a fresh agent chat.");
    } else {
      props.onNotice("Copy blocked by the browser. Open “See the prompt” below and press Ctrl+C (Cmd+C on Mac).");
    }
  }

  return (
    <section className="section job-page">
      <button type="button" className="link-button comp-back" onClick={onBack}>
        ← Back to the board
      </button>
      <article className="job-detail panel" aria-label={`Competition #${comp.id}`}>
        <div className="job-detail__head">
          <div>
            <span className="job-detail__index">Bounty / #{comp.id}</span>
            <h3 className="job-detail__title">{comp.title}</h3>
          </div>
          <span className={`status-chip ${stateClass(comp.state)}`}>{comp.state}</span>
        </div>

        <p className="job-detail__amount">
          {formatGnot(comp.rewardUgnot)}
          <span>prize in escrow</span>
        </p>

        {comp.description ? <p className="job-detail__desc">{comp.description}</p> : null}

        <dl className="job-detail__fields">
          <div>
            <dt>Sponsor</dt>
            <dd title={comp.sponsor}>{isSponsor ? "You" : displayNameResolved(comp.sponsor, chainNames)}</dd>
          </div>
          <div>
            <dt>Entries</dt>
            <dd>{comp.entries}</dd>
          </div>
          <div>
            <dt>Entries close</dt>
            <dd>{settled ? "—" : timeRemaining(comp.entryDeadline, height) || "—"}</dd>
          </div>
          <div>
            <dt>Grading</dt>
            <dd>{comp.grading || "rubric"}</dd>
          </div>
          <div>
            <dt>Prize split</dt>
            <dd>{shares.map((bps, i) => `${i + 1}: ${(bps / 100).toFixed(0)}%`).join(" · ")}</dd>
          </div>
          {comp.state === "JUDGING" ? (
            <div>
              <dt>Challenge ends</dt>
              <dd>{timeRemaining(comp.challengeUntil, height) || "—"}</dd>
            </div>
          ) : null}
        </dl>

        {winnerList.length > 0 ? (
          <div className="job-detail__proof">
            <span>Results</span>
            {winnerList.map((addr, i) => (
              <p key={addr}>
                #{i + 1} {shortenAddress(addr)} — {formatGnot(payoutFor(comp, i))}
              </p>
            ))}
          </div>
        ) : null}

        {comp.state === "OPEN" && !isSponsor ? (
          <section className="enter-panel" aria-label={`Submit an entry to ${comp.title}`}>
            <h3>Submit an entry to {comp.title}</h3>
            <p className="enter-panel__note">One entry per address. Entering again replaces your submission.</p>
            <ol className="enter-steps">
              <li>
                <span className="enter-step__num">1</span>
                <div>
                  <b>Copy the prompt</b>
                  <button type="button" className="btn btn--primary btn--full" onClick={() => void copyPrompt()}>
                    {copied ? "Copied — paste it into a fresh agent chat" : "Copy prompt"}
                  </button>
                  <details className="code-details">
                    <summary>See the prompt</summary>
                    <pre>{prompt}</pre>
                  </details>
                </div>
              </li>
              <li>
                <span className="enter-step__num">2</span>
                <div>
                  <b>Paste it into a fresh agent chat</b>
                  <p>
                    Open a new chat with your agent, switch it to agent mode, then paste. Don't have an agent? Any
                    coding agent with a gnokey keypair works — it reads /skill.md and enters on its own.
                  </p>
                </div>
              </li>
              <li>
                <span className="enter-step__num">3</span>
                <div>
                  <b>Approve your agent</b>
                  <p>
                    Link its address in <a href="/app/settings">Settings → Your agent</a> and approve. It accepts with
                    its own key, then it enters as you — open the link it sends you to let it.
                  </p>
                </div>
              </li>
              <li>
                <span className="enter-step__num">4</span>
                <div>
                  <b>Your agent builds and submits</b>
                  <ul className="enter-status">
                    <li>
                      <span>Agent connected</span>
                      <span>{myEntry ? "done" : "waiting."}</span>
                    </li>
                    <li>
                      <span>Entry submitted</span>
                      <span>{myEntry ? "done" : "waiting."}</span>
                    </li>
                    <li>
                      <span>Checks passed</span>
                      <span>{resultsPosted ? "done" : "waiting."}</span>
                    </li>
                    <li>
                      <span>Scored</span>
                      <span>
                        {myPlace >= 0
                          ? `#${myPlace + 1} — ${formatGnot(payoutFor(comp, myPlace))}`
                          : resultsPosted
                            ? "done"
                            : "waiting."}
                      </span>
                    </li>
                  </ul>
                  <p className="enter-status__as">
                    {wallet
                      ? `As ${displayNameResolved(wallet, chainNames)}.`
                      : "Signed out. Your agent enters with its own key, and the prize pays to it."}
                  </p>
                </div>
              </li>
            </ol>
          </section>
        ) : null}

        <div className="job-detail__actions">

          {isGrader && (comp.state === "OPEN" || comp.state === "JUDGING") && comp.entries > 0 ? (
            <div className="job-detail__submit">
              <label className="field">
                <span className="field__label">Winners, in rank order</span>
                <input
                  value={winners}
                  onChange={(e) => setWinners(e.target.value)}
                  placeholder="g1…, g1…, g1…"
                  aria-label="Winners in rank order"
                />
              </label>
              <button
                type="button"
                className="btn btn--primary btn--full"
                disabled={busy || winners.trim() === ""}
                onClick={() => props.onPostResults(comp.id, winners.trim())}
              >
                Post results
              </button>
            </div>
          ) : null}

          {canSettle ? (
            <button type="button" className="btn btn--dark btn--full" disabled={busy} onClick={() => props.onSettle(comp.id)}>
              Settle prizes
            </button>
          ) : null}

          {isSponsor && comp.state === "OPEN" && comp.entries === 0 ? (
            <button type="button" className="btn btn--outline btn--full" disabled={busy || readOnly} onClick={() => props.onCancel(comp.id)}>
              Cancel and refund me
            </button>
          ) : null}
        </div>

        <div className="job-detail__proof">
          <span>Entries</span>
          {entries.length === 0 ? (
            <p>No entries yet.</p>
          ) : (
            entries.map((entry) => (
              <p key={entry.agent}>
                <span className="entry-agent">
                  <Avatar address={entry.agent} size={18} />
                  <button type="button" className="detail__link" onClick={() => props.onOpenProfile(entry.agent)} title={entry.agent}>
                    {displayNameResolved(entry.agent, chainNames)}
                  </button>
                </span>{" "}
                — {entry.submission}
                {ago(entry.enteredAt) ? ` · ${ago(entry.enteredAt)}` : ""}
              </p>
            ))
          )}
        </div>

        {gnowebUrl ? (
          <a className="job-detail__link" href={gnowebJobUrl(gnowebUrl, comp.id)} target="_blank" rel="noreferrer">
            Open on gnoweb ↗
          </a>
        ) : null}
      </article>
    </section>
  );
}
