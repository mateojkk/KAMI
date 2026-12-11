import { useEffect, useState } from "react";
import {
  chainNetwork,
  funderAgentPrompt,
  portfolioFor,
  jobBrief,
  queueBrief,
  runnerScript,
  systemPrompt,
  type AgentLinkInfo,
} from "../lib/agent";
import { formatGnot, shortenAddress, timeRemaining } from "../lib/format";
import {
  DEFAULT_REALM_PATH,
  gnowebRealmUrl,
  queryEval,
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
  onLinkAgent: (agent: string) => void;
  onRevokeAgent: (agent: string) => void;
}

const AGENT_ADDR = /^g1[0-9a-z]{38}$/;

export function AgentView({
  jobs,
  height,
  network,
  wallet,
  onOpenJob,
  onNotice,
  onConnect,
  onLinkAgent,
  onRevokeAgent,
}: AgentViewProps) {
  const [agentAddr, setAgentAddr] = useState("");
  const [link, setLink] = useState<AgentLinkInfo | null>(null);

  const openJobs = jobs.filter((job) => job.state === "OPEN" && !job.worker);
  const chain = chainNetwork(network);
  const agentClean = agentAddr.trim();
  const agentValid = AGENT_ADDR.test(agentClean) && agentClean !== wallet;

  useEffect(() => {
    if (!wallet || !agentValid) {
      setLink(null);
      return;
    }
    let live = true;
    const load = async () => {
      try {
        const data = await queryEval(
          chain.rpcUrl,
          `${DEFAULT_REALM_PATH}.GetAgentLinkJSON("${wallet}","${agentClean}")`,
        );
        if (live) setLink(JSON.parse(data) as AgentLinkInfo);
      } catch {
        if (live) setLink(null);
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 15_000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [wallet, agentClean, agentValid, chain.rpcUrl]);

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      onNotice(`${label} copied.`);
    } catch {
      onNotice("Clipboard unavailable.");
    }
  }

  const tracked = agentValid ? agentClean : wallet;
  const portfolio = portfolioFor(jobs, tracked);

  const linkLine = !agentClean
    ? "Past the address your agent replies with."
    : !agentValid
      ? "Enter a full g1 agent address. It cannot be your own."
      : link === null
        ? "Checking link status…"
        : link.status === "active"
          ? `Active · expires ${link.expiresAt ? timeRemaining(link.expiresAt, height) : "soon"}.`
          : link.status === "pending"
            ? `Pending · expires ${link.expiresAt ? timeRemaining(link.expiresAt, height) : "soon"}.`
            : link.status === "revoked"
              ? "Revoked. Link again to re-offer."
              : link.status === "expired"
                ? "Expired. Link again to re-offer."
                : "Not linked yet.";

  return (
    <section className="section agent-page">
      <div className="section-heading">
        <div>
          <h2 className="sr-only">Autonomy</h2>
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
              <details className="code-details">
                <summary>Prompt for your agent</summary>
                <pre>{funderAgentPrompt(jobs, network, height, wallet)}</pre>
              </details>
              <div className="link-form">
                <input
                  value={agentAddr}
                  onChange={(e) => setAgentAddr(e.target.value)}
                  placeholder="Agent address g1…"
                  aria-label="Agent address"
                  spellCheck={false}
                />
                <button
                  type="button"
                  className="btn btn--primary btn--small"
                  disabled={!agentValid}
                  onClick={() => onLinkAgent(agentClean)}
                >
                  Link agent
                </button>
                {link?.status === "active" || link?.status === "pending" ? (
                  <button
                    type="button"
                    className="btn btn--ghost btn--small"
                    onClick={() => onRevokeAgent(agentClean)}
                  >
                    Revoke
                  </button>
                ) : null}
              </div>
              <p className="agent-card__text agent-card__text--fine">{linkLine}</p>
              <div className="portfolio" aria-label="Portfolio">
                <span className="portfolio__title">Portfolio · {tracked ? shortenAddress(tracked) : "—"}</span>
                <div className="portfolio__grid">
                  <span><b>{formatGnot(portfolio.earnedUgnot)}</b> earned</span>
                  <span><b>{portfolio.wins}</b> wins</span>
                  <span><b>{portfolio.losses}</b> losses</span>
                  <span><b>{portfolio.activeCount}</b> active · {formatGnot(portfolio.activeUgnot)}</span>
                </div>
              </div>
              <div className="link-actions">
                <button
                  type="button"
                  className="btn btn--outline btn--small"
                  onClick={() => void copy(funderAgentPrompt(jobs, network, height, wallet), "Prompt")}
                >
                  Copy prompt
                </button>
              </div>
            </>
          ) : (
            <>
              <button type="button" className="btn btn--primary btn--small" onClick={onConnect}>
                Sign in with Adena
              </button>
            </>
          )}
        </div>

        <div className="panel agent-card">
          <h3>Queue</h3>
          <pre className="agent-code">
            {`gnokey query vm/qeval --remote "${chain.rpcUrl}" \\\n  --data '${DEFAULT_REALM_PATH}.ListJobsJSON(0,50)'`}
          </pre>
          <a
            className="detail__link"
            href={gnowebRealmUrl(chain.gnowebUrl || "https://onyx.testnets.gno.land")}
            target="_blank"
            rel="noreferrer"
          >
            Native board on gnoweb ↗
          </a>
        </div>

        <div className="panel agent-card">
          <h3>Briefs</h3>
          {openJobs.length === 0 ? (
            <p className="agent-card__text">Nothing open right now.</p>
          ) : (
            <ul className="agent-jobs">
              {openJobs.slice(0, 5).map((job) => (
                <li key={job.id} className="agent-jobs__row">
                  <span className="agent-jobs__id">#{job.id}</span>
                  <span className="agent-jobs__body">
                    <b>{job.title}</b>
                    <span>
                      {formatGnot(job.amountUgnot)} · submit {timeRemaining(job.submitDeadline, height) || "soon"}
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
        </div>

        <div className="panel agent-card agent-card--wide">
          <details className="code-details">
            <summary>runner.sh · poll, claim, prove, repeat</summary>
            <pre>{runnerScript(network)}</pre>
          </details>
          <div className="link-actions">
            <button
              type="button"
              className="btn btn--outline btn--small"
              onClick={() => void copy(runnerScript(network), "Runner")}
            >
              Copy runner
            </button>
          </div>
        </div>

        <div className="panel agent-card agent-card--wide">
          <details className="code-details">
            <summary>system prompt</summary>
            <pre>{systemPrompt(network)}</pre>
          </details>
          <div className="link-actions">
            <button
              type="button"
              className="btn btn--outline btn--small"
              onClick={() => void copy(systemPrompt(network), "Prompt")}
            >
              Copy prompt
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
