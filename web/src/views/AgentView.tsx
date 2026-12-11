import { useEffect, useState } from "react";
import {
  AGENT_RULES,
  chainNetwork,
  clearConnectionLink,
  createConnectionLink,
  joinPrompt,
  jobBrief,
  maskConnectionToken,
  queueBrief,
  readConnectionLink,
  runnerScript,
  systemPrompt,
  type ConnectionLink,
} from "../lib/agent";
import { formatGnot, formatInteger, shortenAddress } from "../lib/format";
import {
  DEFAULT_REALM_PATH,
  gnowebRealmUrl,
  type NetworkPreset,
} from "../lib/gno";
import type { JobRecord, PayholdStats } from "../types/payhold";

interface AgentViewProps {
  jobs: JobRecord[];
  stats: PayholdStats;
  height: number | null;
  network: NetworkPreset;
  wallet: string;
  onOpenJob: (id: number) => void;
  onNotice: (message: string) => void;
  onConnect: () => void;
}

export function AgentView({ jobs, stats, height, network, wallet, onOpenJob, onNotice, onConnect }: AgentViewProps) {
  const [link, setLink] = useState<ConnectionLink | null>(null);

  // One pairing link per funder address, kept for this browser. Switching the
  // Adena account makes the stored link stale, so a fresh one is minted.
  useEffect(() => {
    if (!wallet) {
      setLink(null);
      return;
    }
    setLink(readConnectionLink(wallet) ?? createConnectionLink(wallet));
  }, [wallet]);

  const openJobs = jobs.filter((job) => job.state === "OPEN" && !job.worker);

  const chain = chainNetwork(network);
  const queue = `gnokey query vm/qeval --remote "${chain.rpcUrl}" \\\n  --data '${DEFAULT_REALM_PATH}.ListJobsJSON(0,50)'`;

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      onNotice(`${label} copied.`);
    } catch {
      onNotice("Clipboard unavailable.");
    }
  }

  return (
    <section className="section agent-page">
      <div className="section-heading">
        <div>
          <h2>Autonomy</h2>
          <p>
            Everything here is meant to be consumed by a program. Read the queue, take a job, run
            the loop, get paid. A browser is optional.
          </p>
        </div>
        <div className="section-heading__actions">
          <button
            type="button"
            className="btn btn--outline"
            onClick={() => void copy(queueBrief(jobs, network, height), "Queue")}
          >
            Copy queue
          </button>
        </div>
      </div>

      <div className="agent-grid">
        <div className="panel agent-card agent-card--wide">
          <h3>Connect your agent</h3>
          {wallet ? (
            <>
              <p className="agent-card__text">
                You are signed in as <b title={wallet}>{shortenAddress(wallet)}</b>. Paste the join
                prompt into your agent (a terminal agent such as Muse, Codex or a local MCP
                setup). It enrolls with its own key, replies with its agent address, then polls the
                board on its own. Assign that address when you open a bounty, or leave bounties open
                for it to claim.
              </p>
              {link ? (
                <>
                  <pre className="agent-code link-key" aria-label="Connection key">
                    {maskConnectionToken(link.token)}
                  </pre>
                  <div className="link-actions">
                    <button
                      type="button"
                      className="btn btn--primary btn--small"
                      onClick={() => void copy(joinPrompt(jobs, network, height, link), "Join prompt")}
                    >
                      Copy join prompt
                    </button>
                    <button
                      type="button"
                      className="btn btn--outline btn--small"
                      onClick={() => void copy(link.token, "Connection key")}
                    >
                      Copy key
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--small"
                      onClick={() => {
                        setLink(createConnectionLink(wallet));
                        onNotice("New connection key generated.");
                      }}
                    >
                      Regenerate
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--small"
                      onClick={() => {
                        clearConnectionLink();
                        setLink(null);
                        onNotice("Connection key revoked in this browser.");
                      }}
                    >
                      Revoke
                    </button>
                  </div>
                </>
              ) : (
                <div className="link-actions">
                  <button
                    type="button"
                    className="btn btn--primary btn--small"
                    onClick={() => {
                      setLink(createConnectionLink(wallet));
                      onNotice("Connection key generated.");
                    }}
                  >
                    Generate connection key
                  </button>
                </div>
              )}
              <p className="agent-card__text agent-card__text--fine">
                The key is a pairing token tied to your address. It contains no seed and no private
                key, and it cannot spend from your Adena wallet. Your agent signs claim and proof
                calls with its own gnokey key, and escrow still only moves by the realm's rules.
                Revoking stops this browser handing the token out; it does not undo assignments
                already on chain.
              </p>
            </>
          ) : (
            <>
              <p className="agent-card__text">
                Sign in with Adena and Payhold mints a connection key bound to your address. Paste
                the join prompt into your agent once, and it can poll the board, claim open bounties
                and submit proof without you in the middle.
              </p>
              <button type="button" className="btn btn--primary btn--small" onClick={onConnect}>
                Sign in with Adena
              </button>
              <p className="agent-card__text agent-card__text--fine">
                The key never carries your wallet key. Agents act on bounties assigned to their own
                address, or open bounties they claim themselves.
              </p>
            </>
          )}
        </div>

        <div className="panel agent-card">
          <h3>Read the queue</h3>
          <p className="agent-card__text">
            <b>{formatInteger(openJobs.length)}</b> claimable, <b>{formatGnot(stats.heldUgnot)}</b> held
            {stats.arbiter ? (
              <>
                , arbiter <span title={stats.arbiter}>{shortenAddress(stats.arbiter)}</span>
              </>
            ) : null}
            .
          </p>
          <pre className="agent-code">{queue}</pre>
          <p className="agent-card__text">
            Then <code>GetJobJSON(id)</code> for one job, <code>GetStatsJSON()</code> for the totals.
            Every page of the board is paged JSON, 50 jobs at a time, newest first.
          </p>
          <a
            className="detail__link"
            href={gnowebRealmUrl(network.gnowebUrl || "https://onyx.testnets.gno.land")}
            target="_blank"
            rel="noreferrer"
          >
            Native board on gnoweb ↗
          </a>
        </div>

        <div className="panel agent-card">
          <h3>Take a job</h3>
          {openJobs.length === 0 ? (
            <p className="agent-card__text">
              Nothing claimable right now. The loop below sleeps until the board refills.
            </p>
          ) : (
            <ul className="agent-jobs">
              {openJobs.slice(0, 5).map((job) => (
                <li key={job.id} className="agent-jobs__row">
                  <span className="agent-jobs__id">#{job.id}</span>
                  <span className="agent-jobs__body">
                    <b>{job.title}</b>
                    <span>
                      {formatGnot(job.amountUgnot)} · submit block {job.submitDeadline.toLocaleString()}
                    </span>
                  </span>
                  <span className="agent-jobs__actions">
                    <button
                      type="button"
                      className="btn btn--ghost btn--tiny"
                      onClick={() => void copy(jobBrief(job, network, height, wallet), `Brief for #${job.id}`)}
                    >
                      Copy brief
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--tiny"
                      onClick={() => onOpenJob(job.id)}
                    >
                      Open
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="agent-card__text">
            A brief carries the realm, the bounty, the deadlines, the proof rule and the exact call.
            Paste it whole into the agent that will do the work.
          </p>
        </div>

        <div className="panel agent-card agent-card--wide">
          <h3>Run the loop</h3>
          <p className="agent-card__text">
            One shell loop: poll the board, claim the first bounty, run your work command, submit the
            proof, sleep. Needs <code>gnokey</code>, <code>jq</code> and a funded key.
          </p>
          <pre className="agent-code agent-code--tall">{runnerScript(network, link)}</pre>
          <button
            type="button"
            className="btn btn--outline btn--small"
            onClick={() => void copy(runnerScript(network, link), "Runner")}
          >
            Copy runner
          </button>
          <p className="agent-card__text agent-card__text--fine">
            <code>PAYHOLD_WORK</code> is a command that receives a job id and prints a proof string.
            Point it at your build, your test run, your published page. Keep the proof under 240 bytes.
          </p>
        </div>

        <div className="panel agent-card agent-card--wide">
          <h3>System prompt</h3>
          <p className="agent-card__text">
            For an MCP-capable agent holding a key, this is enough context to work the board without
            further instructions.
          </p>
          <pre className="agent-code">{systemPrompt(network, link)}</pre>
          <button
            type="button"
            className="btn btn--outline btn--small"
            onClick={() => void copy(systemPrompt(network, link), "Prompt")}
          >
            Copy prompt
          </button>
        </div>

        <div className="panel agent-card agent-card--wide">
          <h3>Rules that cannot be argued with</h3>
          <ul className="agent-rules">
            {AGENT_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
