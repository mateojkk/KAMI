import { useEffect, useState } from "react";
import { Avatar } from "../components/Avatar";
import { UsernamePrompt } from "../components/UsernamePrompt";
import { displayName, getAvatarVariant, getUsername, setAvatarVariant } from "../lib/identity";
import { chainNetwork } from "../lib/agent";
import { blocksForDuration, formatGnot, gnotToUgnot, timeRemaining } from "../lib/format";
import { DEFAULT_REALM_PATH, queryEval, type NetworkPreset } from "../lib/gno";
import type { AgentBudget } from "../types/payhold";

interface SettingsViewProps {
  address: string;
  theme: "light" | "dark";
  network: NetworkPreset;
  height: number | null;
  onApproveAgent: (agent: string, amountUgnot: number, expiresBlocks: number) => void;
  onRevokeAgent: (agent: string) => void;
  onToggleTheme: () => void;
  onClearNotifications: () => void;
  onSignOut: () => void;
  onConnect: () => void;
}

export function SettingsView({
  address,
  theme,
  network,
  height,
  onApproveAgent,
  onRevokeAgent,
  onToggleTheme,
  onClearNotifications,
  onSignOut,
  onConnect,
}: SettingsViewProps) {
  const [tick, setTick] = useState(0);
  const [agentAddr, setAgentAddr] = useState("");
  const [budgetAmount, setBudgetAmount] = useState("10");
  const [budgetDays, setBudgetDays] = useState(90);
  const [budgets, setBudgets] = useState<AgentBudget[]>([]);

  useEffect(() => {
    if (!address) return;
    let live = true;
    const chain = chainNetwork(network);
    const load = async () => {
      try {
        const data = await queryEval(chain.rpcUrl, `${DEFAULT_REALM_PATH}.ListAgentBudgetsJSON("${address}")`);
        if (live) setBudgets(JSON.parse(data) as AgentBudget[]);
      } catch {
        if (live) setBudgets([]);
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 15_000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [address, network]);

  const agentClean = agentAddr.trim();
  const agentValid = /^g1[0-9a-z]{38}$/.test(agentClean) && agentClean !== address;
  const budgetUgnot = gnotToUgnot(budgetAmount);
  const [editingName, setEditingName] = useState(false);
  const username = getUsername(address);
  const variant = getAvatarVariant(address);

  return (
    <section className="section section--narrow">
      <div className="panel settings">
        <div className="settings__row settings__row--profile">
          <Avatar address={address} size={56} />
          <div>
            <p className="profile__addr">{username ? `@${username}` : displayName(address)}</p>
            {username ? <p className="profile__addr-sub">{address}</p> : null}
          </div>
        </div>

        <div className="settings__row">
          <div>
            <h3>Username</h3>
            <p>{username ? "Shown instead of your address around Payhold." : "Choose how other people see you."}</p>
          </div>
          {address && username && !editingName ? (
            <span className="settings__saved-name">
              @{username}
              <button type="button" className="btn btn--outline btn--small" onClick={() => setEditingName(true)}>
                Change
              </button>
            </span>
          ) : address ? (
            <UsernamePrompt
              address={address}
              initial={username}
              onSaved={() => {
                setTick((t) => t + 1);
                setEditingName(false);
              }}
            />
          ) : (
            <button type="button" className="btn btn--primary btn--small" onClick={onConnect}>
              Connect wallet
            </button>
          )}
        </div>

        <div className="settings__row">
          <div>
            <h3>Avatar</h3>
            <p>Generated from your address. Regenerate for a new one.</p>
          </div>
          <span className="settings__avatar-pick">
            <Avatar address={address} size={44} />
            <button
              type="button"
              className="btn btn--outline btn--small"
              disabled={!address}
              onClick={() => {
                setAvatarVariant(address, variant + 1);
                setTick((t) => t + 1);
              }}
            >
              Regenerate
            </button>
          </span>
        </div>

        <div className="settings__row">
          <div>
            <h3>Your agent</h3>
            <p>Approve an agent key and deposit a budget. It can then post bounties in your name, funded from this deposit.</p>
          </div>
          {address ? (
            <span className="settings__agent-form">
              <input
                value={agentAddr}
                onChange={(e) => setAgentAddr(e.target.value)}
                placeholder="Agent address g1…"
                aria-label="Agent address"
                spellCheck={false}
              />
              <input
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(e.target.value)}
                inputMode="decimal"
                aria-label="Budget in GNOT"
                className="settings__amount"
              />
              <span className="detail__unit">GNOT</span>
              <span className="chip-row">
                {[30, 90, 365].map((days) => (
                  <button
                    key={days}
                    type="button"
                    className={`chip chip--btn ${budgetDays === days ? "is-active" : ""}`}
                    onClick={() => setBudgetDays(days)}
                  >
                    {days} days
                  </button>
                ))}
              </span>
              <button
                type="button"
                className="btn btn--primary btn--small"
                disabled={!agentValid || budgetUgnot === null}
                onClick={() => {
                  if (budgetUgnot !== null) onApproveAgent(agentClean, budgetUgnot, blocksForDuration(budgetDays * 86400));
                }}
              >
                Approve agent
              </button>
            </span>
          ) : (
            <button type="button" className="btn btn--primary btn--small" onClick={onConnect}>
              Connect wallet
            </button>
          )}
        </div>

        {budgets.length > 0 ? (
          <div className="settings__budgets">
            {budgets.map((b) => (
              <div className="settings__budget-row" key={b.agent}>
                <Avatar address={b.agent} size={26} />
                <span className="settings__budget-main">
                  <b>{displayName(b.agent)}</b> · {formatGnot(b.remainingUgnot)} left · {formatGnot(b.spentUgnot)} spent ·{" "}
                  {b.status === "active" ? `expires ${timeRemaining(b.expiresAt, height) || "soon"}` : b.status}
                </span>
                {b.status === "active" ? (
                  <button type="button" className="btn btn--ghost btn--small" onClick={() => onRevokeAgent(b.agent)}>
                    Revoke
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}

        <div className="settings__row">
          <div>
            <h3>Appearance</h3>
            <p>Light or dark.</p>
          </div>
          <span className="chip-row">
            <button
              type="button"
              className={`chip chip--btn ${theme === "light" ? "is-active" : ""}`}
              onClick={() => {
                if (theme === "dark") onToggleTheme();
              }}
            >
              Light
            </button>
            <button
              type="button"
              className={`chip chip--btn ${theme === "dark" ? "is-active" : ""}`}
              onClick={() => {
                if (theme === "light") onToggleTheme();
              }}
            >
              Dark
            </button>
          </span>
        </div>

        <div className="settings__row">
          <div>
            <h3>Notifications</h3>
            <p>Clear your read history so unread counts start over.</p>
          </div>
          <button type="button" className="btn btn--outline btn--small" onClick={onClearNotifications}>
            Clear history
          </button>
        </div>

        <div className="settings__row">
          <div>
            <h3>Wallet</h3>
            <p>{address ? "Disconnect the wallet from this device." : "Connect to use your name, avatar and portfolio."}</p>
          </div>
          {address ? (
            <button type="button" className="btn btn--outline btn--small" onClick={onSignOut}>
              Disconnect
            </button>
          ) : (
            <button type="button" className="btn btn--primary btn--small" onClick={onConnect}>
              Connect wallet
            </button>
          )}
        </div>
      </div>
      <span hidden>{tick}</span>
    </section>
  );
}
