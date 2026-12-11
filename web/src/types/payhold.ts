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

export interface PayholdStats {
  totalJobs: number;
  totalEscrowedUgnot: number;
  totalReleasedUgnot: number;
  totalRefundedUgnot: number;
  heldUgnot: number;
  arbiter: string;
}

export const EMPTY_STATS: PayholdStats = {
  totalJobs: 0,
  totalEscrowedUgnot: 0,
  totalReleasedUgnot: 0,
  totalRefundedUgnot: 0,
  heldUgnot: 0,
  arbiter: "",
};

export const WALLET_STORAGE_KEY = "payhold.wallet.address";
