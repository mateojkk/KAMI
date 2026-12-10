import { PatternCard } from "../components/PatternCard";
import { PatternSvg } from "../components/PatternSvg";
import { SequencerGrid } from "../components/SequencerGrid";
import { StatStrip } from "../components/StatStrip";
import { encodePatch } from "../engine/genome";
import type { PlayerApi } from "../hooks/usePlayer";
import type { DataStatus } from "../hooks/usePatternData";
import { formatGnot, formatInteger } from "../lib/format";
import type { NetworkPreset } from "../lib/gno";
import {
  GENESIS_PREVIEW_RECORDS,
  type PatternRecord,
  type StudioStats,
} from "../types/pattern";
import type { View } from "../types/ui";

interface LandingViewProps {
  records: PatternRecord[];
  stats: StudioStats;
  status: DataStatus;
  network: NetworkPreset;
  player: PlayerApi;
  onNavigate: (view: View) => void;
  onOpenPattern: (id: number) => void;
}

const FAQS = [
  {
    q: "What is a Pattern?",
    a: "A Pattern is a single on-chain genome (a Patch) that renders an emblem SVG in Gno and drives a 16-step synth loop in the browser. Shape, rhythm, palette, and sound all come from the same integer.",
  },
  {
    q: "Do I need a wallet to listen?",
    a: "No. Every Pattern in the gallery is playable instantly — press play and hear its pattern. You only need Adena when you mint, remix, or tip on-chain.",
  },
  {
    q: "Is the preview really what gets minted?",
    a: "Yes. The TypeScript engine mirrors the Gno math exactly — verified against live onyx-1 records. Remixing is driven entirely by your salt, so the child you preview is the child the chain stores.",
  },
  {
    q: "What does remixing do?",
    a: "Remixing blends two parents' geometry, tempo, voice, and step patterns into a new Generation +1 Pattern. Both parents are recorded in its lineage, and tips on a remixed pattern split 70% to its creator and 15% to each parent creator.",
  },
] as const;

