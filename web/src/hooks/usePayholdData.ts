import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_REALM_PATH, fetchChainHeight, fetchCompetitions, getNetwork, type NetworkId } from "../lib/gno";
import { errorMessage } from "../lib/format";
import { EMPTY_STATS, type CompetitionRecord, type EntryRecord, type PayholdStats } from "../types/payhold";

export type DataStatus = "loading" | "ready" | "error";

export interface PayholdData {
  competitions: CompetitionRecord[];
  entries: EntryRecord[];
  stats: PayholdStats;
  status: DataStatus;
  error: string;
  updatedAt: number;
  height: number | null;
  network: ReturnType<typeof getNetwork>;
  refresh: (quiet?: boolean) => Promise<CompetitionRecord[]>;
}

export function usePayholdData(networkId: NetworkId): PayholdData {
  const network = getNetwork(networkId);
  const [competitions, setCompetitions] = useState<CompetitionRecord[]>([]);
  const [entries, setEntries] = useState<EntryRecord[]>([]);
  const [stats, setStats] = useState<PayholdStats>(EMPTY_STATS);
  const [status, setStatus] = useState<DataStatus>("loading");
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(0);
  const [height, setHeight] = useState<number | null>(null);
  const requestId = useRef(0);

  const refresh = useCallback(
    async (quiet = false): Promise<CompetitionRecord[]> => {
      const request = requestId.current + 1;
      requestId.current = request;
      if (!quiet) setStatus("loading");
      try {
        const [result, chainHeight] = await Promise.all([
          fetchCompetitions(network.rpcUrl, DEFAULT_REALM_PATH),
          fetchChainHeight(network.rpcUrl),
        ]);
        if (request !== requestId.current) return [];
        setCompetitions(result.competitions);
        setEntries(result.entries);
        setStats(result.stats);
        setStatus("ready");
        setError("");
        setUpdatedAt(Date.now());
        if (chainHeight !== null) setHeight(chainHeight);
        return result.competitions;
      } catch (cause) {
        if (request !== requestId.current) return [];
        setStatus("error");
        setError(errorMessage(cause));
        return [];
      }
    },
    [network.rpcUrl],
  );

  useEffect(() => {
    setCompetitions([]);
    setEntries([]);
    setStats(EMPTY_STATS);
    setStatus("loading");
    setError("");
    void refresh();
  }, [refresh]);

  // While the node is unreachable, keep trying instead of sitting on the error.
  useEffect(() => {
    if (status !== "error") return;
    const timer = window.setInterval(() => {
      void refresh(true);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [status, refresh]);

  // Keep deadline countdowns fresh without refetching competitions.
  useEffect(() => {
    const timer = window.setInterval(() => {
      void fetchChainHeight(network.rpcUrl).then((h) => {
        if (h !== null) setHeight(h);
      });
    }, 15000);
    return () => window.clearInterval(timer);
  }, [network.rpcUrl]);

  return { competitions, entries, stats, status, error, updatedAt, height, network, refresh };
}
