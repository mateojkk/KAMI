import { PALETTES, type PaletteInfo, type Patch } from "../types/kami";
import { splitMix64, MASK_64 } from "./rng";

/**
 * Integer-only geometry mirror of `RenderCanvas` in svg.gno.
 *
 * Every point is computed with the same 0.001-degree lookup table and the same
 * truncating division as Gno, so the studio preview and gnoweb SVG match.
 */

const SIN_90_DEG = [
  0, 17, 35, 52, 70, 87, 105, 122, 139, 156, 174, 191, 208, 225, 242, 259,
  276, 292, 309, 326, 342, 358, 375, 391, 407, 423, 438, 454, 469, 485, 500,
  515, 530, 545, 559, 574, 588, 602, 616, 629, 643, 656, 669, 682, 695, 707,
  719, 731, 743, 755, 766, 777, 788, 799, 809, 819, 829, 839, 848, 857, 866,
  875, 883, 891, 899, 906, 914, 921, 927, 934, 940, 946, 951, 956, 961, 966,
  970, 974, 978, 982, 985, 988, 990, 993, 995, 996, 998, 999, 999, 1000, 1000,
] as const;

function sinMilli(deg: number): number {
  const d = ((deg % 360) + 360) % 360;
  if (d <= 90) return SIN_90_DEG[d] ?? 0;
  if (d <= 180) return SIN_90_DEG[180 - d] ?? 0;
  if (d <= 270) return -(SIN_90_DEG[d - 180] ?? 0);
  return -(SIN_90_DEG[360 - d] ?? 0);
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
  index: number;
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
  palette: PaletteInfo;
  facets: OrigamiFacet[];
  dots: OrigamiStepDot[];
}

export function buildOrigamiGeometry(patch: Patch, generation = 1): OrigamiGeometry {
  const palette = PALETTES[patch.palette] ?? PALETTES[0]!;
  const cx = 200;
  const cy = 200;

  const dots: OrigamiStepDot[] = [];
  for (let step = 0; step < 16; step += 1) {
    // Gno: deg := step*22 + step/2 - 90
    const deg = step * 22 + Math.floor(step / 2) - 90;
    const [x, y] = polarPoint(cx, cy, 166, deg);
    const leadActive = (patch.leadMask & (1 << step)) !== 0;
    const bassActive = (patch.bassMask & (1 << step)) !== 0;

    let r = 2;
    let fill = palette.frame;
    if (leadActive) {
      r = 4;
      fill = palette.accent;
    } else if (bassActive) {
      r = 3;
      fill = palette.light;
    }

    dots.push({ step, x, y, r, fill, leadActive, bassActive });
  }

  const facets: OrigamiFacet[] = [];
  const symmetry = patch.symmetry || 4;
  const stepDeg = Math.trunc(360 / symmetry);
  const halfStep = Math.trunc(stepDeg / 2);
  const layers = patch.creaseDepth;

  let seed: bigint;
  try {
    seed = BigInt(patch.seed || "0") & MASK_64;
  } catch {
    seed = 0n;
  }

  // Gno: splitMix64(p.Seed ^ uint64(gen)*0x9e3779b9)
  const generationTerm = (BigInt(generation >>> 0) * 0x9e3779b9n) & MASK_64;
  let rng = splitMix64(seed ^ generationTerm);

  for (let layer = 0; layer < layers; layer += 1) {
    rng = splitMix64(rng);
    const outerR = 142 - layer * 24;
    const innerR = Math.max(18, outerR - 46 + Number(rng % 14n));
    const layerTwist = layer * patch.foldTwist - 90;

    for (let k = 0; k < symmetry; k += 1) {
      const baseDeg = layerTwist + k * stepDeg;

      const [tipX, tipY] = polarPoint(cx, cy, outerR, baseDeg);
      const [leftX, leftY] = polarPoint(cx, cy, innerR, baseDeg - halfStep);
      const [rightX, rightY] = polarPoint(cx, cy, innerR, baseDeg + halfStep);
      const [spineX, spineY] = polarPoint(cx, cy, Math.trunc(innerR / 2), baseDeg);

      const leftColor = layer % 2 === 1 ? palette.mid : palette.light;
      const rightColor = layer % 2 === 1 ? palette.shadow : palette.mid;

      facets.push({
        layer,
        index: k,
        leftPoints: `${tipX},${tipY} ${leftX},${leftY} ${spineX},${spineY}`,
        rightPoints: `${tipX},${tipY} ${spineX},${spineY} ${rightX},${rightY}`,
        leftColor,
        rightColor,
      });
    }
  }

  return { palette, facets, dots };
}
