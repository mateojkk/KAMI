import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_REALM_PATH, fetchChainHeight, fetchRealmJobs, getNetwork, type NetworkId } from "../lib/gno";
import { errorMessage } from "../lib/format";
import { EMPTY_STATS, PREVIEW_JOBS, PREVIEW_STATS, type JobRecord, type PayholdStats } from "../types/payhold";

export type DataStatus = "loading" | "ready" | "error";

export interface PayholdData {
  jobs: JobRecord[];
  stats: PayholdStats;
  status: DataStatus;
  error: string;
  updatedAt: number;
  height: number | null;
  network: ReturnType<typeof getNetwork>;
  refresh: () => Promise<JobRecord[]>;
}

export function usePayholdData(networkId: NetworkId): PayholdData {
  const network = getNetwork(networkId);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [stats, setStats] = useState<PayholdStats>(EMPTY_STATS);
  const [status, setStatus] = useState<DataStatus>("loading");
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(0);
  const [height, setHeight] = useState<number | null>(null);
  const requestId = useRef(0);

  const refresh = useCallback(async (quiet = false): Promise<JobRecord[]> => {
    const request = requestId.current + 1;
    requestId.current = request;

    if (network.id === "preview") {
      setJobs(PREVIEW_JOBS);
      setStats(PREVIEW_STATS);
      setStatus("ready");
      setError("");
      setUpdatedAt(Date.now());
      setHeight(null);
      return PREVIEW_JOBS;
    }

    if (!quiet) setStatus("loading");
    try {
      const [result, chainHeight] = await Promise.all([
        fetchRealmJobs(network.rpcUrl, DEFAULT_REALM_PATH),
        fetchChainHeight(network.rpcUrl),
      ]);
      if (request !== requestId.current) return [];
      setJobs(result.jobs);
      setStats(result.stats);
      setStatus("ready");
      setError("");
      setUpdatedAt(Date.now());
      if (chainHeight !== null) setHeight(chainHeight);
      return result.jobs;
    } catch (cause) {
      if (request !== requestId.current) return [];
      setStatus("error");
      setError(errorMessage(cause));
      return [];
    }
  }, [network.id, network.rpcUrl]);

  useEffect(() => {
    setJobs([]);
    setStats(EMPTY_STATS);
    setStatus("loading");
    setError("");
    void refresh();
  }, [refresh]);

  // While the node is unreachable, keep trying instead of sitting on the error.
  useEffect(() => {
    if (status !== "error" || network.id === "preview") return;
    const timer = window.setInterval(() => {
      void refresh(true);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [status, network.id, refresh]);

  // Keep deadline countdowns fresh without refetching jobs.
  useEffect(() => {
    if (network.id === "preview") return;
    const timer = window.setInterval(() => {
      void fetchChainHeight(network.rpcUrl).then((h) => {
        if (h !== null) setHeight(h);
      });
    }, 15000);
    return () => window.clearInterval(timer);
  }, [network.id, network.rpcUrl]);

  return { jobs, stats, status, error, updatedAt, height, network, refresh };
}
