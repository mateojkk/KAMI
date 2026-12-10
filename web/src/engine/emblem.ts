import { PALETTES, type PaletteInfo, type Patch } from "../types/pattern";
import { splitMix64, MASK_64 } from "./rng";

/**
 * Integer-only geometry mirror of `RenderCanvas` in emblem.gno.
 *
 * The artwork is a waveform: 48 vertical bars whose heights come from the
 * seed RNG, plus the 16 sequencer steps as a row of dots along the bottom.
 * Every value uses the same truncating integer math as Gno, so the studio
 * preview and the gnoweb SVG match exactly.
 */

export interface EmblemBar {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}

export interface EmblemStepDot {
  step: number;
  x: number;
  y: number;
  r: number;
  fill: string;
  leadActive: boolean;
  bassActive: boolean;
}

export interface EmblemGeometry {
  palette: PaletteInfo;
  bars: EmblemBar[];
  dots: EmblemStepDot[];
}

export function buildEmblemGeometry(patch: Patch, generation = 1): EmblemGeometry {
  const palette = PALETTES[patch.palette] ?? PALETTES[0]!;

  const dots: EmblemStepDot[] = [];
  for (let step = 0; step < 16; step += 1) {
    // Gno: tx, ty := 52+step*20, 336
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

    dots.push({ step, x: 52 + step * 20, y: 336, r, fill, leadActive, bassActive });
  }

  let seed: bigint;
  try {
    seed = BigInt(patch.seed || "0") & MASK_64;
  } catch {
    seed = 0n;
  }

  // Gno: splitMix64(p.Seed ^ uint64(gen)*0x9e3779b9)
  const generationTerm = (BigInt(generation >>> 0) * 0x9e3779b9n) & MASK_64;
  let rng = splitMix64(seed ^ generationTerm);

  const bars: EmblemBar[] = [];
  for (let i = 0; i < 48; i += 1) {
    rng = splitMix64(rng);
    const height = 12 + Number(rng % 150n);

    let color = palette.shadow;
    if (height >= 110) color = palette.accent;
    else if (height >= 62) color = palette.ink;

    bars.push({
      index: i,
      x: 42 + i * 7,
      y: 200 - Math.trunc(height / 2),
      width: 4,
      height,
      color,
    });
  }

  return { palette, bars, dots };
}
