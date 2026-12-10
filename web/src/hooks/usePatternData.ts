import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_REALM_PATH, fetchRealmGallery, getNetwork, type NetworkId } from "../lib/gno";
import { errorMessage } from "../lib/format";
import {
  EMPTY_STATS,
  GENESIS_PREVIEW_RECORDS,
  GENESIS_PREVIEW_STATS,
  type PatternRecord,
  type StudioStats,
} from "../types/pattern";

export type DataStatus = "loading" | "ready" | "error";

export interface PatternData {
  records: PatternRecord[];
  stats: StudioStats;
  status: DataStatus;
  error: string;
  updatedAt: number;
  network: ReturnType<typeof getNetwork>;
  refresh: () => Promise<PatternRecord[]>;
}

export function usePatternData(networkId: NetworkId): PatternData {
  const network = getNetwork(networkId);
  const [records, setRecords] = useState<PatternRecord[]>([]);
  const [stats, setStats] = useState<StudioStats>(EMPTY_STATS);
  const [status, setStatus] = useState<DataStatus>("loading");
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(0);
  const requestId = useRef(0);

  const refresh = useCallback(async (): Promise<PatternRecord[]> => {
    const request = requestId.current + 1;
    requestId.current = request;

    if (network.id === "preview") {
      setRecords(GENESIS_PREVIEW_RECORDS);
      setStats(GENESIS_PREVIEW_STATS);
      setStatus("ready");
      setError("");
      setUpdatedAt(Date.now());
      return GENESIS_PREVIEW_RECORDS;
    }

    setStatus("loading");
    try {
      const result = await fetchRealmGallery(network.rpcUrl, DEFAULT_REALM_PATH);
      if (request !== requestId.current) return [];
      setRecords(result.records);
      setStats(result.stats);
      setStatus("ready");
      setError("");
      setUpdatedAt(Date.now());
      return result.records;
    } catch (cause) {
      if (request !== requestId.current) return [];
      setStatus("error");
      setError(errorMessage(cause));
      return [];
    }
  }, [network.id, network.rpcUrl]);

  useEffect(() => {
    setRecords([]);
    setStats(EMPTY_STATS);
    setStatus("loading");
    setError("");
    void refresh();
  }, [refresh]);

  return { records, stats, status, error, updatedAt, network, refresh };
}
