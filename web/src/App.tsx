import { useCallback, useEffect, useMemo, useState } from "react";
import { AppBar } from "./components/AppBar";
import { Mark } from "./components/Mark";
import { SiteHeader } from "./components/SiteHeader";
import { usePayholdData } from "./hooks/usePayholdData";
import { AuthProvider, useAuth } from "./lib/auth";
import { errorMessage, shortenHash, sleep } from "./lib/format";
import {
  DEFAULT_REALM_PATH,
  buildCreateJobArgs,
  callRealmTx,
  getNetwork,
  gnowebRealmUrl,
  gnowebWorkersUrl,
  type NetworkId,
} from "./lib/gno";
import { ACCESS, canAccess, jobIdFromPath, pathForJob, pathForView, viewFromPath } from "./lib/routes";
import { AgentView } from "./views/AgentView";
import { BoardView } from "./views/BoardView";
import { CreateView } from "./views/CreateView";
import { LandingView } from "./views/LandingView";
import { JobView } from "./views/JobView";
import { LoginView } from "./views/LoginView";
import { WorkersView } from "./views/WorkersView";
import type { JobRecord } from "./types/payhold";
import type { Theme, View } from "./types/ui";

const THEME_STORAGE_KEY = "payhold.theme";

function initialTheme(): Theme {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // Storage unavailable; fall through to the OS preference.
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}

