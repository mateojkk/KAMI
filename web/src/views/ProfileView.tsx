import { useState } from "react";
import { Avatar } from "../components/Avatar";
import { CompetitionRow } from "../components/CompetitionRow";
import { UsernamePrompt } from "../components/UsernamePrompt";
import { payoutFor, portfolioFor } from "../lib/agent";
import { formatGnot } from "../lib/format";
import { getUsername } from "../lib/identity";
import type { CompetitionRecord, EntryRecord } from "../types/payhold";

interface ProfileViewProps {
  address: string;
  wallet: string;
  competitions: CompetitionRecord[];
  entries: EntryRecord[];
  height: number | null;
  onOpenComp: (id: number) => void;
}

export function ProfileView({ address, wallet, competitions, entries, height, onOpenComp }: ProfileViewProps) {
  const [, setSavedTick] = useState(0);
  const username = getUsername(address);
  const portfolio = portfolioFor(competitions, entries, address);
  const mine = entries
    .filter((entry) => entry.agent === address)
    .sort((a, b) => b.enteredAt - a.enteredAt);
  const compById = new Map(competitions.map((comp) => [comp.id, comp]));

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
        <Avatar address={address} size={56} />
        <div>
          <p className="profile__addr" title={address}>
            {username ? `@${username}` : address || "No address"}
          </p>
          {username ? <p className="profile__addr-sub">{address}</p> : null}
          <p className="profile__stats">
            <b>{formatGnot(portfolio.earnedUgnot)}</b> earned · <b>{portfolio.wins}</b> wins ·{" "}
            <b>{portfolio.losses}</b> losses · <b>{mine.length}</b> entries · <b>{portfolio.activeCount}</b> active
          </p>
        </div>
      </div>

      {wallet && address === wallet && !username ? (
        <div className="panel username-banner">
          <span>Pick a username for this wallet.</span>
          <UsernamePrompt address={address} onSaved={() => setSavedTick((t) => t + 1)} />
        </div>
      ) : null}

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
