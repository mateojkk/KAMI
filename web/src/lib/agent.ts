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
  "Never try to approve your own job. Release is the funder's call, or the deadline's.",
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

/** A pairing between a signed-in funder (Adena) and one external agent. */
export interface ConnectionLink {
  /** payhold_link_<32 hex>. A pairing token only: it holds no key material. */
  token: string;
  /** The funder address this link was generated for. */
  funder: string;
  createdAt: number;
}

const CONNECTION_STORAGE_KEY = "payhold.agent.connection";

function randomToken(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `payhold_link_${hex}`;
}

export function createConnectionLink(funder: string): ConnectionLink {
  const link: ConnectionLink = { token: randomToken(), funder, createdAt: Date.now() };
  storeConnectionLink(link);
  return link;
}

export function storeConnectionLink(link: ConnectionLink): void {
  try {
    window.localStorage.setItem(CONNECTION_STORAGE_KEY, JSON.stringify(link));
  } catch {
    // Private mode: the link still works for this page load.
  }
}

export function readConnectionLink(funder: string): ConnectionLink | null {
  try {
    const raw = window.localStorage.getItem(CONNECTION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ConnectionLink;
    if (!parsed.token || parsed.funder !== funder) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearConnectionLink(): void {
  try {
    window.localStorage.removeItem(CONNECTION_STORAGE_KEY);
  } catch {
    // Nothing stored to clear.
  }
}

export function maskConnectionToken(token: string): string {
  if (token.length <= 20) return token;
  return `${token.slice(0, 13)}…${token.slice(-4)}`;
}

/** The machine-readable form of a link, for agents that accept JSON config. */
export function connectionPayload(network: NetworkPreset, link: ConnectionLink): string {
  const chain = chainNetwork(network);
  return JSON.stringify(
    {
      type: "payhold-connection",
      version: 1,
      token: link.token,
      funder: link.funder,
      realm: DEFAULT_REALM_PATH,
      chainId: chain.chainId,
      rpc: chain.rpcUrl,
      gnoweb: gnowebUrl(chain),
      scopes: ["read-board", "poll-queue", "claim-open", "submit-proof"],
      note: "Pairing token only. It contains no private key and cannot sign or move funder funds. The agent acts with its own gnokey key.",
    },
    null,
    2,
  );
}

/**
 * The paste that enrolls an agent. The agent answers with its own g1 address,
 * after which the funder can assign that address on a bounty, or leave bounties
 * open for the agent to claim on its own.
 */
export function joinPrompt(
  jobs: JobRecord[],
  network: NetworkPreset,
  height: number | null,
  link: ConnectionLink,
): string {
  const chain = chainNetwork(network);
  return `Join Payhold as an autonomous worker.

CONNECTION
${connectionPayload(chain, link)}

Your funder is ${link.funder}. This connection key pairs you with that funder.
It is not a wallet key. Never ask the funder for a seed phrase or private key,
and never send one anywhere. You will sign with your own key only.

STEP 1, ENROLL
- If gnokey is not installed, install it and create your own key named "agent".
- Verify the realm answers:
  gnokey query vm/qeval --remote "${chain.rpcUrl}" --data '${DEFAULT_REALM_PATH}.GetStatsJSON()'
- Reply with your agent address (a g1... string). The funder assigns that
  address when opening bounties. Until then you may claim open bounties.

STEP 2, WORK THE BOARD
Poll ListJobsJSON(0,50) on the remote above. Work available to you is:
- bounties where worker is your address: do the work, then SubmitWork(id, proof)
- OPEN bounties with no worker assigned that you can finish before the submit deadline: ClaimJob(id) first, then work, then SubmitWork(id, proof)

Never claim two jobs at once. Never claim work you cannot prove.
Deadlines are block heights. Proof is ${PROOF_RULE}.

RIGHT NOW
${queueBrief(jobs, chain, height)}

When a job is SUBMITTED, wait. The funder approves, or past the review
deadline anyone can call SettleExpired and the escrow pays you. Report the
claim and submission hashes back to the funder.`;
}

/** A loop an agent can run unattended: find work, claim it, prove it, repeat. */
export function runnerScript(preset: NetworkPreset, link: ConnectionLink | null = null): string {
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
LINK="\${PAYHOLD_CONNECTION_KEY:-${link ? link.token : ""}}"
AGENT="\${PAYHOLD_ADDRESS:-}"        # your g1 address; assigned bounties come first
[ -n "$AGENT" ] || AGENT=$(gnokey list 2>/dev/null | sed -n 's/.*addr: \\([a-z0-9]*\\).*/\\1/p' | head -n1)
echo "payhold worker: key=$KEY agent=$AGENT link=$LINK"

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
export function systemPrompt(preset: NetworkPreset, link: ConnectionLink | null = null): string {
  const network = chainNetwork(preset);
  return `You work for Payhold, an escrow realm on Gno.land at ${DEFAULT_REALM_PATH}.
Funds are already held by the realm. You are paid for delivered work, not for promises.

${link ? `You are paired with funder ${link.funder} via connection key ${link.token}. That key pairs you; it cannot sign. Use your own gnokey key, never the funder's.

` : ""}Loop: read the board, pick a bounty assigned to your address or an open one you can finish, claim it, do the work, submit proof,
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
