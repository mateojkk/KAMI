import { OrigamiSvg } from "../components/OrigamiSvg";
import { formatGnot, formatInteger, shortenAddress } from "../lib/format";
import type { KamiRecord } from "../types/kami";
import type { View } from "../types/ui";

interface HallViewProps {
  records: KamiRecord[];
  onSelect: (id: number) => void;
  onNavigate: (view: View) => void;
}

export function HallView({ records, onSelect, onNavigate }: HallViewProps) {
  const ranked = [...records].sort(
    (left, right) =>
      right.tipsUgnot - left.tipsUgnot ||
      right.foldCount - left.foldCount ||
      left.id - right.id,
  );

  return (
    <section className="section">
      <div className="section-heading">
        <div>
          <span className="section-heading__index">04 / COMMUNITY</span>
          <h2>Hall of Folds</h2>
          <p>Art gathers meaning when someone listens, folds, and passes it on.</p>
        </div>
        <div className="section-heading__actions">
          <button type="button" className="btn btn--outline" onClick={() => onNavigate("gallery")}>
            Back to gallery
          </button>
        </div>
      </div>

      {ranked.length === 0 ? (
        <div className="empty">
          <span className="empty__mark">紙</span>
          <h3>No Kamis to rank yet.</h3>
          <p>Mint one in the studio or switch to Offline Preview to explore the seeded collection.</p>
          <div className="empty__actions">
            <button type="button" className="btn btn--primary" onClick={() => onNavigate("studio")}>
              Go to Studio
            </button>
          </div>
        </div>
      ) : (
        <div className="hall panel">
          <div className="hall__head" aria-hidden="true">
            <span>RANK</span>
            <span>KAMI</span>
            <span>CREATOR</span>
            <span>FOLDS</span>
            <span>TIPS</span>
          </div>

          {ranked.map((record, index) => (
            <button
              key={record.id}
              type="button"
              className="hall__row"
              onClick={() => {
                onSelect(record.id);
                onNavigate("gallery");
              }}
            >
              <span className="hall__rank">#{String(index + 1).padStart(2, "0")}</span>
              <span className="hall__kami">
                <span className="hall__thumb">
                  <OrigamiSvg
                    patch={record.patch}
                    generation={record.generation}
                    size={56}
                    title={record.title}
                  />
                </span>
                <span className="hall__name">
                  <strong>{record.title}</strong>
                  <small>
                    GEN {record.generation} · #{record.id}
                  </small>
                </span>
              </span>
              <span className="hall__creator" title={record.creator}>
                {shortenAddress(record.creator)}
              </span>
              <span className="hall__stat">{formatInteger(record.foldCount)}</span>
              <span className="hall__stat">{formatGnot(record.tipsUgnot)}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
