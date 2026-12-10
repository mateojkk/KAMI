/** 64-bit arithmetic helpers shared by the genome, remix, and SVG engines. */

export const UINT64_MAX = (1n << 64n) - 1n;

/** Alias used by the ported Gno code. */
export const MASK_64 = UINT64_MAX;

/** SplitMix64, exactly as implemented in genome.gno. */
export function splitMix64(input: bigint): bigint {
  let z = (input + 0x9e3779b97f4a7c15n) & MASK_64;
  z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK_64;
  z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK_64;
  return (z ^ (z >> 31n)) & MASK_64;
}

export function asUint64(value: bigint): bigint {
  return value & MASK_64;
}

/** Parse a decimal uint64 string. Returns null for negatives, fractions, or overflow. */
export function parseSeed(raw: string): bigint | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  try {
    const value = BigInt(trimmed);
    return value <= UINT64_MAX ? value : null;
  } catch {
    return null;
  }
}

export function randomUint64(): bigint {
  const words = new Uint32Array(2);
  crypto.getRandomValues(words);
  const high = BigInt(words[0] ?? 0);
  const low = BigInt(words[1] ?? 0);
  return (high << 32n) | low;
}

export function randomSeedString(): string {
  return randomUint64().toString();
}
