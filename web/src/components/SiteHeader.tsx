
interface SiteHeaderProps {
  signedIn: boolean;
  onOpenApp: () => void;
  onSignIn: () => void;
  onAnchor: (id: string) => void;
  onSearch: (query: string) => void;
}

const SECTIONS = [
  { id: "board", label: "Bounties" },
  { id: "how", label: "How it works" },
];

/** Marketing chrome. Never shows app navigation: this is the public site. */
export function SiteHeader({ signedIn, onOpenApp, onSignIn, onAnchor, onSearch }: SiteHeaderProps) {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <button type="button" className="brand" onClick={() => onAnchor("top")} aria-label="Payhold home">
          <span className="brand__text">
            <strong>Payhold</strong>
          </span>
        </button>

        <nav className="nav" aria-label="Site sections">
          {SECTIONS.map((section) => (
            <button key={section.id} type="button" onClick={() => onAnchor(section.id)}>
              {section.label}
            </button>
          ))}
        </nav>

        <form
          className="site-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const value = new FormData(e.currentTarget).get("q");
            onSearch(typeof value === "string" ? value : "");
          }}
        >
          <input name="q" placeholder="Search bounties…" aria-label="Search bounties" />
        </form>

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
