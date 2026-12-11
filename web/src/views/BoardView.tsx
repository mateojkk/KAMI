import { useMemo, useState } from "react";
import { JobRow } from "../components/JobRow";
import { queueBrief } from "../lib/agent";
import { formatGnot, formatInteger, shortenAddress } from "../lib/format";
import type { NetworkPreset } from "../lib/gno";
import type { JobRecord, PayholdStats } from "../types/payhold";
import type { View } from "../types/ui";

interface BoardViewProps {
  jobs: JobRecord[];
  stats: PayholdStats;
  height: number | null;
  error: string;
  network: NetworkPreset;
  onOpen: (id: number) => void;
  onNotice: (message: string) => void;
  onNavigate: (view: View) => void;
  onRefresh: () => Promise<JobRecord[]>;
  onPreview: () => void;
}

type Filter = "all" | "open" | "progress" | "review" | "disputed" | "settled";

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All jobs" },
  { id: "open", label: "Open bounties" },
  { id: "progress", label: "In progress" },
  { id: "review", label: "Awaiting approval" },
  { id: "disputed", label: "Disputed" },
  { id: "settled", label: "Settled" },
] as const;

function matches(filter: Filter, job: JobRecord): boolean {
  switch (filter) {
    case "open":
      return job.state === "OPEN";
    case "progress":
      return job.state === "FUNDED";
    case "review":
      return job.state === "SUBMITTED";
    case "disputed":
      return job.state === "DISPUTED";
    case "settled":
      return ["RELEASED", "REFUNDED", "EXPIRED", "CANCELLED"].includes(job.state);
    default:
      return true;
  }
}

export function BoardView(props: BoardViewProps) {
  const { jobs, stats, height, error, network, onOpen, onNavigate, onRefresh, onPreview, onNotice } = props;
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  async function copyQueue() {
    try {
      await navigator.clipboard.writeText(queueBrief(jobs, network, height));
      onNotice("Queue copied.");
    } catch {
      onNotice("Clipboard unavailable.");
    }
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter(
      (job) =>
        matches(filter, job) &&
        (q === "" || job.title.toLowerCase().includes(q) || job.description.toLowerCase().includes(q)),
    );
  }, [jobs, filter, query]);

  return (
    <section className="section board-section">
      <div className="section-heading">
        <div>
          <h2>Escrow board</h2>
          <p>Funds are already locked. Open a job for its brief, or copy the queue into an agent.</p>
        </div>
        <div className="section-heading__actions">
          <button type="button" className="btn btn--ghost" onClick={() => void copyQueue()}>Copy queue</button>
          <button type="button" className="btn btn--outline" onClick={() => void onRefresh()}>Refresh ↻</button>
          <button type="button" className="btn btn--primary btn--small" onClick={() => onNavigate("create")}>New job</button>
        </div>
      </div>

      <div className="board-metrics">
        <span><b>{formatInteger(stats.totalJobs)}</b> jobs</span>
        <span><b>{formatGnot(stats.heldUgnot)}</b> held</span>
        <span><b>{formatGnot(stats.totalReleasedUgnot)}</b> released</span>
        <span><b>{formatGnot(stats.totalRefundedUgnot)}</b> refunded</span>
        {stats.arbiter ? (
          <span>arbiter <b title={stats.arbiter}>{shortenAddress(stats.arbiter)}</b></span>
        ) : null}
        {height !== null ? <span>block <b>{height.toLocaleString()}</b></span> : null}
      </div>

      <div className="board-toolbar">
        <div className="board-filters" role="tablist" aria-label="Filter jobs">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={filter === f.id ? "is-active" : ""}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          className="board-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search jobs…"
          aria-label="Search jobs"
        />
      </div>

      <div className="job-list">
        {visible.length === 0 ? (
          <div className="empty">
            <span className="empty__mark">◆</span>
            <h3>{error ? "The chain is not answering." : "No jobs here."}</h3>
            <p>{error ? error : "Post the first job in this category. It takes a minute."}</p>
            <div className="empty__actions">
              {error ? (
                <>
                  <button type="button" className="btn btn--primary" onClick={() => void onRefresh()}>Try again</button>
                  <button type="button" className="btn btn--outline" onClick={onPreview}>Open offline preview</button>
                </>
              ) : (
                <button type="button" className="btn btn--primary" onClick={() => onNavigate("create")}>Post a job</button>
              )}
            </div>
          </div>
        ) : (
          visible.map((job) => (
            <JobRow key={job.id} job={job} height={height} onSelect={onOpen} />
          ))
        )}
      </div>
    </section>
  );
}
