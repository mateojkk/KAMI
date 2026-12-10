import { NETWORK_PRESETS, type NetworkId } from "../lib/gno";
import { shortenAddress } from "../lib/format";
import type { Theme, View } from "../types/ui";

interface HeaderProps {
  view: View;
  theme: Theme;
  networkId: NetworkId;
  wallet: string;
  busy: boolean;
  onNavigate: (view: View) => void;
  onToggleTheme: () => void;
  onNetworkChange: (network: NetworkId) => void;
  onConnect: () => void;
  onDisconnect: () => void;
}

const NAV_ITEMS: Array<{ id: View; label: string }> = [
  { id: "landing", label: "Home" },
  { id: "board", label: "Board" },
  { id: "create", label: "New job" },
  { id: "agent", label: "For agents" },
  { id: "workers", label: "Top workers" },
];

export function Header({
  view,
  theme,
  networkId,
  wallet,
  busy,
  onNavigate,
  onToggleTheme,
  onNetworkChange,
  onConnect,
  onDisconnect,
}: HeaderProps) {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <button
          type="button"
          className="brand"
          onClick={() => onNavigate("landing")}
          aria-label="EscrowDesk home"
        >
          <span className="brand__mark" aria-hidden="true">
            ◆
          </span>
          <span className="brand__text">
            <strong>ESCROWDESK</strong>
            <small>MONEY HELD UNTIL WORK IS DONE</small>
          </span>
        </button>

        <nav className="nav" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={view === item.id ? "is-active" : ""}
              onClick={() => onNavigate(item.id)}
              aria-current={view === item.id ? "page" : undefined}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="header-actions">
          <label className="network-picker">
            <span className="network-picker__dot" aria-hidden="true" />
            <select
              aria-label="Network"
              value={networkId}
              onChange={(event) => onNetworkChange(event.target.value as NetworkId)}
            >
              {NETWORK_PRESETS.map((network) => (
                <option key={network.id} value={network.id}>
                  {network.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="theme-toggle"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
          >
            {theme === "dark" ? "☀ Light" : "☾ Dark"}
          </button>

          <button
            type="button"
            className={`wallet ${wallet ? "is-connected" : ""}`}
            onClick={wallet ? onDisconnect : onConnect}
            disabled={busy}
            title={wallet ? `${wallet} — click to disconnect` : "Connect Adena Wallet"}
          >
            {wallet ? (
              <>
                <span className="wallet__dot" aria-hidden="true" />
                {shortenAddress(wallet)}
              </>
            ) : (
              "Connect Adena"
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
