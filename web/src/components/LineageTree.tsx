import { useMemo } from "react";
import type { PatternRecord } from "../types/pattern";

interface LineageTreeProps {
  record: PatternRecord;
  records: PatternRecord[];
  onSelect: (id: number) => void;
}

export function LineageTree({ record, records, onSelect }: LineageTreeProps) {
  const byId = useMemo(() => new Map(records.map((item) => [item.id, item])), [records]);
  return (
    <div className="lineage">
      <LineageNode
        id={record.id}
        byId={byId}
        onSelect={onSelect}
        depth={0}
        seen={new Set<number>()}
      />
    </div>
  );
}

interface LineageNodeProps {
  id: number;
  byId: Map<number, PatternRecord>;
  onSelect: (id: number) => void;
  depth: number;
  seen: Set<number>;
}

function LineageNode({ id, byId, onSelect, depth, seen }: LineageNodeProps) {
  const record = byId.get(id);
  if (!record || seen.has(id) || depth > 8) return null;

  const nextSeen = new Set(seen);
  nextSeen.add(id);
  const parents = [record.parentA, record.parentB].filter(
    (parent) => parent > 0 && !nextSeen.has(parent),
  );

  return (
    <div className="lineage__node">
      <button type="button" onClick={() => onSelect(record.id)}>
        <span>#{record.id}</span> {record.title}
        <small>GEN {record.generation}</small>
      </button>
      {parents.length > 0 ? (
        <div className="lineage__children">
          {parents.map((parent) => (
            <LineageNode
              key={parent}
              id={parent}
              byId={byId}
              onSelect={onSelect}
              depth={depth + 1}
              seen={nextSeen}
            />
          ))}
        </div>
      ) : (
        <span className="lineage__origin">genesis original</span>
      )}
    </div>
  );
}
