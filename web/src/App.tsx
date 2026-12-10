import { useCallback, useEffect, useMemo, useState } from "react";
import { Header } from "./components/Header";
import { usePatternData } from "./hooks/usePatternData";
import { usePlayer } from "./hooks/usePlayer";
import { errorMessage, formatGnot, formatInteger, shortenAddress, shortenHash, sleep } from "./lib/format";
import {
  DEFAULT_REALM_PATH,
  buildMintArgs,
  callRealmTx,
  clearStoredWallet,
  connectAdena,
  getNetwork,
  gnowebLeaderboardUrl,
  gnowebRealmUrl,
  restoreAdena,
  storeWallet,
  type NetworkId,
} from "./lib/gno";
import { GalleryView } from "./views/GalleryView";
import { LandingView } from "./views/LandingView";
import { StudioView } from "./views/StudioView";
import { RemixView } from "./views/RemixView";
import { HallView } from "./views/HallView";
import type { PatternRecord, Patch } from "./types/pattern";
import type { Theme, View } from "./types/ui";

const THEME_STORAGE_KEY = "loopwave.theme";

function initialTheme(): Theme {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // Storage unavailable; fall through to the OS preference.
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function newestId(records: PatternRecord[]): number | null {
  if (records.length === 0) return null;
  return records.reduce((highest, record) => (record.id > highest ? record.id : highest), records[0]!.id);
}

/** The landing page lives at `/`; the studio app lives under `/app`. */
function pathForView(view: View): string {
  switch (view) {
    case "landing":
      return "/";
    case "gallery":
      return "/app";
    case "studio":
      return "/app/studio";
    case "remix":
      return "/app/remix";
    case "hall":
      return "/app/hall";
  }
}

function viewFromPath(pathname: string): View {
  if (pathname.startsWith("/app/studio")) return "studio";
  if (pathname.startsWith("/app/remix")) return "remix";
  if (pathname.startsWith("/app/hall")) return "hall";
  if (pathname.startsWith("/app")) return "gallery";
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

  const data = usePatternData(networkId);
  const player = usePlayer();
  const { stop } = player;

  const selected = useMemo(
    () => data.records.find((record) => record.id === selectedId) ?? data.records[0] ?? null,
    [data.records, selectedId],
  );

  useEffect(() => {
    if (data.records.length === 0) {
      if (selectedId !== null) setSelectedId(null);
      return;
    }
    if (selectedId === null || !data.records.some((record) => record.id === selectedId)) {
      setSelectedId(data.records[0]!.id);
    }
  }, [data.records, selectedId]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Private mode: theme still applies for this session.
    }
  }, [theme]);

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
    stop();
  }, [view, networkId, stop]);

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
    async (
      label: string,
      func: string,
      args: string[],
      options: { sendUgnot?: number; expectNewRecord?: boolean } = {},
    ): Promise<PatternRecord[] | null> => {
      if (data.network.id === "preview") {
        setNotice("Offline Preview is read-only. Switch to Onyx Testnet to sign transactions.");
        return null;
      }
      if (!wallet) {
        setNotice("Connect Adena to sign this transaction.");
        return null;
      }

      const expectNew = options.expectNewRecord ?? true;
      const beforeCount = data.records.length;
      const beforeNewest = newestId(data.records);

      setBusy(true);
      setNotice(`${label} · waiting for Adena…`);
      try {
        const hash = await callRealmTx({
          caller: wallet,
          realmPath: DEFAULT_REALM_PATH,
          func,
          args,
          sendUgnot: options.sendUgnot,
        });
        setNotice(`${label} submitted · ${shortenHash(hash)}. Confirming…`);

        // Onyx blocks land in a couple of seconds. Poll rather than guess so a
        // slow block cannot leave the new Pattern missing from the gallery.
        let records = data.records;
        const attempts = expectNew ? 9 : 3;
        for (let attempt = 0; attempt < attempts; attempt += 1) {
          await sleep(attempt === 0 ? 2200 : 1400);
          records = await data.refresh();
          const newest = newestId(records) ?? 0;
          if (!expectNew || records.length > beforeCount || newest > (beforeNewest ?? 0)) {
            break;
          }
        }

        const confirmed = expectNew
          ? records.length > beforeCount || (newestId(records) ?? 0) > (beforeNewest ?? 0)
          : true;
        setNotice(
          confirmed
            ? `${label} confirmed · ${records.length} Patterns on-chain.`
            : `${label} submitted · not indexed yet, refresh in a moment.`,
        );
        return records;
      } catch (cause) {
        setNotice(`${label} failed: ${errorMessage(cause)}`);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [data.network.id, data.records, data.refresh, wallet],
  );

  const handleMint = useCallback(
    async (title: string, patch: Patch): Promise<PatternRecord[] | null> => {
      const records = await transact("Mint", "MintPatch", buildMintArgs(title, patch), {
        expectNewRecord: true,
      });
      if (records && records.length > 0) {
        const id = newestId(records);
        if (id !== null) setSelectedId(id);
        navigate("gallery");
      }
      return records;
    },
    [navigate, transact],
  );

  const handleRemix = useCallback(
    async (
      idA: number,
      idB: number,
      title: string,
      salt: string,
    ): Promise<PatternRecord[] | null> => {
      const records = await transact("Remix", "RemixPatterns", [String(idA), String(idB), title, salt], {
        expectNewRecord: true,
      });
      if (records && records.length > 0) {
        const id = newestId(records);
        if (id !== null) setSelectedId(id);
      }
      return records;
    },
    [transact],
  );

  const handleTip = useCallback(
    async (id: number, ugnot: number): Promise<boolean> => {
      const records = await transact(`Tip #${id}`, "TipPattern", [String(id)], {
        sendUgnot: ugnot,
        expectNewRecord: false,
      });
      return records !== null;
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
        ? "Offline Preview · read-only sample collection."
        : `Switching to ${getNetwork(next).label}…`,
    );
  }, []);

  const chainStatus =
    data.status === "loading"
      ? `Reading ${data.network.label}…`
      : data.status === "error"
        ? `Chain read failed: ${data.error}`
        : `${formatInteger(data.stats.totalPatterns)} Patterns · ${formatInteger(
            data.stats.totalRemixes,
          )} remixes · ${formatGnot(data.stats.totalTipsUgnot)} tipped`;

  const statusText = notice || chainStatus;
  const statusClass =
    data.status === "error"
      ? "is-error"
      : data.status === "loading"
        ? "is-loading"
        : data.network.id === "preview"
          ? "is-preview"
          : "is-live";

  const gnowebUrl = data.network.gnowebUrl || getNetwork("onyx").gnowebUrl;
  const refreshedAt = data.updatedAt
    ? new Date(data.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "—";

  return (
    <div className="app">
      <Header
        view={view}
        theme={theme}
        networkId={networkId}
        wallet={wallet}
        busy={busy}
        onNavigate={navigate}
        onToggleTheme={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
        onNetworkChange={handleNetworkChange}
        onConnect={() => void handleConnect()}
        onDisconnect={handleDisconnect}
      />

      <main className="site-main">
        <div className={`status-bar ${statusClass}`} role="status" aria-live="polite">
          <span className="status-bar__dot" aria-hidden="true" />
          <span className="status-bar__text">{statusText}</span>
          <span className="status-bar__meta">
            {data.network.shortLabel} · {refreshedAt}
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
            records={data.records}
            stats={data.stats}
            status={data.status}
            network={data.network}
            player={player}
            onNavigate={navigate}
            onOpenPattern={(id) => {
              setSelectedId(id);
              navigate("gallery");
            }}
          />
        ) : null}

        {view === "gallery" ? (
          <GalleryView
            records={data.records}
            stats={data.stats}
            status={data.status}
            error={data.error}
            selected={selected}
            network={data.network}
            player={player}
            wallet={wallet}
            busy={busy}
            onSelect={(id) => setSelectedId(id)}
            onTip={handleTip}
            onRefresh={data.refresh}
            onNavigate={navigate}
            onUsePreview={() => handleNetworkChange("preview")}
          />
        ) : null}

        {view === "studio" ? (
          <StudioView
            player={player}
            wallet={wallet}
            busy={busy}
            network={data.network}
            onMint={handleMint}
            onNavigate={navigate}
            onNotice={setNotice}
            onConnect={() => void handleConnect()}
          />
        ) : null}

        {view === "remix" ? (
          <RemixView
            records={data.records}
            player={player}
            wallet={wallet}
            busy={busy}
            network={data.network}
            onRemix={handleRemix}
            onNavigate={navigate}
            onNotice={setNotice}
            onConnect={() => void handleConnect()}
          />
        ) : null}

        {view === "hall" ? (
          <HallView
            records={data.records}
            onSelect={(id) => setSelectedId(id)}
            onNavigate={navigate}
          />
        ) : null}
      </main>

      <footer className="site-footer">
        <div className="site-footer__brand">
          <span className="brand__mark" aria-hidden="true">
            ◆
          </span>
          <div>
            <strong>LOOPWAVE</strong>
            <small>A seed becomes a song</small>
          </div>
        </div>

        <nav className="site-footer__links" aria-label="Project links">
          <a href="https://github.com/mateojkk/KAMI" target="_blank" rel="noreferrer">
            Repository
          </a>
          <a href={gnowebRealmUrl(gnowebUrl)} target="_blank" rel="noreferrer">
            Realm
          </a>
          <a href={gnowebLeaderboardUrl(gnowebUrl)} target="_blank" rel="noreferrer">
            Leaderboard
          </a>
        </nav>

        <span className="site-footer__meta">Gno · SVG · WebAudio</span>
      </footer>
    </div>
  );
}
