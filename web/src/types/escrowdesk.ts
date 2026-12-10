export type JobState =
  | "OPEN"
  | "FUNDED"
  | "SUBMITTED"
  | "DISPUTED"
  | "RELEASED"
  | "REFUNDED"
  | "EXPIRED"
  | "CANCELLED"
  | "UNKNOWN";

export interface JobRecord {
  id: number;
  title: string;
  description: string;
  poster: string;
  worker: string;
  amountUgnot: number;
  state: JobState;
  createdAt: number;
  submitDeadline: number;
  reviewDeadline: number;
  reviewBlocks: number;
  proof: string;
  workerShareBps: number;
}

export interface EscrowDeskStats {
  totalJobs: number;
  totalEscrowedUgnot: number;
  totalReleasedUgnot: number;
  totalRefundedUgnot: number;
  heldUgnot: number;
  arbiter: string;
}

export const EMPTY_STATS: EscrowDeskStats = {
  totalJobs: 0,
  totalEscrowedUgnot: 0,
  totalReleasedUgnot: 0,
  totalRefundedUgnot: 0,
  heldUgnot: 0,
  arbiter: "",
};

export const WALLET_STORAGE_KEY = "escrowdesk.wallet.address";

/**
 * Offline preview: the real jobs escrowed on onyx-1 (two open bounties,
 * one released end-to-end). Read-only in preview mode.
 */
export const PREVIEW_JOBS: JobRecord[] = [
  {
    id: 3,
    title: "Fix a flaky test in an open-source repo",
    description:
      "Reproduce the flake, root-cause it, and land a fix with a regression test. Proof: PR link.",
    poster: "g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e",
    worker: "",
    amountUgnot: 3000000,
    state: "OPEN",
    createdAt: 1756337,
    submitDeadline: 1956337,
    reviewDeadline: 0,
    reviewBlocks: 2000,
    proof: "",
    workerShareBps: 0,
  },
  {
    id: 2,
    title: "Design a logo for a local bakery",
    description:
      "One bakery logo, black and white, plus a roundel version. Proof: link to the files you export.",
    poster: "g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e",
    worker: "",
    amountUgnot: 5000000,
    state: "OPEN",
    createdAt: 1756335,
    submitDeadline: 1956335,
    reviewDeadline: 0,
    reviewBlocks: 2000,
    proof: "",
    workerShareBps: 0,
  },
  {
    id: 1,
    title: "Translate the EscrowDesk landing page",
    description:
      "Translate hero and features copy into Spanish. Proof: link to your translated page draft.",
    poster: "g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e",
    worker: "g1a2fdrrqk7v0sqqgycq3tasy3sdplncvdg53l0q",
    amountUgnot: 2000000,
    state: "RELEASED",
    createdAt: 1756334,
    submitDeadline: 1956334,
    reviewDeadline: 1758342,
    reviewBlocks: 2000,
    proof: "proof: https://example.com/translation-draft-es",
    workerShareBps: 10000,
  },
];

export const PREVIEW_STATS: EscrowDeskStats = {
  totalJobs: 3,
  totalEscrowedUgnot: 10000000,
  totalReleasedUgnot: 2000000,
  totalRefundedUgnot: 0,
  heldUgnot: 8000000,
  arbiter: "g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e",
};
