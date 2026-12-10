import { formatGnot, formatInteger } from "../lib/format";
import { PALETTES, SCALES, type PatternRecord } from "../types/pattern";
import { PatternSvg } from "./PatternSvg";

interface PatternCardProps {
  record: PatternRecord;
  selected?: boolean;
  onSelect: (id: number) => void;
}

export function PatternCard({ record, selected = false, onSelect }: PatternCardProps) {
  const palette = PALETTES[record.patch.palette]?.name ?? "Unknown";
  const scale = SCALES[record.patch.scale]?.name ?? "Unknown";

  return (
    <button
      type="button"
      className={`pattern-card ${selected ? "is-selected" : ""}`}
      onClick={() => onSelect(record.id)}
      aria-pressed={selected}
      aria-label={`Open Pattern #${record.id}, ${record.title}`}
    >
      <span className="pattern-card__art">
        <PatternSvg
          patch={record.patch}
          generation={record.generation}
          size={260}
          title={record.title}
        />
      </span>
      <span className="pattern-card__body">
        <span className="pattern-card__topline">
          <span>№ {String(record.id).padStart(3, "0")}</span>
          <span className="pattern-card__gen">GEN {record.generation}</span>
        </span>
        <strong className="pattern-card__title">{record.title}</strong>
        <span className="pattern-card__meta">
          {palette} / {scale} / {record.patch.bpm} BPM
        </span>
        <span className="pattern-card__stats">
          <span>{formatInteger(record.remixCount)} remixes</span>
          <span>{formatGnot(record.tipsUgnot)}</span>
        </span>
      </span>
    </button>
  );
}
