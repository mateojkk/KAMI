import { useState } from "react";
import { Avatar } from "../components/Avatar";
import { UsernamePrompt } from "../components/UsernamePrompt";
import { displayName, getAvatarVariant, getUsername, setAvatarVariant } from "../lib/identity";

interface SettingsViewProps {
  address: string;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClearNotifications: () => void;
  onSignOut: () => void;
  onConnect: () => void;
}

export function SettingsView({
  address,
  theme,
  onToggleTheme,
  onClearNotifications,
  onSignOut,
  onConnect,
}: SettingsViewProps) {
  const [tick, setTick] = useState(0);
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
