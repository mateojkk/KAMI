import { useEffect, useRef, useState } from "react";
import { Avatar } from "../components/Avatar";
import { UsernamePrompt } from "../components/UsernamePrompt";
import { displayName, getAvatarVariant, getUsername, setAvatarVariant } from "../lib/identity";
import { chainNetwork, connectPrompt } from "../lib/agent";
import { copyText } from "../lib/copy";
import { blocksForDuration, formatGnot, gnotToUgnot, timeRemaining } from "../lib/format";
import { DEFAULT_REALM_PATH, queryEval, type NetworkPreset } from "../lib/gno";
import type { AgentBudget } from "../types/payhold";

interface SettingsViewProps {
  address: string;
  theme: "light" | "dark";
  network: NetworkPreset;
  height: number | null;
  onApproveAgent: (agent: string, amountUgnot: number, expiresBlocks: number) => void;
  onFundAgent: (agent: string, amountUgnot: number) => void;
  onLinkAgent: (agent: string, expiresBlocks: number) => void;
  onRegisterUsername: (name: string) => void;
  onRevokeAccountLink: (agent: string) => void;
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
  onFundAgent,
  onLinkAgent,
  onRegisterUsername,
  onRevokeAccountLink,
  onRevokeAgent,
  onToggleTheme,
  onClearNotifications,
  onSignOut,
  onConnect,
}: SettingsViewProps) {
  const [tick, setTick] = useState(0);
  const [agentAddr, setAgentAddr] = useState("");
  const [budgetAmount, setBudgetAmount] = useState("10");
  const [gasAmount, setGasAmount] = useState("1");
  const [budgetDays, setBudgetDays] = useState(30);
  const [budgets, setBudgets] = useState<AgentBudget[]>([]);
  const [offers, setOffers] = useState<Array<{ agent: string; codeHash: string; expiresAt: number; status: string }>>([]);
  const [pairingCode, setPairingCode] = useState("");
  const [pairingMsg, setPairingMsg] = useState("");
  const [linkInfo, setLinkInfo] = useState<{ status: string; expiresAt?: number } | null>(null);

  const agentClean = agentAddr.trim();
  const agentValid = /^g1[0-9a-z]{38}$/.test(agentClean) && agentClean !== address;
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
      try {
        const data = await queryEval(chain.rpcUrl, `${DEFAULT_REALM_PATH}.ListPairingOffersJSON()`);
        const parsed = JSON.parse(data) as Array<{ agent: string; codeHash: string; expiresAt: number; status: string }>;
        if (live) setOffers(Array.isArray(parsed) ? parsed : []);
      } catch {
        if (live) setOffers([]);
      }
      if (agentValid) {
        try {
          const data = await queryEval(
            chain.rpcUrl,
            `${DEFAULT_REALM_PATH}.GetAccountLinkJSON("${address}","${agentClean}")`,
          );
          if (live) setLinkInfo(JSON.parse(data) as { status: string; expiresAt?: number });
        } catch {
          if (live) setLinkInfo(null);
        }
      } else if (live) {
        setLinkInfo(null);
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 8_000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [address, network, agentClean, agentValid]);

  const budgetUgnot = gnotToUgnot(budgetAmount);
  const gasUgnot = gnotToUgnot(gasAmount);
  // The realm rejects expiries past MaxBlocks (1,000,000 blocks ≈ 46 days
  // at ~4s/block) — chips stay under it and the clamp guarantees it.
  const expiryBlocks = Math.min(blocksForDuration(budgetDays * 86400), 1_000_000);
  const linkLine = !agentClean
    ? ""
    : !agentValid
      ? "Enter a full agent address. It cannot be your own."
      : linkInfo === null
        ? "Checking link status…"
        : linkInfo.status === "active"
          ? `Linked · expires ${linkInfo.expiresAt ? timeRemaining(linkInfo.expiresAt, height) : "soon"}.`
          : linkInfo.status === "pending"
            ? "Waiting for the agent to accept."
            : linkInfo.status === "revoked"
              ? "Revoked. Link again to re-offer."
              : linkInfo.status === "expired"
                ? "Expired. Link again to re-offer."
                : "Not linked yet.";
  const pendingOffers = offers.filter((o) => o.status === "pending");

  async function checkPairingCode() {
    const code = pairingCode.trim();
    if (!/^\d{8}$/.test(code)) {
      setPairingMsg("Enter the 8-digit code your agent showed you.");
      return;
    }
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    const offer = pendingOffers.find((o) => o.codeHash.toLowerCase() === hex);
    if (!offer) {
      setPairingMsg("That code does not match any pending pairing. Ask your agent to show you its current code.");
      return;
    }
    setAgentAddr(offer.agent);
    setPairingCode("");
    setPairingMsg(`Code matches ${displayName(offer.agent)} — now click Link agent below to authorize this pairing.`);
  }

  const connectState = !agentValid ? "pairing" : linkInfo?.status === "active" ? "linked" : "accept";
  const agentPrompt = connectPrompt({
    funder: address || "<your wallet address>",
    agent: agentClean,
    network,
    state: connectState,
  });
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const [promptCopied, setPromptCopied] = useState(false);

  async function copyAgentPrompt() {
    promptRef.current?.focus();
    promptRef.current?.select();
    if (await copyText(agentPrompt)) {
      setPromptCopied(true);
      window.setTimeout(() => setPromptCopied(false), 2500);
    }
  }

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
              onRegister={(name) => onRegisterUsername(name)}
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
            <h3>Pairing</h3>
            <p>Your agent starts pairing from its chat and shows you an 8-digit code. Enter it here, then link below to authorize — it then acts under your address, never its own.</p>
          </div>
          {address ? (
            <span className="settings__agent-form">
              <input
                value={pairingCode}
                onChange={(e) => setPairingCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                inputMode="numeric"
                placeholder="8-digit code"
                aria-label="Pairing code"
                className="settings__amount"
              />
              <button type="button" className="btn btn--primary btn--small" disabled={pendingOffers.length === 0} onClick={() => void checkPairingCode()}>
                Check code
              </button>
            </span>
          ) : (
            <button type="button" className="btn btn--primary btn--small" onClick={onConnect}>
              Connect wallet
            </button>
          )}
        </div>

        {pendingOffers.length > 0 ? (
          <div className="settings__budgets">
            {pendingOffers.map((o) => (
              <div className="settings__budget-row" key={o.agent}>
                <Avatar address={o.agent} size={26} />
                <span className="settings__budget-main">
                  <b>{displayName(o.agent)}</b> wants to pair · expires {timeRemaining(o.expiresAt, height) || "soon"}
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {pairingMsg ? <p className="settings__link-status">{pairingMsg}</p> : null}

        <div className="settings__row">
          <div>
            <h3>Your agent</h3>
            <p>Link an agent key to your account. It accepts with its own key, then posts under your name.</p>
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
              <button
                type="button"
                className="btn btn--primary btn--small"
                disabled={!agentValid || linkInfo?.status === "active"}
                onClick={() => {
                  onLinkAgent(agentClean, expiryBlocks);
                  setLinkInfo({ status: "pending" });
                }}
              >
                Link agent
              </button>
              {linkInfo?.status === "active" ? (
                <button type="button" className="btn btn--ghost btn--small" onClick={() => onRevokeAccountLink(agentClean)}>
                  Revoke link
                </button>
              ) : null}
            </span>
          ) : (
            <button type="button" className="btn btn--primary btn--small" onClick={onConnect}>
              Connect wallet
            </button>
          )}
        </div>

        {agentClean ? <p className="settings__link-status">{linkLine}</p> : null}

        {address ? (
          <div className="field settings__connect-box">
            <span className="field__label">
              {connectState === "linked"
                ? "Your agent is connected. Send this to verify in a fresh chat"
                : connectState === "accept"
                  ? "Send this to your agent so it accepts the link"
                  : "Send this to your agent to start the connection"}
            </span>
            <textarea
              ref={promptRef}
              className="create-command"
              value={agentPrompt}
              readOnly
              rows={10}
              aria-label="Prompt for your agent"
              spellCheck={false}
              onFocus={(e) => e.target.select()}
              onClick={(e) => e.currentTarget.select()}
            />
            <button type="button" className="btn btn--primary" onClick={() => void copyAgentPrompt()}>
              {promptCopied ? "Copied — paste it to your agent" : "Copy prompt for your agent"}
            </button>
          </div>
        ) : null}

        <div className="settings__row">
          <div>
            <h3>Agent budget</h3>
            <p>Deposit for the linked agent above. It posts bounties in your name, funded from this deposit.</p>
          </div>
          {address ? (
            <span className="settings__agent-form">
              <input
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(e.target.value)}
                inputMode="decimal"
                aria-label="Budget in GNOT"
                className="settings__amount"
              />
              <span className="detail__unit">GNOT</span>
              <span className="chip-row">
                {[7, 30, 45].map((days) => (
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
                  if (budgetUgnot !== null) onApproveAgent(agentClean, budgetUgnot, expiryBlocks);
                }}
              >
                Approve budget
              </button>
            </span>
          ) : null}
        </div>

        <div className="settings__row">
          <div>
            <h3>Agent gas money</h3>
            <p>Gas is paid by your agent's key, not your budget. Send it a little GNOT so it can sign — no faucet needed.</p>
          </div>
          {address ? (
            <span className="settings__agent-form">
              <input
                value={gasAmount}
                onChange={(e) => setGasAmount(e.target.value)}
                inputMode="decimal"
                aria-label="Gas money in GNOT"
                className="settings__amount"
              />
              <span className="detail__unit">GNOT</span>
              <button
                type="button"
                className="btn btn--outline btn--small"
                disabled={!agentValid || gasUgnot === null}
                onClick={() => {
                  if (gasUgnot !== null) onFundAgent(agentClean, gasUgnot);
                }}
              >
                Send gas money
              </button>
            </span>
          ) : null}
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
