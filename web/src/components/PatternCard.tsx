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
      className={`kami-card pattern-row ${selected ? "is-selected" : ""}`}
      onClick={() => onSelect(record.id)}
      aria-pressed={selected}
      aria-label={`Open pattern #${record.id}, ${record.title}`}
    >
      <span className="pattern-row__art">
        <PatternSvg patch={record.patch} generation={record.generation} size={96} title={record.title} />
      </span>
      <span className="pattern-row__body">
        <span className="pattern-row__title">
          <strong>{record.title}</strong>
          <small>
            № {String(record.id).padStart(3, "0")} · GEN {record.generation}
          </small>
        </span>
        <span className="pattern-row__meta">
          {palette} / {scale} / {record.patch.bpm} BPM
        </span>
      </span>
      <span className="pattern-row__stats">
        <span>
          <b>{formatInteger(record.remixCount)}</b> remixes
        </span>
        <span>
          <b>{formatGnot(record.tipsUgnot)}</b>
        </span>
      </span>
    </button>
  );
}
