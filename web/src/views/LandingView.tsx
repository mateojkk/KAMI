import { KamiCard } from "../components/KamiCard";
import { OrigamiSvg } from "../components/OrigamiSvg";
import { StatStrip } from "../components/StatStrip";
import type { PlayerApi } from "../hooks/usePlayer";
import type { DataStatus } from "../hooks/useKamiData";
import { formatGnot, formatInteger } from "../lib/format";
import type { NetworkPreset } from "../lib/gno";
import {
  GENESIS_PREVIEW_RECORDS,
  type KamiRecord,
  type StudioStats,
} from "../types/kami";
import type { View } from "../types/ui";

interface LandingViewProps {
  records: KamiRecord[];
  stats: StudioStats;
  status: DataStatus;
  network: NetworkPreset;
  player: PlayerApi;
  onNavigate: (view: View) => void;
  onOpenKami: (id: number) => void;
}

const FEATURES = [
  {
    index: "01",
    title: "One genome, two instruments",
    body: "A single integer Patch — symmetry, palette, scale, tempo, masks, seed — renders the origami crest in Gno and plays the synth in your browser. No image files, no audio files.",
  },
  {
    index: "02",
    title: "Preview equals on-chain",
    body: "The TypeScript engine mirrors the Gno math exactly. What you hear and see in the studio is byte-for-byte what the realm stores when you mint or fold.",
  },
  {
    index: "03",
    title: "Folds keep lineage",
    body: "Fold two Kamis with a salt and the child inherits form, rhythm, and voice from both parents — generation, parents, and tip splits recorded on-chain.",
  },
] as const;

const STEPS = [
  {
    index: "01",
    title: "Mint",
    body: "Shape a Kami in the Studio — symmetry, palette, scale, tempo, sequencer — then mint it as a Generation 1 original.",
  },
  {
    index: "02",
    title: "Play",
    body: "Press play anywhere. The same genome that drew the crest drives a 16-step WebAudio loop, unique to that seed.",
  },
  {
    index: "03",
    title: "Fold",
    body: "Pick two Kamis in the Fold Lab. The salt is the whole input, so the child you preview is the child the chain commits.",
  },
] as const;

export function LandingView({
  records,
  stats,
  status,
  network,
  player,
  onNavigate,
  onOpenKami,
}: LandingViewProps) {
  const featured =
    records.find((record) => record.id === 3) ?? records[0] ?? GENESIS_PREVIEW_RECORDS[0]!;
  const featuredKey = `kami-${featured.id}`;
  const featuredPlaying = player.isPlaying(featuredKey);
  const preview = records.length > 0 ? records.slice(0, 3) : GENESIS_PREVIEW_RECORDS;
  const loading = status === "loading" && records.length === 0;

  return (
    <>
      <section className="hero">
        <span className="hero__watermark" aria-hidden="true">
          紙
        </span>
        <div className="hero__copy">
          <p className="hero__kicker">An instrument you can fold.</p>
          <h1 className="hero__title">
            Paper has a <em>pulse.</em>
          </h1>
          <p className="hero__lede">
            Each Kami is an origami crest and a living synth pattern, written into one integer
            genome on Gno.land. Shape the sound. Blend two forms. Let the next fold surprise you.
          </p>
          <div className="hero__actions">
            <button type="button" className="btn btn--primary" onClick={() => onNavigate("gallery")}>
              Enter the studio <span aria-hidden="true">↗</span>
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => onNavigate("fold")}>
              Explore the Fold Lab <span aria-hidden="true">→</span>
            </button>
          </div>
          <div className="hero__meta">
            <span>{formatInteger(stats.totalKamis)} on-chain Kamis</span>
            <span>{formatGnot(stats.totalTipsUgnot)} tipped</span>
            <span>{network.chainId}</span>
          </div>
        </div>

        <div className="hero__art">
          <OrigamiSvg
            patch={featured.patch}
            generation={featured.generation}
            activeStep={featuredPlaying ? player.activeStep : -1}
            pulse={featuredPlaying && player.pulse === 1}
            size={430}
            title={featured.title}
          />
          <span className="hero__stamp">
            一折一音
            <br />
            ONE FOLD · ONE SOUND
          </span>
          <button
            type="button"
            className="hero__play"
            onClick={() => player.toggle(featuredKey, featured.patch)}
            aria-label={featuredPlaying ? "Stop the featured Kami" : "Play the featured Kami"}
          >
            {featuredPlaying ? "■ Stop" : "▶ Hear #" + featured.id}
          </button>
        </div>
      </section>

      <StatStrip stats={stats} networkLabel={network.label} />

      <section className="section landing-section" aria-labelledby="landing-why">
        <div className="section-heading">
          <div>
            <span className="section-heading__index">WHY KAMI</span>
            <h2 id="landing-why">Folded sound &amp; art</h2>
            <p>A reusable Gno package, a stateful realm, a native gnoweb gallery, and a WebAudio studio — one genome through all of it.</p>
          </div>
        </div>
        <div className="landing-features">
          {FEATURES.map((feature) => (
            <article className="landing-feature panel" key={feature.index}>
              <span className="landing-feature__index">{feature.index}</span>
              <h3>{feature.title}</h3>
              <p>{feature.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section landing-section" aria-labelledby="landing-how">
        <div className="section-heading">
          <div>
            <span className="section-heading__index">HOW IT WORKS</span>
            <h2 id="landing-how">Mint. Play. Fold.</h2>
          </div>
          <div className="section-heading__actions">
            <button type="button" className="btn btn--primary btn--small" onClick={() => onNavigate("studio")}>
              Create a Kami ↗
            </button>
          </div>
        </div>
        <ol className="landing-steps">
          {STEPS.map((step) => (
            <li className="landing-step" key={step.index}>
              <span className="landing-step__index">{step.index}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="section landing-section" aria-labelledby="landing-collection">
        <div className="section-heading">
          <div>
            <span className="section-heading__index">LIVE ON {network.chainId.toUpperCase()}</span>
            <h2 id="landing-collection">In the gallery now</h2>
            <p>{loading ? "Reading the realm…" : "Select any crest to open it in the gallery, hear its pattern, and trace its lineage."}</p>
          </div>
          <div className="section-heading__actions">
            <button type="button" className="btn btn--outline" onClick={() => onNavigate("gallery")}>
              Open gallery →
            </button>
          </div>
        </div>
        <div className="card-grid landing-preview">
          {preview.map((record) => (
            <KamiCard key={record.id} record={record} onSelect={onOpenKami} />
          ))}
        </div>
      </section>

      <section className="landing-cta panel" aria-labelledby="landing-cta-title">
        <div>
          <span className="section-heading__index">READY WHEN YOU ARE</span>
          <h2 id="landing-cta-title">Make the next fold yours.</h2>
          <p>Mint a Generation 1 original, or fold two existing Kamis into something neither parent imagined.</p>
        </div>
        <div className="landing-cta__actions">
          <button type="button" className="btn btn--primary" onClick={() => onNavigate("studio")}>
            Open the Studio ↗
          </button>
          <button type="button" className="btn btn--outline" onClick={() => onNavigate("hall")}>
            Hall of Folds
          </button>
        </div>
      </section>
    </>
  );
}
