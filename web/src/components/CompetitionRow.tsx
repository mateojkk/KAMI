import { formatGnot, shortenAddress, timeRemaining } from "../lib/format";
import type { CompetitionRecord } from "../types/payhold";

interface CompetitionRowProps {
  comp: CompetitionRecord;
  selected?: boolean;
  height: number | null;
  onSelect: (id: number) => void;
}

export function stateClass(state: string): string {
  switch (state) {
    case "OPEN":
      return "is-open";
    case "JUDGING":
      return "is-submitted";
    case "SETTLED":
      return "is-released";
    default:
      return "is-closed";
  }
}

const THUMBS = ["/img/phase-lock.svg", "/img/phase-deliver.svg", "/img/phase-release.svg"];

export function CompetitionRow({ comp, selected = false, height, onSelect }: CompetitionRowProps) {
  const judging = comp.state === "JUDGING";
  const deadline = judging ? comp.challengeUntil : comp.entryDeadline;
  const settled = comp.state === "SETTLED" || comp.state === "CANCELLED";
  const total = Math.max(1, (judging ? comp.challengeBlocks : comp.entryDeadline - comp.createdAt) || 1);
  const elapsed =
    height === null || settled
      ? 0
      : Math.min(100, Math.max(0, ((height - comp.createdAt) / total) * 100));
  const thumb = THUMBS[comp.id % THUMBS.length];

  return (
    <button
      type="button"
      className={`comp-card ${selected ? "is-selected" : ""}`}
      onClick={() => onSelect(comp.id)}
      aria-pressed={selected}
      aria-label={`Open competition #${comp.id}, ${comp.title}`}
    >
      <span className="comp-card__thumb">
        <img src={thumb} alt="" loading="eager" />
        <span className={`status-chip ${stateClass(comp.state)}`}>{comp.state}</span>
      </span>
      <span className="comp-card__body">
        <span className="comp-card__title">{comp.title}</span>
        <span className="comp-card__meta">
          {comp.sponsor ? shortenAddress(comp.sponsor) : "unknown"} · {comp.entries}{" "}
          {comp.entries === 1 ? "entry" : "entries"}
        </span>
        <span className="comp-card__foot">
          <span className="comp-card__prize">{formatGnot(comp.rewardUgnot)}</span>
          <span className="comp-card__closes">
            {settled ? "—" : `${judging ? "settles in" : "closes in"} ${timeRemaining(deadline, height) || "—"}`}
          </span>
        </span>
        <span className="comp-card__track" aria-hidden="true">
          <span className="comp-card__fill" style={{ width: `${elapsed}%` }} />
        </span>
      </span>
    </button>
  );
}
