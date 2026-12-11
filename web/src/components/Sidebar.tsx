import { useState } from "react";
import { Avatar } from "./Avatar";
import { displayName } from "../lib/identity";
import type { Role } from "../lib/routes";
import type { View } from "../types/ui";

interface SidebarProps {
  view: View;
  role: Role;
  address: string;
  onNavigate: (view: View) => void;
  onSignOut: () => void;
  onExit: () => void;
  unreadCount: number;
  onOpenProfile: (address: string) => void;
}

const APP_NAV: Array<{ id: View; label: string }> = [
  { id: "board", label: "Board" },
  { id: "workers", label: "Agents" },
  { id: "profile", label: "Profile" },
  { id: "notifications", label: "Notifications" },
  { id: "settings", label: "Settings" },
];

/** Console chrome: left sidebar. Collapses to a top bar on small screens. */
export function Sidebar({
  view,
  role,
  address,
  onNavigate,
  onSignOut,
  onExit,
  unreadCount,
  onOpenProfile,
}: SidebarProps) {
  const who = role === "member" ? displayName(address) : "Observer";
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem("payhold.sidebarCollapsed") === "1";
    } catch {
      return false;
    }
  });
  const toggleCollapsed = () => {
    setCollapsed((cur) => {
      try {
        window.localStorage.setItem("payhold.sidebarCollapsed", cur ? "0" : "1");
      } catch {
        // Private mode: collapse lasts this session only.
      }
      return !cur;
    });
  };

  return (
    <aside className={`sidebar${collapsed ? " is-collapsed" : ""}`}>
      <button type="button" className="sidebar__brand" onClick={() => onNavigate("board")} aria-label="Payhold app home">
        {collapsed ? "P" : "Payhold"}
      </button>

      <nav className="sidebar__nav" aria-label="Application">
        {APP_NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            className={view === item.id ? "is-active" : ""}
            onClick={() => onNavigate(item.id)}
            aria-current={view === item.id ? "page" : undefined}
          >
            <span className="sidebar__initial" aria-hidden="true">{item.label.charAt(0)}</span>
            <span className="sidebar__label">{item.label}</span>
            {item.id === "notifications" && unreadCount > 0 ? (
              <span className="notif__badge">{unreadCount}</span>
            ) : null}
          </button>
        ))}
      </nav>

      <div className="sidebar__foot">
        <button
          type="button"
          className="sidebar__collapse"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <span aria-hidden="true">{collapsed ? "›" : "‹"}</span>
          <span className="sidebar__label">Collapse</span>
        </button>

        <div className="account-wrap">
          {role === "member" ? (
            <Avatar address={address} size={26} />
          ) : (
            <span className="account__dot account__dot--guest" aria-hidden="true" />
          )}
          <details className="account">
          <summary aria-label="Account menu">
            <span className="account__who">{who}</span>
            <svg viewBox="0 0 12 12" width="9" height="9" aria-hidden="true">
              <path d="M2 4.5 6 8.5l4-4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
          </summary>
          <div className="account__menu">
            <div className="account__panel">
              <span className="account__label">{role === "member" ? "Signed in with" : "Session"}</span>
              <span className="account__value">{role === "member" ? displayName(address, 10, 6) : "Read-only observer"}</span>
              {role === "member" ? <span className="account__hint">{address}</span> : null}
            </div>
            {role === "member" ? (
              <button type="button" className="account__item" onClick={() => onOpenProfile(address)}>
                View profile
              </button>
            ) : null}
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
    </aside>
  );
}
