import type { Patch } from "../types/kami";
import { MASK_64, splitMix64 } from "./rng";

/**
 * Exact 1:1 TypeScript mirror of `kami.Fold(a, b, salt)` in fold.gno.
 *
 * The salt is the *entire* fold input; chain height is deliberately not mixed
 * in. That is what lets the Fold Lab preview equal the committed child.
 */
export function foldPatches(a: Patch, b: Patch, salt: bigint): Patch {
  const seedA = BigInt(a.seed || "0") & MASK_64;
  const seedB = BigInt(b.seed || "0") & MASK_64;
  const mix = splitMix64((seedA ^ ((seedB << 1n) & MASK_64) ^ (salt & MASK_64)) & MASK_64);

  let symmetry = a.symmetry;
  if ((mix & 1n) === 1n) {
    symmetry = b.symmetry;
  } else if (((mix >> 2n) & 7n) === 0n) {
    const syms = [4, 6, 8] as const;
    symmetry = syms[Number((mix >> 5n) % 3n)] ?? a.symmetry;
  }

  let palette = ((mix >> 8n) & 1n) === 1n ? b.palette : a.palette;
  if (((mix >> 9n) & 15n) === 0n) {
    palette = Number((mix >> 13n) % 6n);
  }

  const scale = ((mix >> 16n) & 1n) === 1n ? b.scale : a.scale;
  const wave = ((mix >> 17n) & 1n) === 1n ? b.wave : a.wave;

  // Gno int division truncates toward zero; BPM is always positive here.
  const avgBpm = Math.trunc((a.bpm + b.bpm) / 2);
  const drift = Number((mix >> 18n) % 9n) - 4;
  const bpm = clamp(avgBpm + drift, 64, 152);

  let creaseDepth = Math.trunc((a.creaseDepth + b.creaseDepth + 1) / 2);
  if (((mix >> 22n) & 3n) === 0n && creaseDepth < 5) {
    creaseDepth += 1;
  }
  creaseDepth = clamp(creaseDepth, 2, 5);

  const avgTwist = Math.trunc((a.foldTwist + b.foldTwist) / 2);
  const twistDrift = Number((mix >> 24n) % 15n) - 7;
  const foldTwist = clamp(avgTwist + twistDrift, -45, 45);

  let leadMask = 0;
  let bassMask = 0;
  const stepChoice = splitMix64((mix ^ 0x517cc1b727220a95n) & MASK_64);

  for (let step = 0; step < 16; step += 1) {
    const bit = 1 << step;
    if (((stepChoice >> BigInt(step)) & 1n) === 0n) {
      leadMask |= a.leadMask & bit;
    } else {
      leadMask |= b.leadMask & bit;
    }
    if (((stepChoice >> BigInt(step + 16)) & 1n) === 0n) {
      bassMask |= a.bassMask & bit;
    } else {
      bassMask |= b.bassMask & bit;
    }
  }

  // One deliberate lead mutation keeps folded patterns from feeling cloned.
  const mutationBit = 1 << Number((mix >> 32n) % 16n);
  leadMask = (leadMask ^ mutationBit) & 0xffff;
  if (leadMask === 0 && bassMask === 0) {
    leadMask = 0x1111;
  }

  const childSeed = splitMix64((seedA ^ seedB ^ mix) & MASK_64);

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
    seed: childSeed.toString(),
  };
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}
