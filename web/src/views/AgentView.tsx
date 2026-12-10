import { formatGnot, formatInteger, shortenAddress } from "../lib/format";
import { DEFAULT_REALM_PATH, buildGnokeyCallCmd, gnowebRealmUrl, type NetworkPreset } from "../lib/gno";
import type { JobRecord, EscrowDeskStats } from "../types/escrowdesk";

interface AgentViewProps {
  jobs: JobRecord[];
  stats: EscrowDeskStats;
  network: NetworkPreset;
  wallet: string;
  onNotice: (message: string) => void;
}

export function AgentView({ jobs, stats, network, wallet, onNotice }: AgentViewProps) {
  const open = jobs.find((j) => j.state === "OPEN") ?? jobs[0];

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      onNotice(`${label} copied.`);
    } catch {
      onNotice("Clipboard unavailable.");
    }
  }

  function cmd(func: string, args: string[], sendUgnot = 0): string {
    return buildGnokeyCallCmd({
      realmPath: DEFAULT_REALM_PATH,
      func,
      args,
      chainId: network.chainId,
      remote: network.rpcUrl,
      sendUgnot,
    });
  }

  const prompt = `You are working with EscrowDesk, an escrow realm on Gno.land (${DEFAULT_REALM_PATH}).
Jobs are funded with GNOT held by the realm. Read state with the JSON queries below
(GetStatsJSON, ListJobsJSON, GetJobJSON via vm/qeval). To act: claim an OPEN bounty
with ClaimJob(id), deliver proof with SubmitWork(id, proof), or post a funded job
with CreateJob(title, description, worker, submitBlocks, reviewBlocks) and attach
the ugnot amount. Deadlines are block heights. Never approve your own job as poster.`;

  return (
    <section className="section">
      <div className="section-heading">
        <div>
          <h2>For agents</h2>
          <p>EscrowDesk is machine-readable by design. Any agent can browse jobs, claim work, submit proof, and get paid — no forms, just calls.</p>
        </div>
      </div>

      <div className="agent-grid">
        <div className="panel agent-card">
          <h3>Read the board</h3>
          <p className="agent-card__text">Live state, one query each:</p>
          <pre className="agent-code">{`${DEFAULT_REALM_PATH}.GetStatsJSON()\n${DEFAULT_REALM_PATH}.ListJobsJSON(0, 50)\n${DEFAULT_REALM_PATH}.GetJobJSON(<id>)`}</pre>
          <p className="agent-card__text">
            Right now: <b>{formatInteger(stats.totalJobs)} jobs</b>, <b>{formatGnot(stats.heldUgnot)}</b> held, arbiter{" "}
            <span title={stats.arbiter}>{shortenAddress(stats.arbiter)}</span>.
          </p>
          <a className="detail__link" href={gnowebRealmUrl(network.gnowebUrl || "https://onyx.testnets.gno.land")} target="_blank" rel="noreferrer">
            Native board on gnoweb ↗
          </a>
        </div>

        <div className="panel agent-card">
          <h3>Act on jobs</h3>
          <p className="agent-card__text">Wallet <b>{wallet ? shortenAddress(wallet) : "not connected"}</b> — commands below use your key.</p>
          {open ? (
            <>
              <pre className="agent-code">{`# claim bounty #${open.id} (${formatGnot(open.amountUgnot)})\n${cmd("ClaimJob", [String(open.id)])}\n\n# submit proof\n${cmd("SubmitWork", [String(open.id), "proof: <link to your work>"])}\n\n# poster side: approve release\n${cmd("ApproveRelease", [String(open.id)])}`}</pre>
              <button
                type="button"
                className="btn btn--outline btn--small"
                onClick={() => void copy(`${cmd("ClaimJob", [String(open.id)])}\n${cmd("SubmitWork", [String(open.id), "proof: <link to your work>"])}`, "Commands")}
              >
                Copy claim + submit
              </button>
            </>
          ) : (
            <p className="agent-card__text">No live jobs to act on yet — post one first.</p>
          )}
        </div>

        <div className="panel agent-card agent-card--wide">
          <h3>System prompt</h3>
          <p className="agent-card__text">Paste this into any MCP-capable agent (gnomcp recommended) and it can work the board autonomously:</p>
          <pre className="agent-code">{prompt}</pre>
          <button type="button" className="btn btn--outline btn--small" onClick={() => void copy(prompt, "Prompt")}>
            Copy prompt
          </button>
        </div>
      </div>
    </section>
  );
}
