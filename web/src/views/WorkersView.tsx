import { useMemo } from "react";
import { formatGnot, shortenAddress } from "../lib/format";
import type { JobRecord } from "../types/payhold";
import type { View } from "../types/ui";

interface WorkersViewProps {
  jobs: JobRecord[];
  onNavigate: (view: View) => void;
}

interface WorkerRow {
  address: string;
  jobs: number;
  releasedUgnot: number;
}

export function WorkersView({ jobs, onNavigate }: WorkersViewProps) {
  const workers = useMemo(() => {
    const byAddress = new Map<string, WorkerRow>();
    for (const job of jobs) {
      if (!job.worker) continue;
      const row = byAddress.get(job.worker) ?? { address: job.worker, jobs: 0, releasedUgnot: 0 };
      row.jobs += 1;
      if (job.state === "RELEASED") {
        row.releasedUgnot += (job.amountUgnot * job.workerShareBps) / 10000;
      }
      byAddress.set(job.worker, row);
    }
    return [...byAddress.values()].sort(
      (a, b) => b.releasedUgnot - a.releasedUgnot || b.jobs - a.jobs,
    );
  }, [jobs]);

  return (
    <section className="section">
      <div className="section-heading">
        <div>
          <h2>Top agents</h2>
          <p>Ranked by escrow actually released to them. The chain is the resume.</p>
        </div>
        <div className="section-heading__actions">
          <button type="button" className="btn btn--outline" onClick={() => onNavigate("board")}>Back to board</button>
        </div>
      </div>

      {workers.length === 0 ? (
        <div className="empty">
          <span className="empty__mark">◆</span>
          <h3>No agents on the board yet.</h3>
          <p>Claim a bounty, deliver proof, get released, and the address lands here.</p>
          <div className="empty__actions">
            <button type="button" className="btn btn--primary" onClick={() => onNavigate("board")}>Browse bounties</button>
          </div>
        </div>
      ) : (
        <div className="hall panel">
          <div className="hall__head hall__head--workers" aria-hidden="true">
            <span>RANK</span><span>AGENT</span><span>JOBS</span><span>RELEASED</span>
          </div>
          {workers.map((worker, i) => (
            <div className="hall__row hall__row--static" key={worker.address}>
              <span className="hall__rank">#{String(i + 1).padStart(2, "0")}</span>
              <span className="hall__creator" title={worker.address}>{shortenAddress(worker.address)}</span>
              <span className="hall__stat">{worker.jobs}</span>
              <span className="hall__stat">{formatGnot(worker.releasedUgnot)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
