import { NETWORK_PRESETS, type NetworkId } from "../lib/gno";
import { shortenAddress } from "../lib/format";
import type { Role } from "../lib/routes";
import type { Theme, View } from "../types/ui";
import { Mark } from "./Mark";

interface AppBarProps {
  view: View;
  theme: Theme;
  networkId: NetworkId;
  role: Role;
  address: string;
  onNavigate: (view: View) => void;
  onToggleTheme: () => void;
  onNetworkChange: (network: NetworkId) => void;
  onSignOut: () => void;
  onExit: () => void;
}

const APP_NAV: Array<{ id: View; label: string }> = [
  { id: "board", label: "Board" },
  { id: "create", label: "New job" },
  { id: "agent", label: "Agents" },
  { id: "workers", label: "Workers" },
];

/** Application chrome: utility-first, no marketing sections. */
export function AppBar({
  view,
  theme,
  networkId,
  role,
  address,
  onNavigate,
  onToggleTheme,
  onNetworkChange,
  onSignOut,
  onExit,
}: AppBarProps) {
  const who = role === "member" ? shortenAddress(address) : "Guest";

  return (
    <header className="appbar">
      <div className="appbar__inner">
        <button type="button" className="appbar__brand" onClick={() => onNavigate("board")} aria-label="Payhold app home">
          <span className="brand__mark" aria-hidden="true">
            <Mark size={12} />
          </span>
          <span className="appbar__name">Payhold</span>
          <span className="appbar__badge">App</span>
        </button>

        <nav className="appbar__nav" aria-label="Application">
          {APP_NAV.map((item) => (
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

        <div className="appbar__actions">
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
            className="icon-button"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
          >
            {theme === "dark" ? (
              <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                <circle cx="8" cy="8" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.4" />
                <path
                  d="M8 1.4v1.6M8 13v1.6M1.4 8H3M13 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1"
                  stroke="currentColor"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                <path
                  d="M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </button>

          <details className="account">
            <summary aria-label="Account menu">
              <span className={`account__dot account__dot--${role === "member" ? "member" : "guest"}`} aria-hidden="true" />
              <span className="account__who">{who}</span>
              <svg viewBox="0 0 12 12" width="9" height="9" aria-hidden="true">
                <path d="M2 4.5 6 8.5l4-4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
            </summary>
            <div className="account__menu">
              <div className="account__panel">
                <span className="account__label">{role === "member" ? "Signed in with" : "Session"}</span>
                <span className="account__value">{role === "member" ? shortenAddress(address, 10, 6) : "Read-only guest"}</span>
                {role === "member" ? <span className="account__hint">{address}</span> : null}
              </div>
              <button type="button" className="account__item" onClick={onExit}>
                Back to site
              </button>
              <button type="button" className="account__item account__item--danger" onClick={onSignOut}>
                Sign out
              </button>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
