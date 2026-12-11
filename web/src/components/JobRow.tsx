import { formatGnot, shortenAddress, timeRemaining } from "../lib/format";
import type { JobRecord } from "../types/payhold";

interface JobRowProps {
  job: JobRecord;
  selected?: boolean;
  height: number | null;
  onSelect: (id: number) => void;
}

export function stateClass(state: string): string {
  switch (state) {
    case "OPEN":
      return "is-open";
    case "FUNDED":
      return "is-funded";
    case "SUBMITTED":
      return "is-submitted";
    case "DISPUTED":
      return "is-disputed";
    case "RELEASED":
      return "is-released";
    default:
      return "is-closed";
  }
}

export function JobRow({ job, selected = false, height, onSelect }: JobRowProps) {
  const deadline =
    job.state === "SUBMITTED" ? job.reviewDeadline : job.submitDeadline;
  const deadlineLabel = job.state === "SUBMITTED" ? "review" : "submit";
  const settled = ["RELEASED", "REFUNDED", "EXPIRED", "CANCELLED"].includes(job.state);

  return (
    <button
      type="button"
      className={`job-row ${selected ? "is-selected" : ""}`}
      onClick={() => onSelect(job.id)}
      aria-pressed={selected}
      aria-label={`Open job #${job.id}, ${job.title}`}
    >
      <span className="job-row__amount">{formatGnot(job.amountUgnot)}</span>
      <span className="job-row__body">
        <span className="job-row__title">
          <strong>{job.title}</strong>
          <small>#{job.id}</small>
        </span>
        <span className="job-row__meta">
          {job.poster ? shortenAddress(job.poster) : "unknown"} →{" "}
          {job.worker ? shortenAddress(job.worker) : "unclaimed"}
        </span>
      </span>
      <span className="job-row__deadline">
        {settled ? "—" : `${deadlineLabel}: ${timeRemaining(deadline, height) || "—"}`}
      </span>
      <span className={`status-chip ${stateClass(job.state)}`}>{job.state}</span>
    </button>
  );
}
