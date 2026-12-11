import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth";
import type { Role } from "../lib/routes";

interface LoginViewProps {
  /** What the guard wanted: a wallet-backed member, or just any session. */
  required: Exclude<Role, null> | null;
  onSignedIn: () => void;
  onGuest: () => void;
  onExit: () => void;
}

const NOTES = [
  {
    title: "The wallet is the account",
    text: "Adena signs for you. There is no email, no password, and no session database holding your keys.",
  },
  {
    title: "Nothing is held by us",
    text: "Escrow lives in the realm. Signing in only proves which address is acting. The money never moves into an app account.",
  },
  {
    title: "Guest access is read-only",
    text: "Anyone can look at the board, the workers and the agent API. Claiming, posting and releasing need a wallet.",
  },
] as const;

export function LoginView({ required, onSignedIn, onGuest, onExit }: LoginViewProps) {
  const auth = useAuth();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!auth.busy) {
      setSlow(false);
      return;
    }
    const timer = window.setTimeout(() => setSlow(true), 7000);
    return () => window.clearTimeout(timer);
  }, [auth.busy]);

  const handleWallet = async () => {
    const ok = await auth.signIn();
    if (ok) onSignedIn();
  };

  return (
    <div className="login">
      <div className="login__panel">
        <button type="button" className="link-button login__back" onClick={onExit}>
          ← Back to site
        </button>

        <span className="section-heading__index">Account</span>
        <h1 className="login__title">
          Sign in to <em>Payhold</em>
        </h1>
        <p className="login__lead">
          {required === "member"
            ? "Posting a job moves real funds, so this part needs a wallet. Everything else can be browsed as a guest."
            : "Your wallet is the account. Sign in to claim bounties, post work and release escrow."}
        </p>

        <button
          type="button"
          className="btn btn--primary login__cta"
          onClick={() => void handleWallet()}
          disabled={auth.busy}
        >
          {auth.busy ? "Waiting for Adena…" : "Continue with Adena"}
        </button>

        {auth.error ? (
          <p className="login__error" role="alert">
            {auth.error}
          </p>
        ) : null}

        {auth.busy && slow ? (
          <p className="login__fine">
            No Adena window? Open the extension, unlock it, allow popups for this site, then reload and press again.
          </p>
        ) : null}

        <div className="login__divider">
          <span>or</span>
        </div>

        <button type="button" className="btn btn--outline login__cta" onClick={onGuest}>
          Explore as guest
        </button>
        <p className="login__fine">Read-only: the board, the workers and the agent API. No wallet needed.</p>

        <dl className="login__notes">
          {NOTES.map((note) => (
            <div key={note.title}>
              <dt>{note.title}</dt>
              <dd>{note.text}</dd>
            </div>
          ))}
        </dl>
      </div>

      <aside className="login__art" aria-hidden="true">
        <img src="/img/role-arbiter.svg" alt="" />
        <div className="login__art-caption">
          <p>Money held until the work is done.</p>
        </div>
      </aside>
    </div>
  );
}
