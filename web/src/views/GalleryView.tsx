import { useEffect, useRef } from "react";
import { DetailPanel } from "../components/DetailPanel";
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

interface GalleryViewProps {
  records: KamiRecord[];
  stats: StudioStats;
  status: DataStatus;
  error: string;
  selected: KamiRecord | null;
  network: NetworkPreset;
  player: PlayerApi;
  wallet: string;
  busy: boolean;
  onSelect: (id: number) => void;
  onTip: (id: number, ugnot: number) => Promise<boolean>;
  onRefresh: () => Promise<KamiRecord[]>;
  onNavigate: (view: View) => void;
  onUsePreview: () => void;
}

export function GalleryView({
  records,
  stats,
  status,
  error,
  selected,
  network,
  player,
  wallet,
  busy,
  onSelect,
  onTip,
  onRefresh,
  onNavigate,
  onUsePreview,
}: GalleryViewProps) {
  const hero = records.find((record) => record.id === 3) ?? records[0] ?? GENESIS_PREVIEW_RECORDS[0]!;
  const heroKey = `kami-${hero.id}`;
  const heroPlaying = player.isPlaying(heroKey);
  const { stop } = player;

  // Stop playback only when the selection actually moves to another Kamis.
  // Watching targetKey here would also kill the hero play button.
  const previousSelectedId = useRef<number | null>(null);
  useEffect(() => {
    if (previousSelectedId.current !== null && previousSelectedId.current !== selected?.id) {
      stop();
    }
    previousSelectedId.current = selected?.id ?? null;
  }, [selected?.id, stop]);

  const loading = status === "loading" && records.length === 0;
  const failed = status === "error" && records.length === 0;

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
            <button type="button" className="btn btn--primary" onClick={() => onNavigate("studio")}>
              Create a Kami <span aria-hidden="true">↗</span>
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
            patch={hero.patch}
            generation={hero.generation}
            activeStep={heroPlaying ? player.activeStep : -1}
            pulse={heroPlaying && player.pulse === 1}
            size={430}
            title={hero.title}
          />
          <span className="hero__stamp">
            一折一音
            <br />
            ONE FOLD · ONE SOUND
          </span>
          <button
            type="button"
            className="hero__play"
            onClick={() => player.toggle(heroKey, hero.patch)}
            aria-label={heroPlaying ? "Stop the featured Kami" : "Play the featured Kami"}
          >
            {heroPlaying ? "■ Stop" : "▶ Hear #" + hero.id}
          </button>
        </div>
      </section>

      <StatStrip stats={stats} networkLabel={network.label} />

      <section className="section">
        <div className="section-heading">
          <div>
            <span className="section-heading__index">01 / COLLECTION</span>
            <h2>The gallery</h2>
            <p>Every piece is playable. Select a crest to hear its pattern and trace its lineage.</p>
          </div>
          <div className="section-heading__actions">
            <button type="button" className="btn btn--outline" onClick={() => void onRefresh()}>
              Refresh ↻
            </button>
            <button type="button" className="btn btn--primary btn--small" onClick={() => onNavigate("studio")}>
              New Kami
            </button>
          </div>
        </div>

        {loading ? (
          <div className="card-grid" aria-label="Loading Kamis">
            {Array.from({ length: 6 }, (_, index) => (
              <div className="kami-card kami-card--skeleton" key={index}>
                <div className="skeleton skeleton--art" />
                <div className="skeleton skeleton--line" />
                <div className="skeleton skeleton--line short" />
              </div>
            ))}
          </div>
        ) : failed ? (
          <div className="empty">
            <span className="empty__mark">✕</span>
            <h3>The chain did not answer.</h3>
            <p>{error || "The RPC endpoint could not be reached."}</p>
            <div className="empty__actions">
              <button type="button" className="btn btn--primary" onClick={() => void onRefresh()}>
                Retry
              </button>
              <button type="button" className="btn btn--outline" onClick={onUsePreview}>
                Use Offline Preview
              </button>
            </div>
          </div>
        ) : records.length === 0 ? (
          <div className="empty">
            <span className="empty__mark">紙</span>
            <h3>No Kamis at this realm yet.</h3>
            <p>Mint the first one, or switch to Offline Preview to explore the seeded collection.</p>
            <div className="empty__actions">
              <button type="button" className="btn btn--primary" onClick={() => onNavigate("studio")}>
                Go to Studio
              </button>
              <button type="button" className="btn btn--outline" onClick={onUsePreview}>
                Use Offline Preview
              </button>
            </div>
          </div>
        ) : (
          <div className={`gallery-layout ${selected ? "has-detail" : ""}`}>
            <div className="card-grid">
              {records.map((record) => (
                <KamiCard
                  key={record.id}
                  record={record}
                  selected={selected?.id === record.id}
                  onSelect={onSelect}
                />
              ))}
            </div>
            {selected ? (
              <DetailPanel
                record={selected}
                records={records}
                player={player}
                wallet={wallet}
                busy={busy}
                readOnly={network.id === "preview"}
                gnowebUrl={network.gnowebUrl}
                onSelect={onSelect}
                onTip={onTip}
              />
            ) : null}
          </div>
        )}
      </section>
    </>
  );
}
