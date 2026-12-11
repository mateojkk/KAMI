import type { JobRecord, PayholdStats } from "../types/payhold";

export const DEFAULT_REALM_PATH = "gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1";

export type NetworkId = "local" | "onyx" | "preview";

export interface NetworkPreset {
  id: NetworkId;
  label: string;
  shortLabel: string;
  rpcUrl: string;
  gnowebUrl: string;
  chainId: string;
  hint: string;
}

export const NETWORK_PRESETS: NetworkPreset[] = [
  {
    id: "onyx",
    label: "Onyx Testnet · onyx-1",
    shortLabel: "Onyx",
    rpcUrl: "https://rpc.onyx.testnets.gno.land:443",
    gnowebUrl: "https://onyx.testnets.gno.land",
    chainId: "onyx-1",
    hint: "Live Gno.land testnet",
  },
  {
    id: "local",
    label: "Local gnodev",
    shortLabel: "Local",
    rpcUrl: "http://127.0.0.1:26657",
    gnowebUrl: "http://127.0.0.1:8888",
    chainId: "dev",
    hint: "Local node on port 26657",
  },
  {
    id: "preview",
    label: "Offline Preview",
    shortLabel: "Preview",
    rpcUrl: "",
    gnowebUrl: "",
    chainId: "preview",
    hint: "Three bundled sample bounties",
  },
];

export function getNetwork(id: NetworkId): NetworkPreset {
  return NETWORK_PRESETS.find((network) => network.id === id) ?? NETWORK_PRESETS[0]!;
}

interface AdenaResponse<T = unknown> {
  code: number;
  status?: string;
  type?: string;
  message?: string;
  data?: T;
}

/** Adena's provider can leave a promise pending forever if its popup never opens. */
function withTimeout<T>(work: Promise<T>, ms: number, action: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`Adena did not answer the ${action} request. Unlock the extension, allow its popup, then try again.`));
    }, ms);
    work.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (cause: unknown) => {
        window.clearTimeout(timer);
        reject(cause);
      },
    );
  });
}

interface AdenaProvider {
  AddEstablish: (name: string) => Promise<AdenaResponse>;
  GetAccount: () => Promise<AdenaResponse<{ address: string; coins?: string }>>;
  DoContract: (params: {
    messages: Array<{
      type: string;
      value: {
        caller: string;
        send: string;
        pkg_path: string;
        func: string;
        args: string[];
      };
    }>;
    gasFee?: number;
    gasWanted?: number;
    memo?: string;
  }) => Promise<AdenaResponse<{ hash?: string }>>;
}

declare global {
  interface Window {
    adena?: AdenaProvider;
  }
}

function toBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function fromBase64(value: string): string {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new TextDecoder().decode(bytes);
}

function parseGnoStringResult(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^\(([\s\S]*)\s+string\)$/);
  const inner = match ? (match[1] ?? "").trim() : trimmed;
  if (inner.startsWith('"') && inner.endsWith('"')) {
    try {
      return JSON.parse(inner) as string;
    } catch {
      return inner.slice(1, -1);
    }
  }
  return inner;
}

/**
 * Query a realm expression through `vm/qeval`.
 *
 * Current Onyx nodes put the result in `ResponseBase.Data`; older nodes used
 * `Value`. Both are kept so the studio works on local gnodev as well.
 */
/** POST to the node with a deadline and one retry; the RPC can stall. */
async function rpcPost(rpcUrl: string, body: unknown, attempts = 2, timeoutMs = 5_000): Promise<Response> {
  let lastError: unknown = new Error("RPC unreachable");
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 700));
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`RPC HTTP ${response.status}`);
      return response;
    } catch (cause) {
      lastError = cause;
    } finally {
      window.clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("RPC unreachable");
}

export async function queryEval(rpcUrl: string, expression: string): Promise<string> {
  const response = await rpcPost(rpcUrl, {
    jsonrpc: "2.0",
    id: Date.now(),
    method: "abci_query",
    params: {
      path: "vm/qeval",
      data: toBase64(expression),
    },
  });

  const payload = (await response.json()) as {
    error?: { message?: string };
    result?: {
      response?: {
        ResponseBase?: {
          Error?: string | null;
          Log?: string;
          Data?: string | null;
        };
        Error?: string;
        Log?: string;
        Value?: string | null;
      };
    };
  };

  if (payload.error) {
    throw new Error(payload.error.message || "JSON-RPC error");
  }

  const result = payload.result?.response;
  if (!result) {
    throw new Error("Empty ABCI response");
  }

  const error = result.ResponseBase?.Error ?? result.Error;
  if (error) {
    throw new Error(error || result.ResponseBase?.Log || result.Log || "ABCI error");
  }

  const encoded = result.ResponseBase?.Data ?? result.Value;
  if (!encoded) {
    throw new Error("No value returned from vm/qeval");
  }

  return parseGnoStringResult(fromBase64(encoded));
}

/** Fetches every page of `ListJobsJSON`, newest first. */
export async function fetchRealmJobs(
  rpcUrl: string,
  realmPath: string,
): Promise<{ jobs: JobRecord[]; stats: PayholdStats }> {
  const stats = JSON.parse(await queryEval(rpcUrl, `${realmPath}.GetStatsJSON()`)) as PayholdStats;
  const pages = Math.ceil(stats.totalJobs / 50);
  if (pages <= 0) {
    return { jobs: [], stats };
  }
  const pageResults = await Promise.all(
    Array.from({ length: pages }, (_, page) =>
      queryEval(rpcUrl, `${realmPath}.ListJobsJSON(${page * 50},50)`),
    ),
  );
  const jobs = pageResults
    .flatMap((page) => JSON.parse(page) as JobRecord[])
    .sort((left, right) => right.id - left.id);
  return { jobs, stats };
}

