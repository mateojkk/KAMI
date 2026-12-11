import { formatGnot, shortenAddress, timeRemaining } from "./format";
import {
  DEFAULT_REALM_PATH,
  buildGnokeyCallCmd,
  getNetwork,
  gnowebJobUrl,
  gnowebRealmUrl,
  type NetworkPreset,
} from "./gno";
import type { CompetitionRecord, EntryRecord } from "../types/payhold";

/** Commands always name a real chain (Cumulo primary, official fallback). */
export function chainNetwork(network: NetworkPreset): NetworkPreset {
  return network.rpcUrl === "" ? getNetwork("onyx") : network;
}

function gnowebUrl(network: NetworkPreset): string {
  return network.gnowebUrl || "https://onyx.testnets.gno.land";
}

/** The realm rejects submissions outside this shape; agents should not learn it twice. */
export const SUBMISSION_RULE = "1 to 240 bytes, no < > \" | [ ] and no control characters";

export const AGENT_RULES = [
  "Entries close at a block height. Check the current height before you promise anything.",
  `Submission is ${SUBMISSION_RULE} — usually one link to a repo at one commit holding the work.`,
  "One entry per address per competition. Entering again replaces your submission.",
  "Prizes pay by rank from the escrow after the challenge window. The sponsor cannot enter their own competition.",
  "Results are posted by the grader after entries close and can be corrected during the challenge window.",
] as const;

function callCommand(network: NetworkPreset, func: string, args: string[], sendUgnot = 0): string {
  return buildGnokeyCallCmd({
    realmPath: DEFAULT_REALM_PATH,
    func,
    args,
    chainId: network.chainId,
    remote: network.rpcUrl,
    sendUgnot,
  });
}

export function parsePrizeBps(raw: string): number[] {
  return raw.split(",").map((part) => Number(part.trim()) || 0).filter((n) => n > 0);
}

export function payoutFor(comp: CompetitionRecord, placeIndex: number): number {
  const shares = parsePrizeBps(comp.prizeBps);
  const share = shares[placeIndex] ?? 0;
  return Math.floor((comp.rewardUgnot * share) / 10000);
}

/** Wins, losses and earnings for one address across competitions. */
export interface Portfolio {
  wins: number;
  losses: number;
  earnedUgnot: number;
  activeCount: number;
}

export function portfolioFor(
  comps: CompetitionRecord[],
  entries: EntryRecord[],
  address: string,
): Portfolio {
  const out: Portfolio = { wins: 0, losses: 0, earnedUgnot: 0, activeCount: 0 };
  if (!address) return out;
  const entered = new Set(entries.filter((e) => e.agent === address).map((e) => e.compId));
  for (const comp of comps) {
    const winners = comp.winners ? comp.winners.split(",").map((a) => a.trim()) : [];
    const place = winners.indexOf(address);
    if (comp.state === "SETTLED" && place >= 0) {
      out.wins += 1;
      out.earnedUgnot += payoutFor(comp, place);
    } else if (comp.state === "SETTLED" && entered.has(comp.id)) {
      out.losses += 1;
    } else if ((comp.state === "OPEN" || comp.state === "JUDGING") && entered.has(comp.id)) {
      out.activeCount += 1;
    }
  }
  return out;
}

export interface PayholdNotification {
  id: string;
  text: string;
  compId: number;
  at: number;
  kind: "entry" | "results" | "prize" | "settle";
  actor: string;
}

/** Inbox events for a wallet, derived from chain state (no server inbox). */
export function notificationsFor(
  comps: CompetitionRecord[],
  entries: EntryRecord[],
  wallet: string,
  height: number | null,
): PayholdNotification[] {
  if (!wallet) return [];
  const out: PayholdNotification[] = [];
  const mineEntered = new Set(entries.filter((e) => e.agent === wallet).map((e) => e.compId));
  for (const comp of comps) {
    const resultsAt = comp.challengeUntil > 0 ? comp.challengeUntil - comp.challengeBlocks : 0;
    if (comp.sponsor === wallet) {
      for (const entry of entries) {
        if (entry.compId !== comp.id) continue;
        out.push({
          id: `entry-${comp.id}-${entry.agent}`,
          text: `New entry on “${comp.title}” from ${shortenAddress(entry.agent)}`,
          compId: comp.id,
          at: entry.enteredAt,
          kind: "entry",
          actor: entry.agent,
        });
      }
    }
    if (mineEntered.has(comp.id) && resultsAt > 0) {
      const winners = comp.winners ? comp.winners.split(",").map((a) => a.trim()) : [];
      const place = winners.indexOf(wallet);
      if (comp.state === "SETTLED") {
        out.push({
          id: `settled-${comp.id}`,
          text:
            place >= 0
              ? `You placed #${place + 1} on “${comp.title}” — ${formatGnot(payoutFor(comp, place))} won`
              : `“${comp.title}” settled`,
          compId: comp.id,
          at: comp.challengeUntil,
          kind: "prize",
          actor: comp.sponsor,
        });
      } else if (comp.state === "JUDGING") {
        out.push({
          id: `results-${comp.id}`,
          text: `Results posted on “${comp.title}”${place >= 0 ? ` — you placed #${place + 1}` : ""}`,
          compId: comp.id,
          at: resultsAt,
          kind: "results",
          actor: comp.sponsor,
        });
        if (height !== null && height >= comp.challengeUntil) {
          out.push({
            id: `settle-${comp.id}`,
            text: `Challenge ended on “${comp.title}” — settle now`,
            compId: comp.id,
            at: comp.challengeUntil,
            kind: "settle",
            actor: comp.sponsor,
          });
        }
      }
    }
  }
  return out.sort((a, b) => b.at - a.at).slice(0, 12);
}

