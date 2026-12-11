export function classNames(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function shortenAddress(address: string, head = 8, tail = 5): string {
  if (address.length <= head + tail + 1) return address;
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}

export function shortenHash(hash: string): string {
  if (!hash) return "";
  if (hash.length <= 16) return hash;
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

export function formatInteger(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

/** ugnot -> GNOT, trimming trailing zeros but keeping up to six decimals. */
export function formatGnot(ugnot: number): string {
  if (!Number.isFinite(ugnot) || ugnot === 0) return "0 GNOT";
  const value = ugnot / 1_000_000;
  const maximumFractionDigits = Math.abs(value) >= 1000 ? 2 : 6;
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  }).format(value);
  return `${formatted} GNOT`;
}

/** Parse a positive GNOT decimal string into integer ugnot. */
export function gnotToUgnot(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+(\.\d{0,6})?$/.test(trimmed)) return null;
  const [whole, fraction = ""] = trimmed.split(".");
  const padded = (fraction + "000000").slice(0, 6);
  try {
    const ugnot = BigInt(whole ?? "0") * 1_000_000n + BigInt(padded);
    if (ugnot <= 0n || ugnot > BigInt(Number.MAX_SAFE_INTEGER)) return null;
    return Number(ugnot);
  } catch {
    return null;
  }
}

export function bytesLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

/** Mirrors `sanitizeTitle` in the realm: trimmed, 1..48 bytes, no markup chars. */
export function validateTitle(raw: string): string | null {
  const title = raw.trim();
  if (title.length === 0) return "Title cannot be empty.";
  if (bytesLength(title) > 48) return "Title must be 48 characters or fewer.";
  if (/[<>"\\|[\]]/.test(title)) {
    return 'Title cannot contain < > " \\ | [ or ].';
  }
  if (/[\u0000-\u001f]/.test(title)) {
    return "Title cannot contain invisible characters.";
  }
  return null;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    if (/failed to fetch|networkerror|load failed|fetch failed/i.test(error.message)) {
      return "The chain is not answering. Retrying.";
    }
    if (error.name === "AbortError") return "The chain timed out. Retrying.";
    return error.message;
  }
  if (typeof error === "string") return error;
  return "Unknown error";
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function pattern(mask: number): string {
  let out = "";
  for (let step = 0; step < 16; step += 1) {
    out += (mask & (1 << step)) !== 0 ? "#" : ".";
  }
  return out;
}

/** Job description/proof text: 1..240 bytes, no markup (mirrors the realm). */
export function validateJobText(raw: string, label: string, maxBytes = 240): string | null {
  const text = raw.trim();
  if (text.length === 0) return `${label} cannot be empty.`;
  if (bytesLength(text) > maxBytes) return `${label} must be ${maxBytes} characters or fewer.`;
  if (/[<>"\\|[\]]/.test(text)) {
    return `${label} cannot contain < > " \\ | [ or ].`;
  }
  if (/[\u0000-\u001f]/.test(text)) {
    return `${label} cannot contain invisible characters.`;
  }
  return null;
}

/** Human countdown from a block deadline. */
export function blocksRemaining(deadline: number, height: number | null): string {
  if (deadline <= 0) return "no deadline";
  if (height === null) return "";
  const diff = deadline - height;
  if (diff < 0) return `${formatInteger(-diff)} blocks overdue`;
  if (diff === 0) return "due now";
  return `${formatInteger(diff)} blocks left`;
}

/** Estimated seconds per block on Onyx (measured 3.4-5.3s). Human display only. */
export const SECONDS_PER_BLOCK = 4;

/** Blocks needed for an approximate duration in seconds. */
export function blocksForDuration(seconds: number): number {
  return Math.max(1, Math.round(seconds / SECONDS_PER_BLOCK));
}

/** Familiar duration: "~11 hours", "~2 days". */
export function formatDurationSeconds(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(totalSeconds));
  if (sec < 90) return "1 min";
  const minutes = Math.round(sec / 60);
  if (minutes < 60) return `~${minutes} min`;
  const hours = Math.round(sec / 3600);
  if (hours < 24) return hours === 1 ? "~1 hour" : `~${hours} hours`;
  const days = Math.round(sec / 86400);
  return days === 1 ? "~1 day" : `~${days} days`;
}

/** Remaining-time wording for a block deadline, for human screens. */
export function timeRemaining(deadline: number, height: number | null): string {
  if (deadline <= 0) return "no deadline";
  if (height === null) return "";
  const diff = deadline - height;
  if (diff < 0) return `${formatDurationSeconds(-diff * SECONDS_PER_BLOCK)} overdue`;
  if (diff === 0) return "due now";
  return `${formatDurationSeconds(diff * SECONDS_PER_BLOCK)} left`;
}

export function isOpenJobState(state: string): boolean {
  return state === "OPEN" || state === "FUNDED" || state === "SUBMITTED" || state === "DISPUTED";
}
