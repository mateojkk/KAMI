import { formatGnot, formatInteger } from "../lib/format";
import { PALETTES, SCALES, type KamiRecord } from "../types/kami";
import { OrigamiSvg } from "./OrigamiSvg";

interface KamiCardProps {
  record: KamiRecord;
  selected?: boolean;
  onSelect: (id: number) => void;
}

export function KamiCard({ record, selected = false, onSelect }: KamiCardProps) {
  const palette = PALETTES[record.patch.palette]?.name ?? "Unknown";
  const scale = SCALES[record.patch.scale]?.name ?? "Unknown";

  return (
    <button
      type="button"
      className={`kami-card ${selected ? "is-selected" : ""}`}
      onClick={() => onSelect(record.id)}
      aria-pressed={selected}
      aria-label={`Open Kami #${record.id}, ${record.title}`}
    >
      <span className="kami-card__art">
        <OrigamiSvg
          patch={record.patch}
          generation={record.generation}
          size={260}
          title={record.title}
        />
      </span>
      <span className="kami-card__body">
        <span className="kami-card__topline">
          <span>№ {String(record.id).padStart(3, "0")}</span>
          <span className="kami-card__gen">GEN {record.generation}</span>
        </span>
        <strong className="kami-card__title">{record.title}</strong>
        <span className="kami-card__meta">
          {palette} / {scale} / {record.patch.bpm} BPM
        </span>
        <span className="kami-card__stats">
          <span>{formatInteger(record.foldCount)} folds</span>
          <span>{formatGnot(record.tipsUgnot)}</span>
        </span>
      </span>
    </button>
  );
}
