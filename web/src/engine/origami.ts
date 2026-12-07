import { PALETTES, Patch } from "../types/kami";

const MASK_64 = (1n << 64n) - 1n;

export function splitMix64(x: bigint): bigint {
  let z = (x + 0x9e3779b97f4a7c15n) & MASK_64;
  z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK_64;
  z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK_64;
  return (z ^ (z >> 31n)) & MASK_64;
}

export function patchFromSeed(seedInput: bigint): Patch {
  const seed = seedInput & MASK_64;
  let s = splitMix64(seed);
  const syms: Array<4 | 6 | 8> = [4, 6, 8];
  const symmetry = syms[Number(s % 3n)];
  s = splitMix64(s);
  const palette = Number(s % 6n);
  s = splitMix64(s);
  const scale = Number(s % 6n);
  s = splitMix64(s);
  const wave = Number(s % 4n);
  s = splitMix64(s);
  const bpm = 64 + Number(s % 89n);
  s = splitMix64(s);
  const creaseDepth = 2 + Number(s % 4n);
  s = splitMix64(s);
  const foldTwist = Number(s % 91n) - 45;
  s = splitMix64(s);
  const leadMask = Number(s & 0xffffn) | 0x0101;
  s = splitMix64(s);
  const bassMask = Number(s & 0xffffn) | 0x0001;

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

/**
 * Exact 1:1 TypeScript mirror of `kami.Fold(a, b, salt)` in Gno so live Fold Lab
 * previews match the resulting on-chain Kami patch identically.
 */
export function foldPatches(a: Patch, b: Patch, salt: bigint): Patch {
  const seedA = BigInt(a.seed || "1");
  const seedB = BigInt(b.seed || "2");
  const mix = splitMix64((seedA ^ ((seedB << 1n) & MASK_64) ^ salt) & MASK_64);

  let symmetry = a.symmetry;
  if ((mix & 1n) === 1n) {
    symmetry = b.symmetry;
  } else if (((mix >> 2n) & 7n) === 0n) {
    const syms: Array<4 | 6 | 8> = [4, 6, 8];
    symmetry = syms[Number((mix >> 5n) % 3n)];
  }

  let palette = (mix >> 8n) & 1n ? b.palette : a.palette;
  if (((mix >> 9n) & 15n) === 0n) {
    palette = Number((mix >> 13n) % 6n);
  }

  const scale = (mix >> 16n) & 1n ? b.scale : a.scale;
  const wave = (mix >> 17n) & 1n ? b.wave : a.wave;

  const avgBpm = Math.floor((a.bpm + b.bpm) / 2);
  const drift = Number((mix >> 18n) % 9n) - 4;
  const bpm = Math.max(64, Math.min(152, avgBpm + drift));

  let creaseDepth = Math.floor((a.creaseDepth + b.creaseDepth + 1) / 2);
  if (((mix >> 22n) & 3n) === 0n && creaseDepth < 5) {
    creaseDepth += 1;
  }
  creaseDepth = Math.max(2, Math.min(5, creaseDepth));

  const avgTwist = Math.trunc((a.foldTwist + b.foldTwist) / 2);
  const twistDrift = Number((mix >> 24n) % 15n) - 7;
  const foldTwist = Math.max(-45, Math.min(45, avgTwist + twistDrift));

  let leadMask = 0;
  let bassMask = 0;
  const stepChoice = splitMix64((mix ^ 0x517cc1b727220a95n) & MASK_64);
  for (let i = 0; i < 16; i++) {
    const bit = 1 << i;
    if (((stepChoice >> BigInt(i)) & 1n) === 0n) {
      leadMask |= a.leadMask & bit;
    } else {
      leadMask |= b.leadMask & bit;
    }
    if (((stepChoice >> BigInt(i + 16)) & 1n) === 0n) {
      bassMask |= a.bassMask & bit;
    } else {
      bassMask |= b.bassMask & bit;
    }
  }
  const mutBit = 1 << Number((mix >> 32n) % 16n);
  leadMask ^= mutBit;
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

const SIN_90 = [
  0, 17, 35, 52, 70, 87, 105, 122, 139, 156,
  174, 191, 208, 225, 242, 259, 276, 292, 309, 326,
  342, 358, 375, 391, 407, 423, 438, 454, 469, 485,
  500, 515, 530, 545, 559, 574, 588, 602, 616, 629,
  643, 656, 669, 682, 695, 707, 719, 731, 743, 755,
  766, 777, 788, 799, 809, 819, 829, 839, 848, 857,
  866, 875, 883, 891, 899, 906, 914, 921, 927, 934,
  940, 946, 951, 956, 961, 966, 970, 974, 978, 982,
  985, 988, 990, 993, 995, 996, 998, 999, 999, 1000,
  1000,
];

function sinMilli(deg: number): number {
  const d = ((deg % 360) + 360) % 360;
  if (d <= 90) return SIN_90[d];
  if (d <= 180) return SIN_90[180 - d];
  if (d <= 270) return -SIN_90[d - 180];
  return -SIN_90[360 - d];
}

function cosMilli(deg: number): number {
  return sinMilli(deg + 90);
}

function polarPoint(cx: number, cy: number, radius: number, deg: number): [number, number] {
  return [
    cx + Math.trunc((radius * cosMilli(deg)) / 1000),
    cy + Math.trunc((radius * sinMilli(deg)) / 1000),
  ];
}

export interface OrigamiFacet {
  layer: number;
  leftPoints: string;
  rightPoints: string;
  leftColor: string;
  rightColor: string;
}

export interface OrigamiStepDot {
  step: number;
  x: number;
  y: number;
  r: number;
  fill: string;
  leadActive: boolean;
  bassActive: boolean;
}

export interface OrigamiGeometry {
  palette: (typeof PALETTES)[number];
  facets: OrigamiFacet[];
  dots: OrigamiStepDot[];
}

export function buildOrigamiGeometry(patch: Patch, generation = 1): OrigamiGeometry {
  const pal = PALETTES[patch.palette % PALETTES.length];
  const cx = 200;
  const cy = 200;

  const dots: OrigamiStepDot[] = [];
  for (let step = 0; step < 16; step++) {
    const deg = step * 22 + Math.floor(step / 2) - 90;
    const [x, y] = polarPoint(cx, cy, 166, deg);
    const leadActive = (patch.leadMask & (1 << step)) !== 0;
    const bassActive = (patch.bassMask & (1 << step)) !== 0;
    let r = 2;
    let fill = pal.frame;
    if (leadActive) {
      r = 4;
      fill = pal.accent;
    } else if (bassActive) {
      r = 3;
      fill = pal.light;
    }
    dots.push({ step, x, y, r, fill, leadActive, bassActive });
  }

  const facets: OrigamiFacet[] = [];
  const sym = patch.symmetry || 4;
  const stepDeg = Math.floor(360 / sym);
  const layers = patch.creaseDepth;
  let rng = splitMix64(BigInt(patch.seed || "1") ^ (BigInt(generation) * 0x9e3779b9n));

  for (let layer = 0; layer < layers; layer++) {
    rng = splitMix64(rng);
    const outerR = 142 - layer * 24;
    const innerR = Math.max(18, outerR - 46 + Number(rng % 14n));
    const layerTwist = layer * patch.foldTwist - 90;

    for (let k = 0; k < sym; k++) {
      const baseDeg = layerTwist + k * stepDeg;
      const halfStep = Math.floor(stepDeg / 2);

      const [tipX, tipY] = polarPoint(cx, cy, outerR, baseDeg);
      const [leftX, leftY] = polarPoint(cx, cy, innerR, baseDeg - halfStep);
      const [rightX, rightY] = polarPoint(cx, cy, innerR, baseDeg + halfStep);
      const [spineX, spineY] = polarPoint(cx, cy, Math.floor(innerR / 2), baseDeg);

      const leftColor = layer % 2 === 1 ? pal.mid : pal.light;
      const rightColor = layer % 2 === 1 ? pal.shadow : pal.mid;

      facets.push({
        layer,
        leftPoints: `${tipX},${tipY} ${leftX},${leftY} ${spineX},${spineY}`,
        rightPoints: `${tipX},${tipY} ${spineX},${spineY} ${rightX},${rightY}`,
        leftColor,
        rightColor,
      });
    }
  }

  return { palette: pal, facets, dots };
}
