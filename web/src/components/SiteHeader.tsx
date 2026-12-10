import { Mark } from "./Mark";

interface SiteHeaderProps {
  signedIn: boolean;
  onOpenApp: () => void;
  onSignIn: () => void;
  onAnchor: (id: string) => void;
}

const SECTIONS = [
  { id: "loop", label: "The loop" },
  { id: "lifecycle", label: "Lifecycle" },
  { id: "philosophy", label: "Why it holds" },
  { id: "faq", label: "FAQ" },
];

/** Marketing chrome. Never shows app navigation — this is the public site. */
export function SiteHeader({ signedIn, onOpenApp, onSignIn, onAnchor }: SiteHeaderProps) {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <button type="button" className="brand" onClick={() => onAnchor("top")} aria-label="Payhold home">
          <span className="brand__mark" aria-hidden="true">
            <Mark />
          </span>
          <span className="brand__text">
            <strong>Payhold</strong>
            <small>Escrow on Gno.land</small>
          </span>
        </button>

        <nav className="nav" aria-label="Site sections">
          {SECTIONS.map((section) => (
            <button key={section.id} type="button" onClick={() => onAnchor(section.id)}>
              {section.label}
            </button>
          ))}
        </nav>

        <div className="header-actions">
          {signedIn ? null : (
            <button type="button" className="link-button" onClick={onSignIn}>
              Sign in
            </button>
          )}
          <button type="button" className="wallet" onClick={onOpenApp}>
            Open app
          </button>
        </div>
      </div>
    </header>
  );
}
