import { formatGnot, formatInteger } from "../lib/format";
import type { StudioStats } from "../types/kami";

interface StatStripProps {
  stats: StudioStats;
  networkLabel: string;
}

export function StatStrip({ stats, networkLabel }: StatStripProps) {
  return (
    <section className="stat-strip" aria-label={`Collection statistics from ${networkLabel}`}>
      <div className="stat-strip__item">
        <b>{formatInteger(stats.totalKamis).padStart(2, "0")}</b>
        <span>KAMIS CREATED</span>
      </div>
      <div className="stat-strip__item">
        <b>{formatInteger(stats.totalFolds).padStart(2, "0")}</b>
        <span>FOLDS MADE</span>
      </div>
      <div className="stat-strip__item">
        <b>{formatGnot(stats.totalTipsUgnot)}</b>
        <span>TIPPED TO CREATORS</span>
      </div>
      <div className="stat-strip__note">
        A seed becomes a shape.
        <br />
        A shape becomes a song.
      </div>
    </section>
  );
}
