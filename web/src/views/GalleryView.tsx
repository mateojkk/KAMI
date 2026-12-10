import { useEffect, useRef } from "react";
import { DetailPanel } from "../components/DetailPanel";
import { KamiCard } from "../components/KamiCard";
import { StatStrip } from "../components/StatStrip";
import type { PlayerApi } from "../hooks/usePlayer";
import type { DataStatus } from "../hooks/useKamiData";
import type { NetworkPreset } from "../lib/gno";
import type { KamiRecord, StudioStats } from "../types/kami";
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
  const { stop } = player;

  // Stop playback only when the selection actually moves to another Kami.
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
      <StatStrip stats={stats} networkLabel={network.label} />

      <section className="section gallery-section">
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
