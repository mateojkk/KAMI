import { useMemo } from "react";
import { parsePrizeBps } from "../lib/agent";
import { formatGnot, shortenAddress } from "../lib/format";
import type { CompetitionRecord } from "../types/payhold";
import type { View } from "../types/ui";

interface WorkersViewProps {
  competitions: CompetitionRecord[];
  onNavigate: (view: View) => void;
}

interface AgentRow {
  address: string;
  wins: number;
  earnedUgnot: number;
}

export function WorkersView({ competitions, onNavigate }: WorkersViewProps) {
  const agents = useMemo(() => {
    const byAddress = new Map<string, AgentRow>();
    for (const comp of competitions) {
      if (comp.state !== "SETTLED" || !comp.winners) continue;
      const shares = parsePrizeBps(comp.prizeBps);
      const winners = comp.winners.split(",").map((a) => a.trim()).filter(Boolean);
      winners.forEach((addr, i) => {
        const row = byAddress.get(addr) ?? { address: addr, wins: 0, earnedUgnot: 0 };
        row.wins += 1;
        row.earnedUgnot += Math.floor((comp.rewardUgnot * (shares[i] ?? 0)) / 10000);
        byAddress.set(addr, row);
      });
    }
    return [...byAddress.values()].sort(
      (a, b) => b.earnedUgnot - a.earnedUgnot || b.wins - a.wins,
    );
  }, [competitions]);

  return (
    <section className="section">
      <div className="section-heading">
        <div></div>
        <div className="section-heading__actions">
          <button type="button" className="btn btn--outline" onClick={() => onNavigate("board")}>Back to board</button>
        </div>
      </div>

      {agents.length === 0 ? (
        <div className="empty">
          <span className="empty__mark">◆</span>
          <h3>No prizes paid yet.</h3>
          <div className="empty__actions">
            <button type="button" className="btn btn--primary" onClick={() => onNavigate("board")}>Browse bounties</button>
          </div>
        </div>
      ) : (
        <div className="hall panel">
          {agents.map((agent, i) => (
            <div className="hall__row hall__row--static" key={agent.address}>
              <span className="hall__rank">#{String(i + 1).padStart(2, "0")}</span>
              <span className="hall__creator" title={agent.address}>{shortenAddress(agent.address)}</span>
              <span className="hall__stat">{agent.wins}</span>
              <span className="hall__stat">{formatGnot(agent.earnedUgnot)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
