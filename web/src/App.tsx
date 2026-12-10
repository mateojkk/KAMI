import { useCallback, useEffect, useMemo, useState } from "react";
import { Header } from "./components/Header";
import { useEscrowDeskData } from "./hooks/useEscrowDeskData";
import { errorMessage, formatGnot, formatInteger, shortenAddress, shortenHash, sleep } from "./lib/format";
import {
  DEFAULT_REALM_PATH,
  buildCreateJobArgs,
  callRealmTx,
  clearStoredWallet,
  connectAdena,
  getNetwork,
  gnowebRealmUrl,
  gnowebWorkersUrl,
  restoreAdena,
  storeWallet,
  type NetworkId,
} from "./lib/gno";
import { BoardView } from "./views/BoardView";
import { AgentView } from "./views/AgentView";
import { CreateView } from "./views/CreateView";
import { LandingView } from "./views/LandingView";
import { WorkersView } from "./views/WorkersView";
import type { JobRecord } from "./types/escrowdesk";
import type { Theme, View } from "./types/ui";

const THEME_STORAGE_KEY = "escrowdesk.theme";

function initialTheme(): Theme {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // Storage unavailable; fall through to the OS preference.
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Landing at `/`; the app lives under `/app`. */
function pathForView(view: View): string {
  switch (view) {
    case "landing":
      return "/";
    case "board":
      return "/app";
    case "create":
      return "/app/create";
    case "agent":
      return "/app/agent";
    case "workers":
      return "/app/workers";
  }
}

function viewFromPath(pathname: string): View {
  if (pathname.startsWith("/app/create")) return "create";
  if (pathname.startsWith("/app/agent")) return "agent";
  if (pathname.startsWith("/app/workers")) return "workers";
  if (pathname.startsWith("/app")) return "board";
  return "landing";
}

export default function App() {
  const [view, setView] = useState<View>(() => viewFromPath(window.location.pathname));
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [networkId, setNetworkId] = useState<NetworkId>("onyx");
  const [wallet, setWallet] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const data = useEscrowDeskData(networkId);
  const { jobs, stats, network } = data;

  const selected = useMemo(
    () => jobs.find((job) => job.id === selectedId) ?? jobs[0] ?? null,
    [jobs, selectedId],
  );

  const navigate = useCallback((next: View) => {
    const path = pathForView(next);
    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }
    setView(next);
  }, []);

  useEffect(() => {
    const onPopState = () => setView(viewFromPath(window.location.pathname));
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

  useEffect(() => {
    if (jobs.length === 0) return;
    if (selectedId === null || !jobs.some((job) => job.id === selectedId)) {
      setSelectedId(jobs[0]!.id);
    }
  }, [jobs, selectedId]);

  useEffect(() => {
    let active = true;
    void restoreAdena().then((address) => {
      if (!active || !address) return;
      setWallet(address);
      setNotice(`Adena reconnected · ${shortenAddress(address)}`);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 9000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const transact = useCallback(
    async (label: string, func: string, args: string[], sendUgnot = 0): Promise<JobRecord[] | null> => {
      if (network.id === "preview") {
        setNotice("Offline preview is read-only. Switch to Onyx to sign transactions.");
        return null;
      }
      if (!wallet) {
        setNotice("Connect Adena to sign this transaction.");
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
      const records = await transact(
        "Post job",
        "CreateJob",
        buildCreateJobArgs(params),
        params.amountUgnot,
      );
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

  const handleConnect = useCallback(async () => {
    try {
      const address = await connectAdena();
      setWallet(address);
      storeWallet(address);
      setNotice(`Adena connected · ${shortenAddress(address)}`);
    } catch (cause) {
      setNotice(`Wallet connection failed: ${errorMessage(cause)}`);
    }
  }, []);

  const handleDisconnect = useCallback(() => {
    setWallet("");
    clearStoredWallet();
    setNotice("Adena disconnected.");
  }, []);

  const handleNetworkChange = useCallback((next: NetworkId) => {
    setNetworkId(next);
    setSelectedId(null);
    setNotice(
      next === "preview"
        ? "Offline preview · the three real open bounties, read-only."
        : `Switching to ${getNetwork(next).label}…`,
    );
  }, []);

  const chainStatus =
    data.status === "loading"
      ? `Reading ${network.label}…`
      : data.status === "error"
        ? `Chain read failed: ${data.error}`
        : `${formatInteger(stats.totalJobs)} jobs · ${formatGnot(stats.heldUgnot)} held · ${formatGnot(stats.totalReleasedUgnot)} released`;

  const statusText = notice || chainStatus;
  const statusClass =
    data.status === "error"
      ? "is-error"
      : data.status === "loading"
        ? "is-loading"
        : network.id === "preview"
          ? "is-preview"
          : "is-live";

  const gnowebUrl = network.gnowebUrl || getNetwork("onyx").gnowebUrl;
  const refreshedAt = data.updatedAt
    ? new Date(data.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "—";

  const openJob = useCallback(
    (id: number) => {
      setSelectedId(id);
      navigate("board");
    },
    [navigate],
  );

  return (
    <div className="app">
      <Header
        view={view}
        theme={theme}
        networkId={networkId}
        wallet={wallet}
        busy={busy}
        onNavigate={navigate}
        onToggleTheme={() => setTheme((cur) => (cur === "dark" ? "light" : "dark"))}
        onNetworkChange={handleNetworkChange}
        onConnect={() => void handleConnect()}
        onDisconnect={handleDisconnect}
      />

      <main className="site-main">
        <div className={`status-bar ${statusClass}`} role="status" aria-live="polite">
          <span className="status-bar__dot" aria-hidden="true" />
          <span className="status-bar__text">{statusText}</span>
          <span className="status-bar__meta">
            {network.shortLabel}
            {data.height !== null ? ` · block ${data.height.toLocaleString()}` : ""} · {refreshedAt}
          </span>
          <button
            type="button"
            className="status-bar__refresh"
            onClick={() => void data.refresh()}
            aria-label="Refresh chain data"
          >
            ↻
          </button>
        </div>

        {view === "landing" ? (
          <LandingView
            jobs={jobs}
            stats={stats}
            height={data.height}
            network={network}
            wallet={wallet}
            onNavigate={navigate}
            onOpenJob={openJob}
            onConnect={() => void handleConnect()}
          />
        ) : null}

        {view === "board" ? (
          <BoardView
            jobs={jobs}
            stats={stats}
            selected={selected}
            height={data.height}
            wallet={wallet}
            busy={busy}
            readOnly={network.id === "preview"}
            network={network}
            gnowebUrl={network.gnowebUrl}
            onSelect={setSelectedId}
            onNavigate={navigate}
            onClaim={(id) => act("Claim bounty", "ClaimJob", [String(id)])()}
            onSubmit={(id, proof) => act("Submit work", "SubmitWork", [String(id), proof])()}
            onApprove={(id) => act("Release escrow", "ApproveRelease", [String(id)])()}
            onReject={(id) => act("Dispute job", "RejectWork", [String(id)])()}
            onAcceptRefund={(id) => act("Concede refund", "AcceptRefund", [String(id)])()}
            onResolve={(id, bps) => act("Resolve dispute", "ResolveDispute", [String(id), String(bps)])()}
            onSettle={(id) => act("Settle expired job", "SettleExpired", [String(id)])()}
            onCancel={(id) => act("Cancel bounty", "CancelJob", [String(id)])()}
            onNotice={setNotice}
            onRefresh={data.refresh}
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
            onConnect={() => void handleConnect()}
          />
        ) : null}

        {view === "agent" ? (
          <AgentView jobs={jobs} stats={stats} network={network} wallet={wallet} onNotice={setNotice} />
        ) : null}

        {view === "workers" ? <WorkersView jobs={jobs} onNavigate={navigate} /> : null}
      </main>

      <footer className="site-footer">
        <div className="site-footer__brand">
          <span className="brand__mark" aria-hidden="true">◆</span>
          <div>
            <strong>ESCROWDESK</strong>
            <small>Money held until work is done</small>
          </div>
        </div>
        <nav className="site-footer__links" aria-label="Project links">
          <a href="https://github.com/mateojkk/KAMI" target="_blank" rel="noreferrer">Repository</a>
          <a href={gnowebRealmUrl(gnowebUrl)} target="_blank" rel="noreferrer">Realm board</a>
          <a href={gnowebWorkersUrl(gnowebUrl)} target="_blank" rel="noreferrer">Top workers</a>
        </nav>
        <span className="site-footer__meta">Escrow · Deadlines · Disputes — on Gno.land</span>
      </footer>
    </div>
  );
}
