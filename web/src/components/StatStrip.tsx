import { formatGnot, formatInteger } from "../lib/format";
import type { StudioStats } from "../types/pattern";

interface StatStripProps {
  stats: StudioStats;
  networkLabel: string;
}

export function StatStrip({ stats, networkLabel }: StatStripProps) {
  return (
    <section className="stat-strip" aria-label={`Collection statistics from ${networkLabel}`}>
      <div className="stat-strip__item">
        <b>{formatInteger(stats.totalPatterns).padStart(2, "0")}</b>
        <span>PATTERNS MINTED</span>
      </div>
      <div className="stat-strip__item">
        <b>{formatInteger(stats.totalRemixes).padStart(2, "0")}</b>
        <span>REMIXES MADE</span>
      </div>
      <div className="stat-strip__item">
        <b>{formatGnot(stats.totalTipsUgnot)}</b>
        <span>TIPS</span>
      </div>
    </section>
  );
}
