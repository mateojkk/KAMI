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
            onClick={() => (item.id === "profile" ? address && onOpenProfile(address) : onNavigate(item.id))}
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
          <span className="account__who">{who}</span>
        </div>
      </div>
    </aside>
  );
}
