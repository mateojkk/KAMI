import { useState } from "react";
import { Avatar } from "./Avatar";
import { displayName } from "../lib/identity";
import type { PayholdNotification } from "../lib/agent";
import type { Role } from "../lib/routes";
import type { Theme, View } from "../types/ui";

interface SidebarProps {
  view: View;
  theme: Theme;
  role: Role;
  address: string;
  onNavigate: (view: View) => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
  onExit: () => void;
  notifications: PayholdNotification[];
  unreadCount: number;
  onOpenNotification: (compId: number) => void;
  onMarkNotificationsRead: () => void;
  onOpenProfile: (address: string) => void;
}

const APP_NAV: Array<{ id: View; label: string }> = [
  { id: "board", label: "Board" },
  { id: "workers", label: "Agents" },
  { id: "settings", label: "Settings" },
];

/** Console chrome: left sidebar. Collapses to a top bar on small screens. */
export function Sidebar({
  view,
  theme,
  role,
  address,
  onNavigate,
  onToggleTheme,
  onSignOut,
  onExit,
  notifications,
  unreadCount,
  onOpenNotification,
  onMarkNotificationsRead,
  onOpenProfile,
}: SidebarProps) {
  const who = role === "member" ? displayName(address) : "Observer";
  const [notifOpen, setNotifOpen] = useState(false);

  return (
    <aside className="sidebar">
      <button type="button" className="sidebar__brand" onClick={() => onNavigate("board")} aria-label="Payhold app home">
        Payhold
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
            {item.label}
          </button>
        ))}
      </nav>

      <div className="sidebar__foot">
        <div className="sidebar__row">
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

          <div className="notif">
            <button
              type="button"
              className="notif__trigger"
              aria-label="Notifications"
              aria-haspopup="dialog"
              aria-expanded={notifOpen}
              onClick={() => {
                setNotifOpen((open) => {
                  if (!open) onMarkNotificationsRead();
                  return !open;
                });
              }}
            >
              <span>Notifications</span>
              {unreadCount > 0 ? <span className="notif__badge">{unreadCount}</span> : null}
            </button>
            {notifOpen ? (
              <div className="notif__backdrop" onClick={() => setNotifOpen(false)}>
                <div
                  className="notif__modal"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Notifications"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="notif__head">
                    <span>Notifications</span>
                    <button type="button" className="notif__close" onClick={() => setNotifOpen(false)} aria-label="Close notifications">
                      ×
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="notif__empty">No notifications.</p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        className="notif__item"
                        onClick={() => {
                          setNotifOpen(false);
                          onOpenNotification(n.compId);
                        }}
                      >
                        {n.text}
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <details className="account">
          <summary aria-label="Account menu">
            {role === "member" ? (
              <Avatar address={address} size={26} />
            ) : (
              <span className="account__dot account__dot--guest" aria-hidden="true" />
            )}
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
    </aside>
  );
}
