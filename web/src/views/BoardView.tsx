import { useEffect, useMemo, useState } from "react";
import { JobRow } from "../components/JobRow";
import { chainNetwork, portfolioFor, type AgentLinkInfo } from "../lib/agent";
import { formatGnot, shortenAddress, timeRemaining } from "../lib/format";
import { DEFAULT_REALM_PATH, queryEval, type NetworkPreset } from "../lib/gno";
import type { JobRecord } from "../types/payhold";
import type { View } from "../types/ui";

interface BoardViewProps {
  jobs: JobRecord[];
  height: number | null;
  error: string;
  wallet: string;
  network: NetworkPreset;
  onOpen: (id: number) => void;
  onNavigate: (view: View) => void;
  onRefresh: () => Promise<JobRecord[]>;
  onLinkAgent: (agent: string) => void;
  onRevokeAgent: (agent: string) => void;
}

const AGENT_ADDR = /^g1[0-9a-z]{38}$/;

type Filter = "all" | "open" | "progress" | "review" | "disputed" | "settled";

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "open", label: "Open bounties" },
  { id: "progress", label: "In progress" },
  { id: "review", label: "Awaiting approval" },
  { id: "disputed", label: "Disputed" },
  { id: "settled", label: "Settled" },
] as const;

function matches(filter: Filter, job: JobRecord): boolean {
  switch (filter) {
    case "open":
      return job.state === "OPEN";
    case "progress":
      return job.state === "FUNDED";
    case "review":
      return job.state === "SUBMITTED";
    case "disputed":
      return job.state === "DISPUTED";
    case "settled":
      return ["RELEASED", "REFUNDED", "EXPIRED", "CANCELLED"].includes(job.state);
    case "all":
      return job.state !== "CANCELLED";
    default:
      return true;
  }
}

export function BoardView(props: BoardViewProps) {
  const { jobs, height, error, wallet, network, onOpen, onNavigate, onRefresh, onLinkAgent, onRevokeAgent } = props;
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [agentAddr, setAgentAddr] = useState("");
  const [link, setLink] = useState<AgentLinkInfo | null>(null);

  const agentClean = agentAddr.trim();
  const agentValid = AGENT_ADDR.test(agentClean) && agentClean !== wallet;
  const tracked = agentValid ? agentClean : wallet;
  const portfolio = portfolioFor(jobs, tracked);

  useEffect(() => {
    if (!wallet || !agentValid) {
      setLink(null);
      return;
    }
    let live = true;
    const chain = chainNetwork(network);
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
  }, [wallet, agentClean, agentValid, network]);

  const linkLine = !agentClean
    ? "Paste your agent's address to link it."
    : !agentValid
      ? "Enter a full agent address. It cannot be your own."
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


  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter(
      (job) =>
        matches(filter, job) &&
        (q === "" || job.title.toLowerCase().includes(q) || job.description.toLowerCase().includes(q)),
    );
  }, [jobs, filter, query]);

  return (
    <section className="section board-section">
      <div className="section-heading">
        <div>
        </div>
        <div className="section-heading__actions">
          <button type="button" className="btn btn--outline" onClick={() => void onRefresh()}>Refresh ↻</button>
          <button type="button" className="btn btn--primary btn--small" onClick={() => onNavigate("create")}>New job</button>
        </div>
      </div>

      <div className="board-toolbar">
        <div className="board-filters" role="tablist" aria-label="Filter jobs">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={filter === f.id ? "is-active" : ""}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          className="board-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search jobs…"
          aria-label="Search jobs"
        />
      </div>

      {wallet ? (
        <div className="panel agent-strip">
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
            <button type="button" className="btn btn--ghost btn--small" onClick={() => onRevokeAgent(agentClean)}>
              Revoke
            </button>
          ) : null}
          <span className="agent-strip__status">{linkLine}</span>
          <span className="agent-strip__portfolio">
            {tracked ? shortenAddress(tracked) : "—"} · <b>{formatGnot(portfolio.earnedUgnot)}</b> earned ·{" "}
            <b>{portfolio.wins}</b> wins · <b>{portfolio.losses}</b> losses · <b>{portfolio.activeCount}</b> active
          </span>
        </div>
      ) : null}

      <div className="job-list">
        {visible.length === 0 ? (
          <div className="empty">
            <span className="empty__mark">◆</span>
            <h3>{error ? "The chain is not answering." : "No jobs here."}</h3>
            <p>{error ? error : "Post the first job in this category. It takes a minute."}</p>
            <div className="empty__actions">
              {error ? (
                <button type="button" className="btn btn--primary" onClick={() => void onRefresh()}>Try again</button>
              ) : (
                <button type="button" className="btn btn--primary" onClick={() => onNavigate("create")}>Post a job</button>
              )}
            </div>
          </div>
        ) : (
          visible.map((job) => (
            <JobRow key={job.id} job={job} height={height} onSelect={onOpen} />
          ))
        )}
      </div>
    </section>
  );
}