export function LandingView({
  records,
  stats,
  status,
  network,
  player,
  onNavigate,
  onOpenPattern,
}: LandingViewProps) {
  const featured =
    records.find((record) => record.id === 3) ?? records[0] ?? GENESIS_PREVIEW_RECORDS[0]!;
  const featuredKey = `pattern-${featured.id}`;
  const featuredPlaying = player.isPlaying(featuredKey);
  const preview = records.length > 0 ? records.slice(0, 3) : GENESIS_PREVIEW_RECORDS;
  const loading = status === "loading" && records.length === 0;
  const remixedExample = records.find((record) => record.parentA > 0 && record.parentB > 0) ?? null;
  const maxGeneration = records.reduce((max, record) => Math.max(max, record.generation), 1);

  return (
    <>
      {/* ---------- hero ---------- */}
      <section className="lp-hero lp-hero--split">
        <button
          type="button"
          className="lp-pill"
          onClick={() => onNavigate("gallery")}
          aria-label="Live on Onyx — open the library"
        >
          <span className="lp-pill__dot" aria-hidden="true" />
          Live on {network.chainId} · {formatInteger(stats.totalPatterns)} Patterns minted
        </button>

        <h1 className="lp-hero__title">
          A seed becomes<br />a <em>song.</em>
        </h1>
        <p className="lp-hero__sub">
          Pattern mints playable emblem on Gno.land. One on-chain genome renders the artwork and
          drives the synth — mint a Pattern, hear it, then remix two into a child.
        </p>

        <div className="lp-hero__actions">
          <button type="button" className="btn btn--primary lp-btn" onClick={() => onNavigate("gallery")}>
            Start creating →
          </button>
          <button
            type="button"
            className="btn btn--outline lp-btn"
            onClick={() => player.toggle(featuredKey, featured.patch)}
            aria-label={featuredPlaying ? "Stop the featured Pattern" : "Play a Pattern"}
          >
            {featuredPlaying ? "■ Stop" : `▶ Hear #${featured.id}`}
          </button>
        </div>
        <p className="lp-hero__micro">No audio files · No image files · Preview equals on-chain</p>

        {/* product mock */}
        <div className="lp-mock" aria-label="Pattern studio preview">
          <div className="lp-mock__bar">
            <span className="lp-mock__dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="lp-mock__url">pattern · /app/studio</span>
            <span className="lp-mock__live">{featuredPlaying ? "● Playing" : "○ Ready"}</span>
          </div>
          <div className="lp-mock__body">
            <div className="lp-mock__art">
              <PatternSvg
                patch={featured.patch}
                generation={featured.generation}
                activeStep={featuredPlaying ? player.activeStep : -1}
                pulse={featuredPlaying && player.pulse === 1}
                size={360}
                title={featured.title}
              />
            </div>
            <div className="lp-mock__panel">
              <span className="lp-mock__index">FEATURED PATTERN / № {featured.id}</span>
              <h2 className="lp-mock__title">{featured.title}</h2>
              <p className="lp-mock__meta">
                GEN {featured.generation} · {featured.patch.bpm} BPM · {featured.patch.symmetry}-fold
              </p>
              <SequencerGrid
                leadMask={featured.patch.leadMask}
                bassMask={featured.patch.bassMask}
                activeStep={featuredPlaying ? player.activeStep : -1}
                readonly
              />
              <div className="lp-mock__actions">
                <button
                  type="button"
                  className="btn btn--primary btn--small"
                  onClick={() => player.toggle(featuredKey, featured.patch)}
                >
                  {featuredPlaying ? "■ Stop" : "▶ Play"}
                </button>
                <button
                  type="button"
                  className="btn btn--outline btn--small"
                  onClick={() => onOpenPattern(featured.id)}
                >
                  Open in library →
                </button>
              </div>
              <code className="lp-mock__code">{encodePatch(featured.patch)}</code>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- stack ---------- */}
      <section className="lp-stack" aria-label="Built with">
        <span>Built on</span>
        <b>Gno.land</b>
        <span aria-hidden="true">·</span>
        <b>WebAudio</b>
        <span aria-hidden="true">·</span>
        <b>Adena</b>
        <span aria-hidden="true">·</span>
        <b>React</b>
        <span aria-hidden="true">·</span>
        <b>{network.chainId}</b>
      </section>

      <StatStrip stats={stats} networkLabel={network.label} />

      {/* ---------- features ---------- */}
      <section className="section landing-section" aria-labelledby="lp-features-title">
        <div className="lp-section-head">
          <span className="section-heading__index">THE INSTRUMENT</span>
          <h2 id="lp-features-title">One genome. Every output.</h2>
          <p>Everything you see and hear is derived from a single integer stored on-chain.</p>
        </div>

        <div className="lp-bento">
          <article className="lp-card lp-card--wide">
            <span className="lp-card__tag">DETERMINISTIC</span>
            <h3>Preview is the artifact</h3>
            <p>
              The studio mirrors the Gno package exactly — same integer geometry, same remix math.
              What you play in the browser is byte-for-byte what the realm commits.
            </p>
            <code className="lp-card__code">{encodePatch(featured.patch)}</code>
          </article>

          <article className="lp-card">
            <span className="lp-card__tag">SYNTH</span>
            <h3>Playable by construction</h3>
            <p>Lead and bass masks over 16 steps, synthesized live — no samples, no loops.</p>
            <SequencerGrid
              leadMask={featured.patch.leadMask}
              bassMask={featured.patch.bassMask}
              activeStep={featuredPlaying ? player.activeStep : -1}
              readonly
            />
          </article>

          <article className="lp-card">
            <span className="lp-card__tag">LINEAGE</span>
            <h3>Remixes inherit, on-chain</h3>
            <p>
              {remixedExample
                ? `Pattern #${remixedExample.id} was remixed from #${remixedExample.parentA} × #${remixedExample.parentB} — now at generation ${maxGeneration}.`
                : "Remix two patterns with a salt and the child inherits form, rhythm, and voice from both."}
            </p>
            <div className="lp-card__chips">
              <span className="chip">parent A</span>
              <span aria-hidden="true">×</span>
              <span className="chip">parent B</span>
              <span aria-hidden="true">→</span>
              <span className="chip chip--dark">child · GEN {maxGeneration}</span>
            </div>
          </article>

          <article className="lp-card lp-card--wide">
            <span className="lp-card__tag">CREATOR ECONOMICS</span>
            <h3>Tips follow the lineage</h3>
            <p>Originals pay 100% to their creator. Remixed patterns split every tip by generation:</p>
            <div className="lp-tipbar" aria-label="Remixed pattern tip split: 70 percent creator, 15 percent each parent">
              <span className="lp-tipbar__creator">
                <b>70%</b> creator
              </span>
              <span className="lp-tipbar__parent">
                <b>15%</b> parent A
              </span>
              <span className="lp-tipbar__parent">
                <b>15%</b> parent B
              </span>
            </div>
          </article>
        </div>
      </section>

      {/* ---------- how it works ---------- */}
      <section className="section landing-section" aria-labelledby="lp-how-title">
        <div className="lp-section-head">
          <span className="section-heading__index">HOW IT WORKS</span>
          <h2 id="lp-how-title">Mint. Play. Remix.</h2>
        </div>
        <ol className="lp-steps">
          <li className="lp-step">
            <span className="lp-step__num">1</span>
            <h3>Mint</h3>
            <p>Shape symmetry, palette, scale, tempo, and steps in the Studio, then mint a Generation 1 original.</p>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => onNavigate("studio")}>
              Open Studio →
            </button>
          </li>
          <li className="lp-step">
            <span className="lp-step__num">2</span>
            <h3>Play</h3>
            <p>Hit play on any Pattern. Its genome is the score — a loop that exists nowhere else.</p>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => onNavigate("gallery")}>
              Open Gallery →
            </button>
          </li>
          <li className="lp-step">
            <span className="lp-step__num">3</span>
            <h3>Remix</h3>
            <p>Pick two Patterns and a salt. The previewed child is exactly what the chain commits.</p>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => onNavigate("remix")}>
              Open Remix Lab →
            </button>
          </li>
        </ol>
      </section>

      {/* ---------- showcase ---------- */}
      <section className="section landing-section" aria-labelledby="lp-showcase-title">
        <div className="lp-section-head lp-section-head--row">
          <div>
            <span className="section-heading__index">FRESH FROM THE CHAIN</span>
            <h2 id="lp-showcase-title">{loading ? "Loading the gallery…" : "Listen to the latest"}</h2>
          </div>
          <button type="button" className="btn btn--outline" onClick={() => onNavigate("gallery")}>
            View all {formatInteger(stats.totalPatterns)} →
          </button>
        </div>
        <div className="card-grid landing-preview">
          {preview.map((record) => (
            <PatternCard key={record.id} record={record} onSelect={onOpenPattern} />
          ))}
        </div>
      </section>

      {/* ---------- metrics ---------- */}
      <section className="lp-metrics" aria-label="Live network metrics">
        <div className="lp-metric">
          <b>{formatInteger(stats.totalPatterns)}</b>
          <span>Patterns minted</span>
        </div>
        <div className="lp-metric">
          <b>{formatInteger(stats.totalRemixes)}</b>
          <span>Remixes made</span>
        </div>
        <div className="lp-metric">
          <b>{maxGeneration}</b>
          <span>Deepest generation</span>
        </div>
        <div className="lp-metric">
          <b>{formatGnot(stats.totalTipsUgnot)}</b>
          <span>Tipped to creators</span>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className="section landing-section" aria-labelledby="lp-faq-title">
        <div className="lp-section-head">
          <span className="section-heading__index">FAQ</span>
          <h2 id="lp-faq-title">Questions, answered</h2>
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

      {/* ---------- final CTA ---------- */}
      <section className="landing-cta panel" aria-labelledby="lp-cta-title">
        <div>
          <span className="section-heading__index">READY WHEN YOU ARE</span>
          <h2 id="lp-cta-title">Make the next remix yours.</h2>
          <p>Mint a Generation 1 original, or remix two existing patterns into something neither parent imagined.</p>
        </div>
        <div className="landing-cta__actions">
          <button type="button" className="btn btn--primary" onClick={() => onNavigate("studio")}>
            Open the Studio ↗
          </button>
          <button type="button" className="btn btn--outline" onClick={() => onNavigate("hall")}>
            Hall
          </button>
        </div>
      </section>
    </>
  );
}
