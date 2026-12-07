import { KamiRecord, Patch, StudioStats } from "../types/kami";

export const DEFAULT_REALM_PATH = "gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami";

export interface NetworkPreset {
  id: "local" | "onyx" | "preview";
  label: string;
  rpcUrl: string;
  gnowebUrl: string;
  chainId: string;
}

export const NETWORK_PRESETS: NetworkPreset[] = [
  {
    id: "local",
    label: "Local gnodev",
    rpcUrl: "http://127.0.0.1:26657",
    gnowebUrl: "http://127.0.0.1:8888",
    chainId: "dev",
  },
  {
    id: "onyx",
    label: "Onyx Testnet (onyx-1)",
    rpcUrl: "https://rpc.latest.testnets.gno.land:443",
    gnowebUrl: "https://onyx.testnets.gno.land",
    chainId: "onyx-1",
  },
  {
    id: "preview",
    label: "Offline Preview",
    rpcUrl: "",
    gnowebUrl: "",
    chainId: "preview",
  },
];

interface AdenaResponse<T = unknown> {
  code: number;
  status: string;
  type: string;
  message: string;
  data: T;
}

interface AdenaProvider {
  AddEstablish: (name: string) => Promise<AdenaResponse>;
  GetAccount: () => Promise<AdenaResponse<{ address: string; coins: string }>>;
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
  }) => Promise<AdenaResponse<{ hash: string }>>;
}

declare global {
  interface Window {
    adena?: AdenaProvider;
  }
}

function toBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (const b of bytes) {
    bin += String.fromCharCode(b);
  }
  return btoa(bin);
}

function fromBase64(b64: string): string {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Parses Gno vm/qeval string return lines such as:
 * `("{\"totalKamis\":3}" string)` -> `{"totalKamis":3}`
 */
function parseGnoStringResult(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^\(([\s\S]*)\s+string\)$/);
  const inner = match ? match[1].trim() : trimmed;
  if (inner.startsWith('"') && inner.endsWith('"')) {
    return JSON.parse(inner) as string;
  }
  return inner;
}

export async function queryEval(rpcUrl: string, expression: string): Promise<string> {
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: Date.now(),
      method: "abci_query",
      params: {
        path: "vm/qeval",
        data: toBase64(expression),
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`RPC HTTP ${res.status}`);
  }
  const payload = (await res.json()) as {
    error?: { message: string };
    result?: {
      response?: {
        // Current gno.land RPCs return query results in ResponseBase.Data.
        ResponseBase?: {
          Error?: string | null;
          Log?: string;
          Data?: string | null;
        };
        // Older Tendermint-style responses used Value directly.
        Error?: string;
        Log?: string;
        Value?: string | null;
      };
    };
  };
  if (payload.error) {
    throw new Error(payload.error.message);
  }
  const resp = payload.result?.response;
  if (!resp) {
    throw new Error("Empty ABCI response");
  }
  const err = resp.ResponseBase?.Error ?? resp.Error;
  if (err) {
    throw new Error(err || resp.ResponseBase?.Log || resp.Log || "ABCI error");
  }
  const encoded = resp.ResponseBase?.Data ?? resp.Value;
  if (!encoded) {
    throw new Error("No value returned from vm/qeval");
  }
  return parseGnoStringResult(fromBase64(encoded));
}

export async function fetchRealmGallery(
  rpcUrl: string,
  realmPath: string,
): Promise<{ records: KamiRecord[]; stats: StudioStats }> {
  const statsStr = await queryEval(rpcUrl, `${realmPath}.GetStatsJSON()`);
  const stats = JSON.parse(statsStr) as StudioStats;
  const pages = Math.ceil(stats.totalKamis / 50);
  const lists = await Promise.all(Array.from({ length: pages }, (_, i) =>
    queryEval(rpcUrl, `${realmPath}.ListKamisJSON(${i * 50},50)`),
  ));
  return {
    records: lists.flatMap((list) => JSON.parse(list) as KamiRecord[]),
    stats,
  };
}

export function hasAdena(): boolean {
  return typeof window !== "undefined" && typeof window.adena !== "undefined";
}

export async function connectAdena(): Promise<string> {
  if (!window.adena) {
    throw new Error("Adena Wallet extension not detected");
  }
  await window.adena.AddEstablish("Kami Studio");
  const acct = await window.adena.GetAccount();
  if (!acct.data?.address) {
    throw new Error(acct.message || "Failed to read Adena account");
  }
  return acct.data.address;
}

export async function callRealmTx(params: {
  caller: string;
  realmPath: string;
  func: string;
  args: string[];
  sendUgnot?: number;
  memo?: string;
}): Promise<string> {
  if (!window.adena) {
    throw new Error("Adena Wallet extension not detected");
  }
  const send = params.sendUgnot && params.sendUgnot > 0 ? `${params.sendUgnot}ugnot` : "";
  const res = await window.adena.DoContract({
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
    gasFee: 1000000,
    gasWanted: 10000000,
    memo: params.memo ?? "Kami Studio",
  });
  if (res.code !== 0 && res.status !== "success") {
    throw new Error(res.message || "Transaction rejected");
  }
  return res.data?.hash || "submitted";
}

export function buildMintArgs(title: string, patch: Patch): string[] {
  return [
    title,
    String(patch.symmetry),
    String(patch.palette),
    String(patch.scale),
    String(patch.wave),
    String(patch.bpm),
    String(patch.creaseDepth),
    String(patch.foldTwist),
    String(patch.leadMask),
    String(patch.bassMask),
    patch.seed,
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
  const argFlags = params.args.map((a) => `-args "${a}"`).join(" ");
  const sendFlag = params.sendUgnot && params.sendUgnot > 0 ? ` -send "${params.sendUgnot}ugnot"` : "";
  return `gnokey maketx call -pkgpath "${params.realmPath}" -func "${params.func}" ${argFlags}${sendFlag} -gas-fee 1000000ugnot -gas-wanted 10000000 -chainid "${params.chainId}" -remote "${params.remote}" <KEY_NAME>`;
}
