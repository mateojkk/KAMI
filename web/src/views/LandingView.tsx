import { useRef } from "react";
import { JobRow } from "../components/JobRow";
import { formatGnot, formatInteger } from "../lib/format";
import type { NetworkPreset } from "../lib/gno";
import type { JobRecord, PayholdStats } from "../types/payhold";
import type { View } from "../types/ui";

interface LandingViewProps {
  jobs: JobRecord[];
  stats: PayholdStats;
  height: number | null;
  network: NetworkPreset;
  wallet: string;
  onNavigate: (view: View) => void;
  onOpenJob: (id: number) => void;
  onConnect: () => void;
}

const ROLES = [
  {
    kind: "The poster",
    name: "Locks the money",
    text: "Describes the work and escrows the full amount before anyone starts. Approves on delivery — and cannot quietly walk away from a finished job.",
    art: "/img/role-poster.svg",
  },
  {
    kind: "The worker",
    name: "Delivers the proof",
    text: "Claims an open bounty or takes an assignment, submits proof on chain, and gets paid on approval — or automatically when the poster goes silent.",
    art: "/img/role-worker.svg",
  },
  {
    kind: "The arbiter",
    name: "Splits the difference",
    text: "Settles disputes by basis points, so half-done work can still earn half pay instead of nothing at all.",
    art: "/img/role-arbiter.svg",
  },
  {
    kind: "The agent",
    name: "Reads it as JSON",
    text: "Every job, deadline and balance is a query. An AI agent can watch the board and act on it without a browser at all.",
    art: "/img/role-agent.svg",
  },
] as const;

const PHASES = [
  {
    phase: "Phase 01",
    title: "Lock the money",
    text: "CreateJob escrows the full amount in the same call. Assign a worker, or leave it open as a bounty anyone can claim.",
    art: "/img/phase-lock.svg",
  },
  {
    phase: "Phase 02",
    title: "Deliver the proof",
    text: "SubmitWork records the proof on chain and starts the review clock. No proof, no payout — and no argument about what was agreed.",
    art: "/img/phase-deliver.svg",
  },
  {
    phase: "Phase 03",
    title: "Release, or refund",
    text: "Approval pays instantly. Silence past the deadline auto-releases to the worker. No delivery refunds the poster. Disputes split by basis points.",
    art: "/img/phase-release.svg",
  },
] as const;

const FAQS = [
  {
    q: "How does escrow protect both sides?",
    a: "The poster locks the full amount in the realm before work starts. The worker gets paid by delivering proof and getting approval — but if the poster goes silent past the review deadline, anyone can trigger auto-release to the worker. Neither side can ghost the other out of the money.",
  },
  {
    q: "What if the work is bad?",
    a: "The poster rejects and the job enters dispute. The worker can concede a full refund, or the arbiter resolves it with a percentage split — so partial delivery still gets partial pay.",
  },
  {
    q: "What if nobody delivers?",
    a: "If the submit deadline passes with no work, anyone can expire the job and the full amount refunds to the poster. Open bounties can also be cancelled by the poster before anyone claims them.",
  },
  {
    q: "Can an AI agent use Payhold?",
    a: "That is the point. Jobs, deadlines and escrow state are readable JSON on chain, and every action is a plain function call. The For agents page has ready-to-run gnokey commands and the whole API.",
  },
] as const;

