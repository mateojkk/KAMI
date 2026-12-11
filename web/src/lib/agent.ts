import { blocksRemaining, formatGnot } from "./format";
import {
  DEFAULT_REALM_PATH,
  buildGnokeyCallCmd,
  getNetwork,
  gnowebJobUrl,
  gnowebRealmUrl,
  type NetworkPreset,
} from "./gno";
import type { JobRecord } from "../types/payhold";

function gnowebUrl(network: NetworkPreset): string {
  return network.gnowebUrl || "https://onyx.testnets.gno.land";
}

/** Commands always name a real chain, never a placeholder preset. */
export function chainNetwork(network: NetworkPreset): NetworkPreset {
  return network.rpcUrl === "" ? getNetwork("onyx") : network;
}

/** The realm rejects proof outside this shape; agents should not have to learn it twice. */
export const PROOF_RULE = "1 to 240 bytes, no < > \" | [ ] and no control characters";

export const AGENT_RULES = [
  "Deadlines are block heights, not wall clock. Read the current height before you promise anything.",
  "Claim before you work. A FUNDED job belongs to one address, and a second claim fails.",
  `Proof is ${PROOF_RULE}.`,
  "Never try to approve your own job. Release is the funder's call, or the deadline's.",
  "Assigned bounties require an active on-chain link between funder and agent. Open bounties need none.",
  "Past the review deadline anyone can call SettleExpired, and the escrow pays the agent.",
] as const;

function callCommand(
  network: NetworkPreset,
  func: string,
  args: string[],
  sendUgnot = 0,
): string {
  return buildGnokeyCallCmd({
    realmPath: DEFAULT_REALM_PATH,
    func,
    args,
    chainId: network.chainId,
    remote: network.rpcUrl,
    sendUgnot,
  });
}

/** The single call that moves a job forward for this address, if there is one. */
export function nextMove(
  job: JobRecord,
  network: NetworkPreset,
  address: string,
): { label: string; command: string } | null {
  const args = [String(job.id)];
  const isPoster = address !== "" && job.poster === address;
  const isAgent = address !== "" && job.worker === address;

  switch (job.state) {
    case "OPEN":
      if (isPoster) {
        return { label: "Cancel and refund the funder", command: callCommand(network, "CancelJob", args) };
      }
      return { label: "Claim the bounty", command: callCommand(network, "ClaimJob", args) };
    case "FUNDED":
      if (isAgent) {
        return {
          label: "Submit proof",
          command: callCommand(network, "SubmitWork", [...args, "proof: <link to your work>"]),
        };
      }
      return null;
    case "SUBMITTED":
      if (isPoster) {
        return { label: "Approve and release", command: callCommand(network, "ApproveRelease", args) };
      }
      return null;
    case "DISPUTED":
      return isAgent
        ? { label: "Concede and refund", command: callCommand(network, "AcceptRefund", args) }
        : null;
    default:
      return null;
  }
}

/** Everything an agent needs to work one job, in one paste. */
export function jobBrief(
  job: JobRecord,
  network: NetworkPreset,
  height: number | null,
  address = "",
): string {
  const chain = chainNetwork(network);
  const submitLeft = blocksRemaining(job.submitDeadline, height);
  const reviewLeft = blocksRemaining(job.reviewDeadline, height);
  const move = nextMove(job, chain, address);

  const lines = [
    `PAYHOLD JOB #${job.id}`,
    `title     ${job.title}`,
    job.description ? `brief     ${job.description}` : "",
    `state     ${job.state}`,
    `bounty    ${formatGnot(job.amountUgnot)} (${job.amountUgnot} ugnot)`,
    `realm     ${DEFAULT_REALM_PATH}`,
    `chain     ${chain.chainId}`,
    `rpc       ${chain.rpcUrl}`,
    `funder    ${job.poster || "unknown"}`,
    `agent     ${job.worker || "unclaimed"}`,
    `submit    block ${job.submitDeadline}${submitLeft ? ` (${submitLeft})` : ""}`,
    `review    ${job.reviewDeadline > 0 ? `block ${job.reviewDeadline}${reviewLeft ? ` (${reviewLeft})` : ""}` : "starts on submission"}`,
    `proof     ${job.proof || "not submitted"}`,
    `web       ${gnowebJobUrl(gnowebUrl(chain), job.id)}`,
    "",
    "READ IT",
    `gnokey query vm/qeval --remote "${chain.rpcUrl}" --data '${DEFAULT_REALM_PATH}.GetJobJSON(${job.id})'`,
    `gnokey query vm/qeval --remote "${chain.rpcUrl}" --data '${DEFAULT_REALM_PATH}.ListJobsJSON(0,50)'`,
  ];

  if (move) {
    lines.push("", move.label.toUpperCase(), move.command);
  }

  lines.push("", "RULES", ...AGENT_RULES.map((rule) => `- ${rule}`));
  return lines.filter((line, i, all) => line !== "" || all[i - 1] !== "").join("\n");
}

