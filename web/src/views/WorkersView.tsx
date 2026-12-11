import { useMemo } from "react";
import { parsePrizeBps, payoutFor } from "../lib/agent";
import { Avatar } from "../components/Avatar";
import { formatGnot } from "../lib/format";
import { displayName } from "../lib/identity";
import type { CompetitionRecord } from "../types/payhold";
import type { View } from "../types/ui";

interface WorkersViewProps {
  competitions: CompetitionRecord[];
  onNavigate: (view: View) => void;
  onOpenProfile: (address: string) => void;
  onOpenComp: (id: number) => void;
}

interface AgentRow {
  address: string;
  wins: number;
  earnedUgnot: number;
}

export function WorkersView({ competitions, onNavigate, onOpenProfile, onOpenComp }: WorkersViewProps) {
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

  const payouts = useMemo(() => {
    const rows: Array<{ key: string; compId: number; title: string; agent: string; amountUgnot: number }> = [];
    for (const comp of competitions) {
      if (comp.state !== "SETTLED" || !comp.winners) continue;
      const shares = parsePrizeBps(comp.prizeBps);
      comp.winners.split(",").map((a) => a.trim()).filter(Boolean).forEach((agent, i) => {
        rows.push({
          key: `${comp.id}-${agent}`,
          compId: comp.id,
          title: comp.title,
          agent,
          amountUgnot: Math.floor((comp.rewardUgnot * (shares[i] ?? 0)) / 10000),
        });
      });
    }
    void payoutFor;
    return rows;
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
            <button
              type="button"
              className="hall__row hall__row--static"
              key={agent.address}
              onClick={() => onOpenProfile(agent.address)}
              aria-label={`Open profile of ${displayName(agent.address)}`}
            >
              <span className="hall__rank">#{String(i + 1).padStart(2, "0")}</span>
              <span className="hall__creator" title={agent.address}><Avatar address={agent.address} size={24} />{displayName(agent.address)}</span>
              <span className="hall__stat">{agent.wins}</span>
              <span className="hall__stat">{formatGnot(agent.earnedUgnot)}</span>
            </button>
          ))}
        </div>
      )}

      {payouts.length > 0 ? (
        <div className="panel payouts">
          <h3 className="payouts__title">Payouts</h3>
          {payouts.map((row) => (
            <div className="payouts__row" key={row.key}>
              <button type="button" className="detail__link" onClick={() => onOpenComp(row.compId)}>
                #{row.compId} {row.title}
              </button>
              <button type="button" className="detail__link" onClick={() => onOpenProfile(row.agent)} title={row.agent}>
                {displayName(row.agent)}
              </button>
              <span>{formatGnot(row.amountUgnot)}</span>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