export async function fetchJobRecord(
  rpcUrl: string,
  realmPath: string,
  id: number,
): Promise<JobRecord> {
  const raw = await queryEval(rpcUrl, `${realmPath}.GetJobJSON(${id})`);
  return JSON.parse(raw) as JobRecord;
}

/** Latest chain height for deadline countdowns (ABCI status). */
export async function fetchChainHeight(rpcUrl: string): Promise<number | null> {
  try {
    const response = await rpcPost(
      rpcUrl,
      { jsonrpc: "2.0", id: 1, method: "status", params: [] },
      2,
      5_000,
    );
    const payload = (await response.json()) as {
      result?: { sync_info?: { latest_block_height?: string } };
    };
    const height = Number(payload.result?.sync_info?.latest_block_height ?? "0");
    return Number.isFinite(height) && height > 0 ? height : null;
  } catch {
    return null;
  }
}

export function hasAdena(): boolean {
  return typeof window !== "undefined" && typeof window.adena !== "undefined";
}

export async function connectAdena(): Promise<string> {
  const adena = window.adena;
  if (!adena) {
    throw new Error("Adena Wallet not detected. Install the extension, or reload the page if it is already installed.");
  }

  const establishment = await withTimeout(adena.AddEstablish("Payhold"), 120_000, "connection");
  if (establishment.code !== 0 && !/already|exist/i.test(establishment.message ?? "")) {
    throw new Error(establishment.message || "Adena rejected the connection request.");
  }

  const account = await withTimeout(adena.GetAccount(), 20_000, "account");
  const address = account.data?.address;
  if (!address) {
    throw new Error(account.message || "Adena did not return an account.");
  }
  return address;
}

/** Try to restore a previously approved Adena session without prompting. */
export async function restoreAdena(): Promise<string> {
  if (!hasAdena() || !readStoredWallet()) return "";
  try {
    const account = await withTimeout(window.adena!.GetAccount(), 10_000, "session");
    return account?.data?.address ?? "";
  } catch {
    return "";
  }
}

const WALLET_STORAGE_KEY = "payhold.wallet.address";

export function readStoredWallet(): string {
  try {
    return window.localStorage.getItem(WALLET_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function storeWallet(address: string): void {
  try {
    window.localStorage.setItem(WALLET_STORAGE_KEY, address);
  } catch {
    // Storage can be unavailable in private mode; the session still works.
  }
}

export function clearStoredWallet(): void {
  try {
    window.localStorage.removeItem(WALLET_STORAGE_KEY);
  } catch {
    // Ignore.
  }
}

export async function callRealmTx(params: {
  caller: string;
  realmPath: string;
  func: string;
  args: string[];
  sendUgnot?: number;
  memo?: string;
}): Promise<string> {
  const adena = window.adena;
  if (!adena) {
    throw new Error("Adena Wallet not detected.");
  }

  const send = params.sendUgnot && params.sendUgnot > 0 ? `${params.sendUgnot}ugnot` : "";
  const result = await withTimeout(
    adena.DoContract({
      messages: [
        {
          type: "/vm.m_call",
          value: {
            caller: params.caller,
            send,
            pkg_path: params.realmPath,
            func: params.func,
            args: params.args,
          },
        },
      ],
      gasFee: 1_000_000,
      gasWanted: 10_000_000,
      memo: params.memo ?? "Payhold",
    }),
    180_000,
    "transaction",
  );

  if (result.code !== 0) {
    throw new Error(result.message || "Adena rejected the transaction.");
  }
  return result.data?.hash ?? "submitted";
}

export function buildCreateJobArgs(params: {
  title: string;
  description: string;
  worker: string;
  submitBlocks: number;
  reviewBlocks: number;
}): string[] {
  return [
    params.title,
    params.description,
    params.worker,
    String(params.submitBlocks),
    String(params.reviewBlocks),
  ];
}

export function buildGnokeyCallCmd(params: {
  realmPath: string;
  func: string;
  args: string[];
  chainId: string;
  remote: string;
  sendUgnot?: number;
}): string {
  const argFlags = params.args.map((arg) => `-args ${JSON.stringify(arg)}`).join(" ");
  const sendFlag =
    params.sendUgnot && params.sendUgnot > 0 ? ` -send "${params.sendUgnot}ugnot"` : "";
  return `gnokey maketx call -pkgpath "${params.realmPath}" -func "${params.func}" ${argFlags}${sendFlag} -gas-fee 1000000ugnot -gas-wanted 10000000 -chainid "${params.chainId}" -remote "${params.remote}" <KEY_NAME>`;
}

function realmRoute(): string {
  return DEFAULT_REALM_PATH.replace(/^gno\.land\/r\//, "");
}

export function gnowebRealmUrl(gnowebUrl: string): string {
  return `${gnowebUrl.replace(/\/$/, "")}/r/${realmRoute()}`;
}

export function gnowebJobUrl(gnowebUrl: string, id: number): string {
  return `${gnowebRealmUrl(gnowebUrl)}:j/${id}`;
}

export function gnowebWorkersUrl(gnowebUrl: string): string {
  return `${gnowebRealmUrl(gnowebUrl)}:workers`;
}