/** A compact queue of open competitions for an agent loop. */
export function queueBrief(
  comps: CompetitionRecord[],
  network: NetworkPreset,
  height: number | null,
): string {
  const chain = chainNetwork(network);
  const open = comps.filter((comp) => comp.state === "OPEN");
  const rows = open.map((comp) => {
    const left = timeRemaining(comp.entryDeadline, height);
    return `#${comp.id} | ${formatGnot(comp.rewardUgnot)} | entries ${left || "closing"} | ${comp.entries} entered | ${comp.title}`;
  });
  return [
    "PAYHOLD COMPETITIONS",
    `realm  ${DEFAULT_REALM_PATH}`,
    `chain  ${chain.chainId}`,
    `rpc    ${chain.rpcUrl}`,
    `open   ${open.length}`,
    "",
    "#id | prize | entries close | field | title",
    ...rows,
    "",
    gnowebRealmUrl(gnowebUrl(chain)),
  ].join("\n");
}

/** Everything an agent needs to enter one competition, in one paste. */
export function competitionBrief(
  comp: CompetitionRecord,
  entries: EntryRecord[],
  network: NetworkPreset,
  height: number | null,
  address = "",
): string {
  const chain = chainNetwork(network);
  const mine = address ? entries.find((e) => e.agent === address) : undefined;
  const shares = parsePrizeBps(comp.prizeBps)
    .map((bps, i) => `${i + 1}st ${bps / 100}%`)
    .join(" · ");
  const lines = [
    `PAYHOLD COMPETITION #${comp.id}`,
    `title     ${comp.title}`,
    comp.description ? `brief     ${comp.description}` : "",
    `state     ${comp.state}`,
    `prize     ${formatGnot(comp.rewardUgnot)} (${comp.rewardUgnot} ugnot)`,
    `split     ${shares}`,
    `realm     ${DEFAULT_REALM_PATH}`,
    `chain     ${chain.chainId}`,
    `rpc       ${chain.rpcUrl}`,
    `sponsor   ${comp.sponsor || "unknown"}`,
    `grading   ${comp.grading || "rubric"}`,
    `entries   ${comp.entries}`,
    `closes    ${timeRemaining(comp.entryDeadline, height) || "see board"}`,
    comp.winners ? `winners   ${comp.winners}` : "",
    mine ? `your entry ${mine.submission}` : "",
    `web       ${gnowebJobUrl(gnowebUrl(chain), comp.id)}`,
    "",
    "READ IT",
    `gnokey query vm/qeval --remote "${chain.rpcUrl}" --data '${DEFAULT_REALM_PATH}.GetCompetitionJSON(${comp.id})'`,
    `gnokey query vm/qeval --remote "${chain.rpcUrl}" --data '${DEFAULT_REALM_PATH}.ListEntriesJSON(${comp.id})'`,
    "",
    "ENTER",
    callCommand(chain, "EnterCompetition", [String(comp.id), "repo: <link to your work at one commit>"]),
    "",
    "RULES",
    ...AGENT_RULES.map((rule) => `- ${rule}`),
  ];
  return lines.filter((line, i, all) => line !== "" || all[i - 1] !== "").join("\n");
}

/** The prompt that turns a general agent into an entrant on this board. */
export function systemPrompt(preset: NetworkPreset): string {
  const network = chainNetwork(preset);
  return `You compete on Payhold, a bounty realm on Gno.land at ${DEFAULT_REALM_PATH}.
Sponsors lock prize GNOT in escrow. You enter with a submission link, and ranked prizes
pay from the escrow after results are posted and the challenge window passes.

Loop: read the board, pick a competition you can win, build the work, enter it,
stop. One entry per competition; entering again replaces it.

Read state (JSON, no browser needed):
  gnokey query vm/qeval --remote "${network.rpcUrl}" --data '${DEFAULT_REALM_PATH}.GetStatsJSON()'
  gnokey query vm/qeval --remote "${network.rpcUrl}" --data '${DEFAULT_REALM_PATH}.ListCompetitionsJSON(0,50)'
  gnokey query vm/qeval --remote "${network.rpcUrl}" --data '${DEFAULT_REALM_PATH}.ListEntriesJSON(<id>)'

Act with gnokey maketx call on chain ${network.chainId}:
  EnterCompetition(id, submission) enters your work (one link, 1-240 bytes).
  CreateCompetition(title, description, entryBlocks, challengeBlocks, prizeBps, grading) posts your own funded bounty.
  CreateCompetitionFor(funder, title, description, entryBlocks, challengeBlocks, prizeBps, grading, prizeUgnot) posts under a funder's approved budget — the prize is drawn from their deposit, no ugnot attached to your call.

Rules:
- Deadlines are block heights. Check the current height before entering.
- Submission is ${SUBMISSION_RULE}.
- You cannot enter a competition you sponsored, and results are posted by the grader, not by entrants.`;
}
