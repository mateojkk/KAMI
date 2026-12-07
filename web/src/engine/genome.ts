import type { Patch, Symmetry } from "../types/kami";
import { MASK_64, splitMix64 } from "./rng";

export const MIN_BPM = 64;
export const MAX_BPM = 152;
export const MIN_CREASE_DEPTH = 2;
export const MAX_CREASE_DEPTH = 5;
export const MIN_TWIST = -45;
export const MAX_TWIST = 45;
export const MAX_TITLE_BYTES = 48;

/**
 * Deterministic TypeScript mirror of `kami.FromSeed` (genome.gno).
 * The seed is masked to uint64 before the first splitMix64 call.
 */
export function patchFromSeed(seedInput: bigint): Patch {
  const seed = seedInput & MASK_64;
  let s = splitMix64(seed);

  const syms: Symmetry[] = [4, 6, 8];
  const symmetry = syms[Number(s % 3n)] ?? 4;

  s = splitMix64(s);
  const palette = Number(s % 6n);

  s = splitMix64(s);
  const scale = Number(s % 6n);

  s = splitMix64(s);
  const wave = Number(s % 4n);

  s = splitMix64(s);
  const bpm = MIN_BPM + Number(s % BigInt(MAX_BPM - MIN_BPM + 1));

  s = splitMix64(s);
  const creaseDepth =
    MIN_CREASE_DEPTH + Number(s % BigInt(MAX_CREASE_DEPTH - MIN_CREASE_DEPTH + 1));

  s = splitMix64(s);
  const foldTwist = Number(s % 91n) - 45;

  s = splitMix64(s);
  const leadMask = (Number(s & 0xffffn) | 0x0101) & 0xffff;

  s = splitMix64(s);
  const bassMask = (Number(s & 0xffffn) | 0x0001) & 0xffff;

  return {
    symmetry,
    palette,
    scale,
    wave,
    bpm,
    creaseDepth,
    foldTwist,
    leadMask,
    bassMask,
    seed: seed.toString(),
  };
}

/** `Patch.Encode` from genome.gno: 10 colon-separated fields. */
export function encodePatch(patch: Patch): string {
  return [
    patch.symmetry,
    patch.palette,
    patch.scale,
    patch.wave,
    patch.bpm,
    patch.creaseDepth,
    patch.foldTwist,
    patch.leadMask.toString(16),
    patch.bassMask.toString(16),
    BigInt(patch.seed || "0").toString(16),
  ].join(":");
}

/** `Patch.Decode` from genome.gno, with the same validation pass. */
export function decodePatch(raw: string): Patch {
  const parts = raw.trim().split(":");
  if (parts.length !== 10) {
    throw new Error("kami: expected 10 encoded patch fields");
  }

  const [symRaw, palRaw, scaleRaw, waveRaw, bpmRaw, depthRaw, twistRaw, leadRaw, bassRaw, seedRaw] =
    parts;

  const sym = Number.parseInt(symRaw ?? "", 10);
  const pal = Number.parseInt(palRaw ?? "", 10);
  const scale = Number.parseInt(scaleRaw ?? "", 10);
  const wave = Number.parseInt(waveRaw ?? "", 10);
  const bpm = Number.parseInt(bpmRaw ?? "", 10);
  const depth = Number.parseInt(depthRaw ?? "", 10);
  const twist = Number.parseInt(twistRaw ?? "", 10);
  const lead = Number.parseInt(leadRaw ?? "", 16);
  const bass = Number.parseInt(bassRaw ?? "", 16);
  const seed = BigInt(`0x${seedRaw ?? ""}`);

  if (
    [sym, pal, scale, wave, bpm, depth, twist, lead, bass].some((n) => !Number.isFinite(n))
  ) {
    throw new Error("kami: malformed encoded patch");
  }

  const patch: Patch = {
    symmetry: sym as Symmetry,
    palette: pal,
    scale,
    wave,
    bpm,
    creaseDepth: depth,
    foldTwist: twist,
    leadMask: lead & 0xffff,
    bassMask: bass & 0xffff,
    seed: (seed & MASK_64).toString(),
  };

  const error = validatePatch(patch);
  if (error) {
    throw new Error(error);
  }
  return patch;
}

/** Returns a human-readable validation error, or null when the patch is valid. */
export function validatePatch(patch: Patch): string | null {
  if (patch.symmetry !== 4 && patch.symmetry !== 6 && patch.symmetry !== 8) {
    return "Symmetry must be 4, 6, or 8.";
  }
  if (!Number.isInteger(patch.palette) || patch.palette < 0 || patch.palette > 5) {
    return "Palette must be between 0 and 5.";
  }
  if (!Number.isInteger(patch.scale) || patch.scale < 0 || patch.scale > 5) {
    return "Scale must be between 0 and 5.";
  }
  if (!Number.isInteger(patch.wave) || patch.wave < 0 || patch.wave > 3) {
    return "Voice must be between 0 and 3.";
  }
  if (!Number.isInteger(patch.bpm) || patch.bpm < MIN_BPM || patch.bpm > MAX_BPM) {
    return `Tempo must be between ${MIN_BPM} and ${MAX_BPM} BPM.`;
  }
  if (
    !Number.isInteger(patch.creaseDepth) ||
    patch.creaseDepth < MIN_CREASE_DEPTH ||
    patch.creaseDepth > MAX_CREASE_DEPTH
  ) {
    return `Crease depth must be between ${MIN_CREASE_DEPTH} and ${MAX_CREASE_DEPTH}.`;
  }
  if (
    !Number.isInteger(patch.foldTwist) ||
    patch.foldTwist < MIN_TWIST ||
    patch.foldTwist > MAX_TWIST
  ) {
    return `Fold twist must be between ${MIN_TWIST} and ${MAX_TWIST} degrees.`;
  }
  if (
    !Number.isInteger(patch.leadMask) ||
    !Number.isInteger(patch.bassMask) ||
    patch.leadMask < 0 ||
    patch.leadMask > 0xffff ||
    patch.bassMask < 0 ||
    patch.bassMask > 0xffff
  ) {
    return "Sequencer masks must be 16-bit integers.";
  }
  if (patch.leadMask === 0 && patch.bassMask === 0) {
    return "Activate at least one sequencer step.";
  }
  if (!/^\d+$/.test(patch.seed)) {
    return "Seed must be a decimal uint64 string.";
  }
  try {
    if (BigInt(patch.seed) > MASK_64) {
      return "Seed exceeds the uint64 range.";
    }
  } catch {
    return "Seed must be a decimal uint64 string.";
  }
  return null;
}
