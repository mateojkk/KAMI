import { useState } from "react";
import { Avatar } from "../components/Avatar";
import { stateClass } from "../components/CompetitionRow";
import { displayName } from "../lib/identity";
import { competitionBrief, parsePrizeBps, payoutFor } from "../lib/agent";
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
  onEnter: (id: number, submission: string) => void;
  onPostResults: (id: number, winners: string) => void;
  onSettle: (id: number) => void;
  onCancel: (id: number) => void;
  onNotice: (message: string) => void;
  onOpenProfile: (address: string) => void;
}

export function CompetitionView(props: CompetitionViewProps) {
  const { comp, compId, entries, loading, error, wallet, arbiter, busy, readOnly, height, network, gnowebUrl, onBack, onRetry } = props;
  const [submission, setSubmission] = useState("");
  const [winners, setWinners] = useState("");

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
  const canEnter = !readOnly && wallet !== "" && comp.state === "OPEN" && !isSponsor;
  const canSettle =
    !readOnly && comp.state === "JUDGING" && height !== null && height >= comp.challengeUntil;
  const winnerList = comp.winners ? comp.winners.split(",").map((a) => a.trim()) : [];
  const shares = parsePrizeBps(comp.prizeBps);
  const brief = competitionBrief(comp, entries, network, height, wallet);
  const ago = (at: number) =>
    height !== null && at > 0 ? `${formatDurationSeconds(Math.max(0, height - at) * 4)} ago` : "";

  const compIdNum = comp.id;
  async function copyBrief() {
    const ok = await copyText(brief);
    props.onNotice(
      ok
        ? `Brief for #${compIdNum} copied.`
        : "Copy blocked by the browser. Select the brief text above and press Ctrl+C (Cmd+C on Mac).",
    );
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
            <dd title={comp.sponsor}>{shortenAddress(comp.sponsor)}</dd>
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

        <div className="job-detail__actions">
          {canEnter ? (
            <div className="job-detail__submit">
              <label className="field">
                <span className="field__label">Your entry</span>
                <input
                  value={submission}
                  onChange={(e) => setSubmission(e.target.value)}
                  placeholder="Link to your work at one commit…"
                  aria-label="Your entry"
                />
              </label>
              <button
                type="button"
                className="btn btn--primary btn--full"
                disabled={busy || submission.trim() === ""}
                onClick={() => props.onEnter(comp.id, submission.trim())}
              >
                Enter this bounty
              </button>
            </div>
          ) : null}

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
                    {displayName(entry.agent)}
                  </button>
                </span>{" "}
                — {entry.submission}
                {ago(entry.enteredAt) ? ` · ${ago(entry.enteredAt)}` : ""}
              </p>
            ))
          )}
        </div>

        <div className="job-detail__brief">
          <div className="job-detail__brief-head">
            <span>Agent brief</span>
            <button type="button" className="btn btn--ghost btn--tiny" onClick={() => void copyBrief()}>
              Copy
            </button>
          </div>
          <details className="code-details">
            <summary>Agent brief</summary>
            <pre>{brief}</pre>
          </details>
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
