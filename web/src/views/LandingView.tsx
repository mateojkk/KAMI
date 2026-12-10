import { KamiCard } from "../components/KamiCard";
import { OrigamiSvg } from "../components/OrigamiSvg";
import { StatStrip } from "../components/StatStrip";
import type { PlayerApi } from "../hooks/usePlayer";
import type { DataStatus } from "../hooks/useKamiData";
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
        <div className="hero__copy">
          <h1 className="hero__title">
            Paper has a <em>pulse.</em>
          </h1>
          <p className="hero__lede">
            One on-chain genome renders the origami and plays the synth.
          </p>
          <div className="hero__actions">
            <button type="button" className="btn btn--primary" onClick={() => onNavigate("gallery")}>
              Enter studio →
            </button>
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

      <section className="section landing-section" aria-labelledby="landing-collection">
        <div className="section-heading">
          <div>
            <h2 id="landing-collection">Gallery</h2>
            <p>{loading ? "Loading…" : "Click a Kami to open it."}</p>
          </div>
          <div className="section-heading__actions">
            <button type="button" className="btn btn--outline" onClick={() => onNavigate("gallery")}>
              View all →
            </button>
          </div>
        </div>
        <div className="card-grid landing-preview">
          {preview.map((record) => (
            <KamiCard key={record.id} record={record} onSelect={onOpenKami} />
          ))}
        </div>
      </section>
    </>
  );
}