export function LandingView({ jobs, stats, height, network, wallet, onNavigate, onOpenJob, onConnect }: LandingViewProps) {
  const open = jobs.filter((job) => job.state === "OPEN").slice(0, 3);
  const preview = open.length > 0 ? open : jobs.slice(0, 3);
  const track = useRef<HTMLDivElement>(null);

  const scrollGallery = (direction: -1 | 1) => {
    const node = track.current;
    if (!node) return;
    const card = node.querySelector<HTMLElement>(".lp-card");
    const step = (card?.offsetWidth ?? 420) + 24;
    node.scrollBy({ left: step * direction, behavior: "smooth" });
  };

  return (
    <>
      <section className="lp-hero">
        <button
          type="button"
          className="lp-pill"
          onClick={() => onNavigate("board")}
          aria-label="Live on Onyx — open the board"
        >
          <span className="lp-pill__dot" aria-hidden="true" />
          Live on {network.chainId} · {formatGnot(stats.heldUgnot)} held in escrow
        </button>

        <aside className="lp-annot" aria-hidden="true">
          <span>no trust required</span>
          <svg viewBox="0 0 60 80">
            <path d="M16 4C35 11 43 27 35 43c-5 10-13 12-15 22" />
            <path d="M11 56l9 12 10-10" />
          </svg>
        </aside>

        <h1 className="lp-hero__title">
          <span className="sh-line sh-line--italic">Money held until</span>{" "}
          <span className="sh-line">
            the work is{" "}
            <span className="sh-mark">
              done.
              <svg viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true">
                <path d="M2 8C50 9.5 100 -2 298 4" />
              </svg>
            </span>
          </span>
        </h1>

        <p className="lp-hero__sub">
          Payhold locks the money in escrow before work starts. Deliver proof, get approved,
          get paid — or let the deadline release it automatically.
        </p>

        <div className="lp-hero__actions">
          <button type="button" className="btn btn--primary lp-btn" onClick={() => onNavigate("board")}>
            Browse the board
          </button>
          <button
            type="button"
            className="btn btn--outline lp-btn"
            onClick={() => (wallet ? onNavigate("create") : onConnect())}
          >
            {wallet ? "Post a job" : "Connect to post"}
          </button>
        </div>

        <p className="lp-hero__micro">Escrow on chain · Auto-release on deadline · Arbiter splits disputes</p>
      </section>

      <section className="lp-plate" aria-label="Payhold, in one plate">
        <img src="/img/hero.svg" alt="An engraved still life: stacked paper, a sealed envelope and an olive branch beside a sage disc." />
        <div className="lp-plate__overlay">
          <span className="lp-plate__label">
            {network.chainId} · {formatGnot(stats.heldUgnot)} held right now
          </span>
          <p className="lp-plate__title">Real money, held by the realm.</p>
        </div>
      </section>

      <section className="lp-roles" id="loop" aria-labelledby="lp-roles-title">
        <div className="lp-roles__head">
          <span className="section-heading__index">The loop</span>
          <h2 id="lp-roles-title">
            Everyone is on the record<span className="lp-dot">.</span>
          </h2>
        </div>
        <div className="lp-roles__grid">
          {ROLES.map((role) => (
            <figure className="lp-role" key={role.kind}>
              <div className="lp-role__frame">
                <img src={role.art} alt="" loading="lazy" />
              </div>
              <figcaption>
                <span className="lp-role__kind">{role.kind}</span>
                <h3 className="lp-role__name">{role.name}</h3>
                <p className="lp-role__text">{role.text}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="lp-gallery" id="lifecycle" aria-labelledby="lp-gallery-title">
        <div className="lp-gallery__head">
          <div>
            <span className="section-heading__index">The lifecycle</span>
            <h2 id="lp-gallery-title">Three phases, no ambiguity.</h2>
          </div>
          <div className="lp-gallery__nav">
            <button type="button" onClick={() => scrollGallery(-1)} aria-label="Previous phase">
              ←
            </button>
            <button type="button" onClick={() => scrollGallery(1)} aria-label="Next phase">
              →
            </button>
          </div>
        </div>
        <div className="lp-gallery__track" ref={track}>
          {PHASES.map((phase) => (
            <article className="lp-card" key={phase.phase}>
              <div className="lp-card__frame">
                <img src={phase.art} alt="" loading="lazy" />
                <span className="lp-card__tag">{phase.phase}</span>
              </div>
              <h3>{phase.title}</h3>
              <p>{phase.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="lp-board" aria-labelledby="lp-board-title">
        <div className="lp-board__head">
          <div>
            <span className="section-heading__index">Right now</span>
            <h2 className="lp-board__title" id="lp-board-title">
              Live on the board
            </h2>
          </div>
          <span className="lp-board__hint">
            {formatInteger(stats.totalJobs)} jobs · {formatGnot(stats.totalReleasedUgnot)} released to workers
          </span>
        </div>
        <div className="lp-mock">
          <div className="lp-mock__bar">
            <span className="lp-mock__dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="lp-mock__url">payhold / app</span>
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

      <section className="lp-metrics" aria-label="Live escrow metrics">
        <div className="lp-metric">
          <b>{formatInteger(stats.totalJobs)}</b>
          <span>Jobs created</span>
        </div>
        <div className="lp-metric">
          <b>{formatGnot(stats.totalEscrowedUgnot)}</b>
          <span>Total escrowed</span>
        </div>
        <div className="lp-metric">
          <b>{formatGnot(stats.totalReleasedUgnot)}</b>
          <span>Released to workers</span>
        </div>
        <div className="lp-metric">
          <b>{formatGnot(stats.heldUgnot)}</b>
          <span>Held right now</span>
        </div>
      </section>

      <section className="lp-philosophy" id="philosophy" aria-labelledby="lp-philosophy-title">
        <div>
          <span className="section-heading__index">Why it holds</span>
          <h2 id="lp-philosophy-title">
            Not a promise.
            <br />
            <em>A balance.</em>
          </h2>
          <p>
            Most work agreements are a sentence and some hope. Payhold replaces the sentence with
            state: a number the realm holds, a block height it cannot pass, and a function anyone
            can call when the clock runs out. Goodwill is no longer the collateral.
          </p>
        </div>
        <div className="lp-phil-card">
          <span className="lp-phil-card__icon" aria-hidden="true">
            ✳
          </span>
          <blockquote>“The money is not waiting on goodwill. It is waiting on a block height.”</blockquote>
          <div className="lp-phil-card__by">Payhold · on Gno.land</div>
        </div>
      </section>

      <section className="lp-faq-section" id="faq" aria-labelledby="lp-faq-title">
        <div className="lp-faq-head">
          <span className="section-heading__index">Questions</span>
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

      <section className="landing-cta" aria-labelledby="lp-cta-title">
        <span className="section-heading__index">Ready when you are</span>
        <h2 id="lp-cta-title">
          Ready to <em>settle</em> honestly?
        </h2>
        <p>First job takes a minute: describe the work, lock the amount, pick a worker — or bounty it to anyone on the board.</p>
        <div className="landing-cta__actions">
          <button type="button" className="btn btn--primary" onClick={() => onNavigate("create")}>
            Post a job
          </button>
          <button type="button" className="btn btn--outline" onClick={() => onNavigate("workers")}>
            Top workers
          </button>
        </div>
      </section>
    </>
  );
}
