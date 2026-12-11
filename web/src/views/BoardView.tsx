import { useMemo, useState } from "react";
import { JobDetail } from "../components/JobDetail";
import { JobRow } from "../components/JobRow";
import { formatGnot, formatInteger, shortenAddress } from "../lib/format";
import type { NetworkPreset } from "../lib/gno";
import type { JobRecord, PayholdStats } from "../types/payhold";
import type { View } from "../types/ui";

type Filter = "all" | "open" | "active" | "submitted" | "disputed" | "done";

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All jobs" },
  { id: "open", label: "Open bounties" },
  { id: "active", label: "In progress" },
  { id: "submitted", label: "Awaiting approval" },
  { id: "disputed", label: "Disputed" },
  { id: "done", label: "Settled" },
];

function matches(filter: Filter, job: JobRecord): boolean {
  switch (filter) {
    case "open":
      return job.state === "OPEN";
    case "active":
      return job.state === "FUNDED";
    case "submitted":
      return job.state === "SUBMITTED";
    case "disputed":
      return job.state === "DISPUTED";
    case "done":
      return job.state === "RELEASED" || job.state === "REFUNDED" || job.state === "EXPIRED" || job.state === "CANCELLED";
    default:
      return true;
  }
}

interface BoardViewProps {
  jobs: JobRecord[];
  stats: PayholdStats;
  selected: JobRecord | null;
  height: number | null;
  wallet: string;
  busy: boolean;
  readOnly: boolean;
  network: NetworkPreset;
  gnowebUrl: string;
  error: string;
  onPreview: () => void;
  onSelect: (id: number) => void;
  onNavigate: (view: View) => void;
  onClaim: (id: number) => void;
  onSubmit: (id: number, proof: string) => void;
  onApprove: (id: number) => void;
  onReject: (id: number) => void;
  onAcceptRefund: (id: number) => void;
  onResolve: (id: number, bps: number) => void;
  onSettle: (id: number) => void;
  onCancel: (id: number) => void;
  onNotice: (message: string) => void;
  onRefresh: () => Promise<JobRecord[]>;
}

export function BoardView(props: BoardViewProps) {
  const { jobs, stats, selected, height, error, onSelect, onNavigate, onRefresh, onPreview } = props;
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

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
          <p>Every job is funded on-chain. Click one to act on it.</p>
        </div>
        <div className="section-heading__actions">
          <button type="button" className="btn btn--outline" onClick={() => void onRefresh()}>Refresh ↻</button>
          <button type="button" className="btn btn--primary btn--small" onClick={() => onNavigate("create")}>New job</button>
        </div>
      </div>

      <div className="board-metrics">
        <span><b>{formatInteger(stats.totalJobs)}</b> jobs</span>
        <span><b>{formatGnot(stats.heldUgnot)}</b> held</span>
        <span><b>{formatGnot(stats.totalReleasedUgnot)}</b> released</span>
        <span><b>{formatGnot(stats.totalRefundedUgnot)}</b> refunded</span>
        <span>arbiter <b title={stats.arbiter}>{shortenAddress(stats.arbiter)}</b></span>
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

      <div className={`board-layout ${selected ? "has-detail" : ""}`}>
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
              <JobRow key={job.id} job={job} selected={selected?.id === job.id} height={height} onSelect={onSelect} />
            ))
          )}
        </div>
        {selected ? (
          <JobDetail
            job={selected}
            wallet={props.wallet}
            arbiter={stats.arbiter}
            busy={props.busy}
            readOnly={props.readOnly}
            height={height}
            network={props.network}
            gnowebUrl={props.gnowebUrl}
            onClaim={props.onClaim}
            onSubmit={props.onSubmit}
            onApprove={props.onApprove}
            onReject={props.onReject}
            onAcceptRefund={props.onAcceptRefund}
            onResolve={props.onResolve}
            onSettle={props.onSettle}
            onCancel={props.onCancel}
            onNotice={props.onNotice}
          />
        ) : null}
      </div>
    </section>
  );
}