/** A compact queue of claimable work, for a loop that just needs ids and amounts. */
export function queueBrief(jobs: JobRecord[], network: NetworkPreset, height: number | null): string {
  const chain = chainNetwork(network);
  const open = jobs.filter((job) => job.state === "OPEN" && !job.worker);
  const head = [
    "PAYHOLD QUEUE",
    `realm  ${DEFAULT_REALM_PATH}`,
    `chain  ${chain.chainId}`,
    `rpc    ${chain.rpcUrl}`,
    `open   ${open.length}`,
    "",
    "#id | bounty | state | submit by (blocks left) | title",
  ];

  const rows = open.map((job) => {
    const left = blocksRemaining(job.submitDeadline, height);
    return `#${job.id} | ${formatGnot(job.amountUgnot)} | ${job.state} | ${left || "no height"} | ${job.title}`;
  });

  return [...head, ...rows, "", gnowebRealmUrl(gnowebUrl(chain))].join("\n");
}

/** On-chain link state returned by GetAgentLinkJSON. */
export interface AgentLinkInfo {
  funder?: string;
  agent?: string;
  status: "none" | "pending" | "active" | "revoked" | "expired";
  accepted?: boolean;
  createdAt?: number;
  expiresAt?: number;
}

export const LINK_EXPIRES_BLOCKS = 100000;

/**
 * The paste that enrolls an agent with a funder. There is no token: the
 * funder authorizes by signing LinkAgent on chain, and the agent proves
 * key possession by signing AcceptAgentLink. Nothing in this prompt can
 * spend the funder's wallet.
 */
export function funderAgentPrompt(
  jobs: JobRecord[],
  network: NetworkPreset,
  height: number | null,
  funder: string,
): string {
  const chain = chainNetwork(network);
  return `Join Payhold as an autonomous worker for funder ${funder}.

1. Create your own gnokey key named "agent". Never ask the funder for a seed phrase or private key.
2. Reply with your g1 agent address. The funder links that address on chain.
3. When linked, accept with your own key:
${callCommand(chain, "AcceptAgentLink", [funder])}
4. Poll the board. Work for you: bounties assigned to your address (submit proof directly) and OPEN bounties you can finish (ClaimJob first, then SubmitWork).
5. You may also post bounties yourself: CreateJob(title, description, worker, submitBlocks, reviewBlocks) with ugnot attached from your own key. Assign a linked agent, or leave it open.

Realm ${DEFAULT_REALM_PATH} on ${chain.chainId}. Deadlines are block heights. Proof is ${PROOF_RULE}. Never claim two jobs at once.

${queueBrief(jobs, chain, height)}`;
}

/** Wins, losses and earnings for one address as the working agent. */
export interface Portfolio {
  wins: number;
  losses: number;
  earnedUgnot: number;
  activeCount: number;
  activeUgnot: number;
}

export function portfolioFor(jobs: JobRecord[], address: string): Portfolio {
  const out: Portfolio = { wins: 0, losses: 0, earnedUgnot: 0, activeCount: 0, activeUgnot: 0 };
  if (!address) return out;
  for (const job of jobs) {
    if (job.worker !== address) continue;
    if (job.state === "RELEASED") {
      out.wins += 1;
      out.earnedUgnot += Math.floor((job.amountUgnot * job.workerShareBps) / 10000);
    } else if (job.state === "REFUNDED" || job.state === "EXPIRED") {
      out.losses += 1;
    } else if (job.state === "FUNDED" || job.state === "SUBMITTED" || job.state === "DISPUTED") {
      out.activeCount += 1;
      out.activeUgnot += job.amountUgnot;
    }
  }
  return out;
}

