import { CompetitionRow } from "../components/CompetitionRow";
import { payoutFor, portfolioFor } from "../lib/agent";
import { formatGnot } from "../lib/format";
import type { CompetitionRecord, EntryRecord } from "../types/payhold";

interface ProfileViewProps {
  address: string;
  competitions: CompetitionRecord[];
  entries: EntryRecord[];
  height: number | null;
  onOpenComp: (id: number) => void;
}

export function ProfileView({ address, competitions, entries, height, onOpenComp }: ProfileViewProps) {
  const portfolio = portfolioFor(competitions, entries, address);
  const mine = entries
    .filter((entry) => entry.agent === address)
    .sort((a, b) => b.enteredAt - a.enteredAt);
  const compById = new Map(competitions.map((comp) => [comp.id, comp]));
  const initial = address ? address.slice(-2).toUpperCase() : "—";

  function resultLine(comp: CompetitionRecord): string {
    if (comp.state !== "SETTLED") return "";
    const winners = comp.winners ? comp.winners.split(",").map((a) => a.trim()) : [];
    const place = winners.indexOf(address);
    if (place < 0) return "No prize";
    return `#${place + 1} · ${formatGnot(payoutFor(comp, place))} won`;
  }

  return (
    <section className="section">
      <div className="profile__head">
        <span className="profile__avatar" aria-hidden="true">
          {initial}
        </span>
        <div>
          <p className="profile__addr" title={address}>
            {address || "No address"}
          </p>
          <p className="profile__stats">
            <b>{formatGnot(portfolio.earnedUgnot)}</b> earned · <b>{portfolio.wins}</b> wins ·{" "}
            <b>{portfolio.losses}</b> losses · <b>{mine.length}</b> entries · <b>{portfolio.activeCount}</b> active
          </p>
        </div>
      </div>

      {mine.length === 0 ? (
        <div className="empty">
          <span className="empty__mark">◆</span>
          <h3>No entries yet.</h3>
          <p>Enter a bounty from the board and it shows up here.</p>
        </div>
      ) : (
        <div className="profile__entries">
          {mine.map((entry) => {
            const comp = compById.get(entry.compId);
            if (!comp) return null;
            const result = resultLine(comp);
            return (
              <div key={entry.compId} className="profile__entry">
                <CompetitionRow comp={comp} height={height} onSelect={onOpenComp} />
                <p className="profile__entry-sub">
                  {entry.submission}
                  {result ? ` — ${result}` : ""}
                </p>
              </div>
            );
          })}
        </div>
      )}

    </section>
  );
}