function Shell() {
  const auth = useAuth();
  const [view, setView] = useState<View>(() => viewFromPath(window.location.pathname));
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [networkId, setNetworkId] = useState<NetworkId>("onyx");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(() => jobIdFromPath(window.location.pathname));
  const [blocked, setBlocked] = useState<View | null>(null);
  const [blockedPath, setBlockedPath] = useState<string | null>(null);

  const data = usePayholdData(networkId);
  const { jobs, stats, network } = data;

  const activeJob = useMemo(
    () => (selectedId === null ? null : jobs.find((job) => job.id === selectedId) ?? null),
    [jobs, selectedId],
  );

  const navigate = useCallback((next: View) => {
    const path = pathForView(next);
    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }
    setView(next);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  const replaceView = useCallback((next: View) => {
    const path = pathForView(next);
    if (window.location.pathname !== path) {
      window.history.replaceState({}, "", path);
    }
    setView(next);
  }, []);

  /** Return to the route the guard interrupted, keeping a job id in the URL. */
  const resumeRoute = useCallback(
    (target: View) => {
      const path = target === "job" && blockedPath ? blockedPath : pathForView(target);
      if (window.location.pathname !== path) {
        window.history.replaceState({}, "", path);
      }
      setView(target);
      if (target === "job") setSelectedId(jobIdFromPath(path));
    },
    [blockedPath],
  );

  useEffect(() => {
    const onPopState = () => {
      const next = viewFromPath(window.location.pathname);
      setView(next);
      if (next === "job") setSelectedId(jobIdFromPath(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Private mode: theme still applies for this session.
    }
  }, [theme]);

  // Route guard: the app shell requires a session, posting requires a wallet.
  useEffect(() => {
    if (!auth.ready) return;
    if (view === "landing" || view === "login") return;
    if (canAccess(view, auth.role)) return;
    setBlocked(view);
    setBlockedPath(window.location.pathname);
    replaceView("login");
  }, [auth.ready, auth.role, view, replaceView]);

  // A signed-in visitor has no reason to sit on the login screen.
  useEffect(() => {
    if (!auth.ready || view !== "login" || auth.role !== "member") return;
    const target = blocked && canAccess(blocked, "member") ? blocked : "board";
    setBlocked(null);
    setBlockedPath(null);
    resumeRoute(target);
  }, [auth.ready, auth.role, view, blocked, replaceView, resumeRoute]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 9000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const wallet = auth.address;

  const transact = useCallback(
    async (label: string, func: string, args: string[], sendUgnot = 0): Promise<JobRecord[] | null> => {
      if (network.id === "preview") {
        setNotice("Offline preview is read-only. Switch to Onyx to sign transactions.");
        return null;
      }
      if (!wallet) {
        setNotice("Sign in with Adena to sign this transaction.");
        return null;
      }
      const beforeCount = jobs.length;
      setBusy(true);
      setNotice(`${label} · waiting for Adena…`);
      try {
        const hash = await callRealmTx({
          caller: wallet,
          realmPath: DEFAULT_REALM_PATH,
          func,
          args,
          sendUgnot,
        });
        setNotice(`${label} submitted · ${shortenHash(hash)}. Confirming…`);
        let records = jobs;
        for (let attempt = 0; attempt < 6; attempt += 1) {
          await sleep(attempt === 0 ? 2200 : 1400);
          records = await data.refresh();
          if (records.length !== beforeCount || attempt >= 2) break;
        }
        setNotice(`${label} confirmed.`);
        return records;
      } catch (cause) {
        setNotice(`${label} failed: ${errorMessage(cause)}`);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [data, jobs, network.id, wallet],
  );

  const handleCreate = useCallback(
    async (params: {
      title: string;
      description: string;
      worker: string;
      submitBlocks: number;
      reviewBlocks: number;
      amountUgnot: number;
    }): Promise<JobRecord[] | null> => {
      const records = await transact("Post job", "CreateJob", buildCreateJobArgs(params), params.amountUgnot);
      if (records && records.length > 0) {
        setSelectedId(records[0]!.id);
      }
      return records;
    },
    [transact],
  );

  const act = useCallback(
    (label: string, func: string, args: string[]) => () => {
      void transact(label, func, args);
    },
    [transact],
  );

  const handleNetworkChange = useCallback((next: NetworkId) => {
    setNetworkId(next);
    setSelectedId(null);
    setNotice(
      next === "preview"
        ? "Offline preview. Read-only."
        : `Switching to ${getNetwork(next).shortLabel}…`,
    );
  }, []);

  const handleSignOut = useCallback(() => {
    auth.signOut();
    setBlocked(null);
    navigate("landing");
  }, [auth, navigate]);

  const openLogin = useCallback(() => navigate("login"), [navigate]);

  const openJob = useCallback((id: number) => {
    const path = pathForJob(id);
    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }
    setSelectedId(id);
    setView("job");
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  const scrollToSection = useCallback(
    (id: string) => {
      if (id === "top") {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const scroll = () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
      if (view !== "landing") {
        navigate("landing");
        window.setTimeout(scroll, 90);
      } else {
        scroll();
      }
    },
    [navigate, view],
  );

  const chainStatus =
    data.status === "loading"
      ? `Reading ${network.label}…`
      : data.status === "error"
        ? `Chain read failed: ${data.error}`
        : "";

  const statusText = notice || chainStatus;
  const showStatus = statusText !== "";
  const statusClass =
    data.status === "error"
      ? "is-error"
      : data.status === "loading"
        ? "is-loading"
        : network.id === "preview"
          ? "is-preview"
          : "is-live";

  const gnowebUrl = network.gnowebUrl || getNetwork("onyx").gnowebUrl;

  if (!auth.ready) {
    return (
      <div className="boot" role="status" aria-live="polite">
        <span className="boot__mark">
          <Mark size={20} />
        </span>
        <span>Resuming session…</span>
      </div>
    );
  }

  const isLogin = view === "login";
  const isSite = view === "landing";

  return (
    <div className={isSite || isLogin ? "app app--site" : "app app--console"}>
      {isSite ? (
        <SiteHeader
          signedIn={auth.role !== null}
          onOpenApp={() => navigate(auth.role ? "board" : "login")}
          onSignIn={openLogin}
          onAnchor={scrollToSection}
        />
      ) : null}

      {!isSite && !isLogin ? (
        <AppBar
          view={view}
          theme={theme}
          networkId={networkId}
          role={auth.role}
          address={auth.address}
          onNavigate={navigate}
          onToggleTheme={() => setTheme((cur) => (cur === "dark" ? "light" : "dark"))}
          onNetworkChange={handleNetworkChange}
          onSignOut={handleSignOut}
          onExit={() => navigate("landing")}
        />
      ) : null}

      {isLogin ? (
        <LoginView
          required={blocked && ACCESS[blocked] === "member" ? "member" : null}
          onSignedIn={() => {
            const target = blocked && canAccess(blocked, "member") ? blocked : "board";
            setBlocked(null);
            setBlockedPath(null);
            resumeRoute(target);
          }}
          onGuest={() => {
            const target = blocked && canAccess(blocked, "guest") ? blocked : "board";
            setBlocked(null);
            setBlockedPath(null);
            auth.continueAsGuest();
            resumeRoute(target);
          }}
          onExit={() => navigate("landing")}
        />
      ) : (
        <main className={isSite ? "site-main" : "console-main"}>
          {isSite || auth.role === "member" ? null : (
            <div className="guest-banner">
              <span>
                <b>Observer</b> · read-only. Claiming, funding and releasing need a key.
              </span>
              <button type="button" className="btn btn--primary btn--small" onClick={openLogin}>
                Sign in with Adena
              </button>
            </div>
          )}

          {isSite || !showStatus ? null : (
            <div className={`status-bar ${statusClass}`} role="status" aria-live="polite">
              <span className="status-bar__dot" aria-hidden="true" />
              <span className="status-bar__text">{statusText}</span>
            </div>
          )}

          {view === "landing" ? (
            <LandingView
              jobs={jobs}
              stats={stats}
              height={data.height}
              wallet={wallet}
              status={data.status}
              onNavigate={navigate}
              onOpenJob={openJob}
              onConnect={openLogin}
            />
          ) : null}

          {view === "board" ? (
            <BoardView
              jobs={jobs}
              stats={stats}
              height={data.height}
              error={data.status === "error" ? data.error : ""}
              network={network}
              onOpen={openJob}
              onNotice={setNotice}
              onNavigate={navigate}
              onRefresh={data.refresh}
              onPreview={() => setNetworkId("preview")}
            />
          ) : null}

          {view === "job" ? (
            <JobView
              job={activeJob}
              jobId={selectedId}
              loading={data.status === "loading"}
              error={data.status === "error" ? data.error : ""}
              onRetry={() => void data.refresh()}
              wallet={wallet}
              arbiter={stats.arbiter}
              busy={busy}
              readOnly={network.id === "preview" || auth.role !== "member"}
              height={data.height}
              network={network}
              gnowebUrl={gnowebUrl}
              onBack={() => navigate("board")}
              onClaim={(id) => act("Claim bounty", "ClaimJob", [String(id)])()}
              onSubmit={(id, proof) => act("Submit work", "SubmitWork", [String(id), proof])()}
              onApprove={(id) => act("Release escrow", "ApproveRelease", [String(id)])()}
              onReject={(id) => act("Dispute job", "RejectWork", [String(id)])()}
              onAcceptRefund={(id) => act("Concede refund", "AcceptRefund", [String(id)])()}
              onResolve={(id, bps) => act("Resolve dispute", "ResolveDispute", [String(id), String(bps)])()}
              onSettle={(id) => act("Settle expired job", "SettleExpired", [String(id)])()}
              onCancel={(id) => act("Cancel bounty", "CancelJob", [String(id)])()}
              onNotice={setNotice}
            />
          ) : null}

          {view === "create" ? (
            <CreateView
              wallet={wallet}
              busy={busy}
              network={network}
              onCreate={handleCreate}
              onNavigate={navigate}
              onNotice={setNotice}
              onConnect={openLogin}
            />
          ) : null}

          {view === "agent" ? (
            <AgentView
              jobs={jobs}
              stats={stats}
              height={data.height}
              network={network}
              wallet={wallet}
              onOpenJob={openJob}
              onNotice={setNotice}
              onConnect={openLogin}
            />
          ) : null}

          {view === "workers" ? <WorkersView jobs={jobs} onNavigate={navigate} /> : null}
        </main>
      )}

      {isSite ? (
        <footer className="site-footer">
          <div className="site-footer__brand">
            <span className="brand__mark" aria-hidden="true">
              <Mark size={18} />
            </span>
            <div>
              <strong>Payhold</strong>
            </div>
          </div>
          <nav className="site-footer__links" aria-label="Project links">
            <a href="https://github.com/mateojkk/KAMI" target="_blank" rel="noreferrer">
              Repository
            </a>
            <a href={gnowebRealmUrl(gnowebUrl)} target="_blank" rel="noreferrer">
              Realm board
            </a>
            <a href={gnowebWorkersUrl(gnowebUrl)} target="_blank" rel="noreferrer">
              Top agents
            </a>
            <button type="button" className="site-footer__link-button" onClick={openLogin}>
              Sign in
            </button>
          </nav>
          <span className="site-footer__meta">Escrow · Deadlines · Disputes · Gno.land</span>
        </footer>
      ) : null}
    </div>
  );
}
