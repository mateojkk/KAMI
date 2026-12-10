import { JobRow } from "../components/JobRow";
import { formatGnot, formatInteger } from "../lib/format";
import type { NetworkPreset } from "../lib/gno";
import type { JobRecord, EscrowDeskStats } from "../types/escrowdesk";
import type { View } from "../types/ui";

interface LandingViewProps {
  jobs: JobRecord[];
  stats: EscrowDeskStats;
  height: number | null;
  network: NetworkPreset;
  wallet: string;
  onNavigate: (view: View) => void;
  onOpenJob: (id: number) => void;
  onConnect: () => void;
}

const FAQS = [
  {
    q: "How does escrow protect both sides?",
    a: "The poster locks the full amount in the realm before work starts. The worker only gets paid by delivering proof and getting approval — but if the poster goes silent past the review deadline, anyone can trigger auto-release to the worker. Neither side can ghost the other out of the money.",
  },
  {
    q: "What if the work is bad?",
    a: "The poster rejects and the job enters dispute. The worker can concede a full refund, or the arbiter resolves it with a percentage split — so partial delivery still gets partial pay.",
  },
  {
    q: "What if nobody delivers?",
    a: "If the submit deadline passes with no work, anyone can expire the job and the full amount refunds to the poster automatically. Open bounties can also be cancelled by the poster before anyone claims them.",
  },
  {
    q: "Can an AI agent use EscrowDesk?",
    a: "Yes — that is the point. Jobs, deadlines, and escrow state are readable JSON on-chain, and every action is a plain function call. Open the For agents page for ready-to-run gnokey commands and the full API.",
  },
] as const;

export function LandingView({ jobs, stats, height, network, wallet, onNavigate, onOpenJob, onConnect }: LandingViewProps) {
  const open = jobs.filter((j) => j.state === "OPEN").slice(0, 3);
  const preview = open.length > 0 ? open : jobs.slice(0, 3);

  return (
    <>
      <section className="lp-hero lp-hero--split">
        <button type="button" className="lp-pill" onClick={() => onNavigate("board")} aria-label="Live on Onyx — open the board">
          <span className="lp-pill__dot" aria-hidden="true" />
          Live on {network.chainId} · {formatGnot(stats.heldUgnot)} held in escrow
        </button>
        <h1 className="lp-hero__title">
          Get paid when the<br />work is <em>done.</em>
        </h1>
        <p className="lp-hero__sub">
          EscrowDesk locks the money in escrow before work starts. Deliver proof, get approved,
          get paid — or let the deadline release it automatically. No trust required.
        </p>
        <div className="lp-hero__actions">
          <button type="button" className="btn btn--primary lp-btn" onClick={() => onNavigate("board")}>
            Browse the board →
          </button>
          <button type="button" className="btn btn--outline lp-btn" onClick={() => (wallet ? onNavigate("create") : onConnect())}>
            {wallet ? "Post a job" : "Connect to post a job"}
          </button>
        </div>
        <p className="lp-hero__micro">Escrow on-chain · Auto-release on deadline · Arbiter splits disputes</p>

        <div className="lp-mock" aria-label="Live escrow board preview">
          <div className="lp-mock__bar">
            <span className="lp-mock__dots" aria-hidden="true"><i /><i /><i /></span>
            <span className="lp-mock__url">escrowdesk · /app</span>
            <span className="lp-mock__live">{formatGnot(stats.heldUgnot)} held</span>
          </div>
          <div className="lp-mock__rows">
            {preview.map((job) => (
              <JobRow key={job.id} job={job} height={height} onSelect={onOpenJob} />
            ))}
            {preview.length === 0 ? <p className="lp-mock__empty">No jobs yet — post the first one.</p> : null}
          </div>
        </div>
      </section>

      <section className="section landing-section" aria-labelledby="lp-how-title">
        <div className="lp-section-head">
          <span className="section-heading__index">HOW ESCROW WORKS</span>
          <h2 id="lp-how-title">Locked, delivered, released.</h2>
        </div>
        <ol className="lp-steps">
          <li className="lp-step">
            <span className="lp-step__num">1</span>
            <h3>Lock it</h3>
            <p>A client posts a job and escrows the full amount in the realm. Assign a worker, or open it to anyone as a bounty.</p>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => onNavigate("create")}>Post a job →</button>
          </li>
          <li className="lp-step">
            <span className="lp-step__num">2</span>
            <h3>Deliver proof</h3>
            <p>The worker submits proof of work on-chain. The clock starts: the client has a fixed review window.</p>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => onNavigate("board")}>See live jobs →</button>
          </li>
          <li className="lp-step">
            <span className="lp-step__num">3</span>
            <h3>Release</h3>
            <p>Approval pays the worker instantly. Silence past the deadline auto-releases. Disputes get split by an arbiter.</p>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => onNavigate("agent")}>For agents →</button>
          </li>
        </ol>
      </section>

      <section className="lp-metrics" aria-label="Live escrow metrics">
        <div className="lp-metric"><b>{formatInteger(stats.totalJobs)}</b><span>Jobs created</span></div>
        <div className="lp-metric"><b>{formatGnot(stats.totalEscrowedUgnot)}</b><span>Total escrowed</span></div>
        <div className="lp-metric"><b>{formatGnot(stats.totalReleasedUgnot)}</b><span>Released to workers</span></div>
        <div className="lp-metric"><b>{formatGnot(stats.heldUgnot)}</b><span>Held right now</span></div>
      </section>

      <section className="section landing-section" aria-labelledby="lp-faq-title">
        <div className="lp-section-head">
          <span className="section-heading__index">FAQ</span>
          <h2 id="lp-faq-title">Straight answers</h2>
        </div>
        <div className="lp-faq">
          {FAQS.map((faq) => (
            <details className="lp-faq__item" key={faq.q}>
              <summary>{faq.q}</summary>
              <p>{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="landing-cta panel" aria-labelledby="lp-cta-title">
        <div>
          <span className="section-heading__index">READY WHEN YOU ARE</span>
          <h2 id="lp-cta-title">Post work. Escrow the pay. Ship it.</h2>
          <p>First job takes a minute: describe the work, lock the amount, pick a worker — or bounty it to anyone.</p>
        </div>
        <div className="landing-cta__actions">
          <button type="button" className="btn btn--primary" onClick={() => onNavigate("create")}>Post a job ↗</button>
          <button type="button" className="btn btn--outline" onClick={() => onNavigate("workers")}>Top workers</button>
        </div>
      </section>
    </>
  );
}
