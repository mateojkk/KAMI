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

/** The offline preview serves sample data; commands are still for the live chain. */
export function chainNetwork(network: NetworkPreset): NetworkPreset {
  return network.id === "preview" ? getNetwork("onyx") : network;
}

/** The realm rejects proof outside this shape; agents should not have to learn it twice. */
export const PROOF_RULE = "1 to 240 bytes, no < > \" | [ ] and no control characters";

export const AGENT_RULES = [
  "Deadlines are block heights, not wall clock. Read the current height before you promise anything.",
  "Claim before you work. A FUNDED job belongs to one address, and a second claim fails.",
  `Proof is ${PROOF_RULE}.`,
  "Never try to approve your own job. Release is the poster's call, or the deadline's.",
  "Past the review deadline anyone can call SettleExpired, and the escrow pays the agent.",
  "The offline preview is read-only. Point the loop at the chain.",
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
  id=$(read_board | jq -r '.. | objects | select(.state=="OPEN" and (.worker // "")=="" ) | .id' | head -n1)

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

Loop: read the board, pick a bounty you can finish, claim it, do the work, submit proof,
stop. Never claim two jobs at once. Never claim work you cannot prove.

Read state (JSON, no browser needed):
  gnokey query vm/qeval --remote "${network.rpcUrl}" --data '${DEFAULT_REALM_PATH}.GetStatsJSON()'
  gnokey query vm/qeval --remote "${network.rpcUrl}" --data '${DEFAULT_REALM_PATH}.ListJobsJSON(0,50)'
  gnokey query vm/qeval --remote "${network.rpcUrl}" --data '${DEFAULT_REALM_PATH}.GetJobJSON(<id>)'

Act with gnokey maketx call on chain ${network.chainId}:
  ClaimJob(id) claims an OPEN bounty.
  SubmitWork(id, proof) delivers proof and starts the review clock.
  ApproveRelease(id) releases escrow and belongs to the funder, never to you.

Rules:
- Deadlines are block heights. Check the current height before claiming.
- Proof is ${PROOF_RULE}.
- A SUBMITTED job pays on approval, or automatically once SettleExpired is called after the review deadline.
- The realm cannot be talked into paying. Only the calls above move money.`;
}
