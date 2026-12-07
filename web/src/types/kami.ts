export type Symmetry = 4 | 6 | 8;

export const SYMMETRIES: Symmetry[] = [4, 6, 8];

/**
 * The complete Kami genome. This is the TypeScript mirror of `kami.Patch` in
 * gno/p/<deployer>/kami/genome.gno. Keep field order and ranges identical.
 */
export interface Patch {
  symmetry: Symmetry;
  palette: number; // 0..5
  scale: number; // 0..5
  wave: number; // 0..3
  bpm: number; // 64..152
  creaseDepth: number; // 2..5
  foldTwist: number; // -45..45
  leadMask: number; // 16-bit
  bassMask: number; // 16-bit
  seed: string; // uint64 as a decimal string across JSON boundaries
}

export interface KamiRecord {
  id: number;
  title: string;
  creator: string;
  parentA: number;
  parentB: number;
  generation: number;
  createdAt: number;
  tipsUgnot: number;
  foldCount: number;
  patch: Patch;
}

export interface StudioStats {
  totalKamis: number;
  totalFolds: number;
  totalTipsUgnot: number;
}

export const EMPTY_STATS: StudioStats = {
  totalKamis: 0,
  totalFolds: 0,
  totalTipsUgnot: 0,
};

export interface PaletteInfo {
  name: string;
  bg: string;
  frame: string;
  light: string;
  mid: string;
  shadow: string;
  accent: string;
  ink: string;
}

/** Exact mirror of `palettes` in gno/p/<deployer>/kami/svg.gno. */
export const PALETTES: PaletteInfo[] = [
  {
    name: "Washi",
    bg: "#F6F1E7",
    frame: "#D6CCB8",
    light: "#FFFDF8",
    mid: "#E6D9C3",
    shadow: "#B8A68E",
    accent: "#C84B31",
    ink: "#241E19",
  },
  {
    name: "Sumi",
    bg: "#15161A",
    frame: "#2E313A",
    light: "#3C404C",
    mid: "#262932",
    shadow: "#191B22",
    accent: "#E8C56E",
    ink: "#EDEAE0",
  },
  {
    name: "Vermilion",
    bg: "#211212",
    frame: "#5C221E",
    light: "#F06449",
    mid: "#C83E2B",
    shadow: "#7A1F18",
    accent: "#F5D07A",
    ink: "#FDF3E7",
  },
  {
    name: "Indigo",
    bg: "#101826",
    frame: "#243754",
    light: "#4F7CAC",
    mid: "#2D4D76",
    shadow: "#192B45",
    accent: "#F2A65A",
    ink: "#ECF3FB",
  },
  {
    name: "Kintsugi",
    bg: "#171412",
    frame: "#4A3C28",
    light: "#F4D58D",
    mid: "#C99E48",
    shadow: "#735622",
    accent: "#FFFFFF",
    ink: "#FAF3E0",
  },
  {
    name: "Matcha",
    bg: "#121C16",
    frame: "#294233",
    light: "#9AC29D",
    mid: "#5C8D68",
    shadow: "#2F5239",
    accent: "#F2B880",
    ink: "#ECF5EE",
  },
];

export interface ScaleInfo {
  name: string;
  /** Semitone intervals above the D4 root, repeated across two octaves. */
  intervals: number[];
  character: string;
}

/** Names must match `ScaleName` in genome.gno. Intervals drive the browser synth. */
export const SCALES: ScaleInfo[] = [
  {
    name: "Hirajoshi",
    intervals: [0, 2, 3, 7, 8, 12, 14, 15, 19, 20],
    character: "taut, meditative",
  },
  {
    name: "Insen",
    intervals: [0, 1, 5, 7, 10, 12, 13, 17, 19, 22],
    character: "smoky, unresolved",
  },
  {
    name: "Yo",
    intervals: [0, 2, 5, 7, 9, 12, 14, 17, 19, 21],
    character: "bright, folkloric",
  },
  {
    name: "Iwato",
    intervals: [0, 1, 5, 6, 10, 12, 13, 17, 18, 22],
    character: "stark, ritual",
  },
  {
    name: "Pentatonic",
    intervals: [0, 3, 5, 7, 10, 12, 15, 17, 19, 22],
    character: "open, floating",
  },
  {
    name: "Dorian",
    intervals: [0, 2, 3, 5, 7, 9, 10, 12, 14, 17],
    character: "warm, modal",
  },
];

/** Names must match `WaveName` in genome.gno. */
export const WAVES = [
  "Koto Pluck",
  "Warm Sine",
  "Paper Tri",
  "Shrine Bell",
] as const;

export const DEPLOYER_ADDRESS = "g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e";

/**
 * Offline fallback. Mirrors `seedGenesis` in the realm: same three patches,
 * titles, generation, and creator attribution.
 */
export const GENESIS_PREVIEW_RECORDS: KamiRecord[] = [
  {
    id: 1,
    title: "Koto Sunrise",
    creator: DEPLOYER_ADDRESS,
    parentA: 0,
    parentB: 0,
    generation: 1,
    createdAt: 1,
    tipsUgnot: 0,
    foldCount: 0,
    patch: {
      symmetry: 6,
      palette: 0,
      scale: 0,
      wave: 0,
      bpm: 96,
      creaseDepth: 4,
      foldTwist: 12,
      leadMask: 0x9249,
      bassMask: 0x1011,
      seed: String(0x4b414d490001),
    },
  },
  {
    id: 2,
    title: "Sumi Pulse",
    creator: DEPLOYER_ADDRESS,
    parentA: 0,
    parentB: 0,
    generation: 1,
    createdAt: 1,
    tipsUgnot: 0,
    foldCount: 0,
    patch: {
      symmetry: 8,
      palette: 1,
      scale: 1,
      wave: 1,
      bpm: 114,
      creaseDepth: 4,
      foldTwist: -18,
      leadMask: 0xa55a,
      bassMask: 0x8889,
      seed: String(0x4b414d490002),
    },
  },
  {
    id: 3,
    title: "Kintsugi Bloom",
    creator: DEPLOYER_ADDRESS,
    parentA: 0,
    parentB: 0,
    generation: 1,
    createdAt: 1,
    tipsUgnot: 0,
    foldCount: 0,
    patch: {
      symmetry: 4,
      palette: 4,
      scale: 2,
      wave: 3,
      bpm: 84,
      creaseDepth: 5,
      foldTwist: 24,
      leadMask: 0x8421,
      bassMask: 0x4041,
      seed: String(0x4b414d490003),
    },
  },
];

export const GENESIS_PREVIEW_STATS: StudioStats = {
  totalKamis: GENESIS_PREVIEW_RECORDS.length,
  totalFolds: 0,
  totalTipsUgnot: 0,
};
