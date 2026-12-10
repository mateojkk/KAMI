import { PatternSvg } from "../components/PatternSvg";
import { formatGnot, formatInteger, shortenAddress } from "../lib/format";
import type { PatternRecord } from "../types/pattern";
import type { View } from "../types/ui";

interface HallViewProps {
  records: PatternRecord[];
  onSelect: (id: number) => void;
  onNavigate: (view: View) => void;
}

export function HallView({ records, onSelect, onNavigate }: HallViewProps) {
  const ranked = [...records].sort(
    (left, right) =>
      right.tipsUgnot - left.tipsUgnot ||
      right.remixCount - left.remixCount ||
      left.id - right.id,
  );

  return (
    <section className="section">
      <div className="section-heading">
        <div>
          <h2>Hall</h2>
        </div>
        <div className="section-heading__actions">
          <button type="button" className="btn btn--outline" onClick={() => onNavigate("gallery")}>
            Back to gallery
          </button>
        </div>
      </div>

      {ranked.length === 0 ? (
        <div className="empty">
          <span className="empty__mark">◆</span>
          <h3>No Patterns to rank yet.</h3>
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
            <span>PATTERN</span>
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
              <span className="hall__pattern">
                <span className="hall__thumb">
                  <PatternSvg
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
              <span className="hall__stat">{formatInteger(record.remixCount)}</span>
              <span className="hall__stat">{formatGnot(record.tipsUgnot)}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