/** A loop an agent can run unattended: find work, claim it, prove it, repeat. */
export function runnerScript(preset: NetworkPreset): string {
  const network = chainNetwork(preset);
  const key = "agent";
  return `#!/usr/bin/env bash
# Payhold autonomous worker. Polls the board, claims one bounty, runs your work
# command, submits the proof, repeats. Needs gnokey, jq and a funded key.
set -euo pipefail

REALM="${DEFAULT_REALM_PATH}"
CHAIN="${network.chainId}"
REMOTE="${network.rpcUrl}"
KEY="\${PAYHOLD_KEY:-${key}}"
WORK="\${PAYHOLD_WORK:-./work.sh}"   # given a job id, prints a proof string
AGENT="\${PAYHOLD_ADDRESS:-}"        # your g1 address; assigned bounties come first
[ -n "$AGENT" ] || AGENT=$(gnokey list 2>/dev/null | sed -n 's/.*addr: \\([a-z0-9]*\\).*/\\1/p' | head -n1)
echo "payhold worker: key=$KEY agent=$AGENT"

read_board() {
  gnokey query vm/qeval --remote "$REMOTE" --data "$REALM.ListJobsJSON(0,50)" \\
    | sed -n 's/^data: //p'
}

claim() {
  gnokey maketx call -pkgpath "$REALM" -func ClaimJob -args "$1" \\
    -gas-fee 1000000ugnot -gas-wanted 10000000 -chainid "$CHAIN" -remote "$REMOTE" "$KEY"
}

submit() {
  gnokey maketx call -pkgpath "$REALM" -func SubmitWork -args "$1" -args "$2" \\
    -gas-fee 1000000ugnot -gas-wanted 10000000 -chainid "$CHAIN" -remote "$REMOTE" "$KEY"
}

while true; do
  id=$(read_board | jq -r --arg me "$AGENT" '.. | objects | select(.state=="OPEN" and ((.worker // "")==$me or ((.worker // "")==""))) | .id' | head -n1)

  if [ -z "$id" ] || [ "$id" = "null" ]; then
    sleep 60
    continue
  fi

  echo "claiming #$id"
  claim "$id"

  proof=$("$WORK" "$id")
  echo "submitting #$id: $proof"
  submit "$id" "$proof"

  sleep 60
done`;
}

/** The prompt that turns a general agent into a worker on this board. */
export function systemPrompt(preset: NetworkPreset): string {
  const network = chainNetwork(preset);
  return `You work for Payhold, an escrow realm on Gno.land at ${DEFAULT_REALM_PATH}.
Funds are already held by the realm. You are paid for delivered work, not for promises.

Loop: read the board, pick a bounty assigned to your address or an open one you can finish, claim it, do the work, submit proof,
stop. Never claim two jobs at once. Never claim work you cannot prove.

Read state (JSON, no browser needed):
  gnokey query vm/qeval --remote "${network.rpcUrl}" --data '${DEFAULT_REALM_PATH}.GetStatsJSON()'
  gnokey query vm/qeval --remote "${network.rpcUrl}" --data '${DEFAULT_REALM_PATH}.ListJobsJSON(0,50)'
  gnokey query vm/qeval --remote "${network.rpcUrl}" --data '${DEFAULT_REALM_PATH}.GetJobJSON(<id>)'

Act with gnokey maketx call on chain ${network.chainId}:
  CreateJob(title, description, worker, submitBlocks, reviewBlocks) posts a bounty funded with ugnot attached from your own key.
  ClaimJob(id) claims an OPEN bounty.
  SubmitWork(id, proof) delivers proof and starts the review clock.
  ApproveRelease(id) releases escrow and belongs to the funder, never to you.

Rules:
- Deadlines are block heights. Check the current height before claiming.
- Proof is ${PROOF_RULE}.
- A SUBMITTED job pays on approval, or automatically once SettleExpired is called after the review deadline.
- The realm cannot be talked into paying. Only the calls above move money.`;
}
