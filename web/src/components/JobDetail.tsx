import { useState } from "react";
import {
  blocksRemaining,
  formatGnot,
  shortenAddress,
  validateJobText,
} from "../lib/format";
import {
  DEFAULT_REALM_PATH,
  buildGnokeyCallCmd,
  gnowebJobUrl,
  type NetworkPreset,
} from "../lib/gno";
import type { JobRecord } from "../types/payhold";
import { stateClass } from "./JobRow";

interface JobDetailProps {
  job: JobRecord;
  wallet: string;
  arbiter: string;
  busy: boolean;
  readOnly: boolean;
  height: number | null;
  network: NetworkPreset;
  gnowebUrl: string;
  onClaim: (id: number) => void;
  onSubmit: (id: number, proof: string) => void;
  onApprove: (id: number) => void;
  onReject: (id: number) => void;
  onAcceptRefund: (id: number) => void;
  onResolve: (id: number, bps: number) => void;
  onSettle: (id: number) => void;
  onCancel: (id: number) => void;
  onNotice: (message: string) => void;
}

const STEPS = ["Created", "In escrow", "Work submitted", "Settled"] as const;

function stepIndex(state: string): number {
  switch (state) {
    case "OPEN":
    case "FUNDED":
      return 1;
    case "SUBMITTED":
    case "DISPUTED":
      return 2;
    case "RELEASED":
    case "REFUNDED":
    case "EXPIRED":
    case "CANCELLED":
      return 3;
    default:
      return 0;
  }
}

export function JobDetail({
  job,
  wallet,
  arbiter,
  busy,
  readOnly,
  height,
  network,
  gnowebUrl,
  onClaim,
  onSubmit,
  onApprove,
  onReject,
  onAcceptRefund,
  onResolve,
  onSettle,
  onCancel,
  onNotice,
}: JobDetailProps) {
  const [proof, setProof] = useState("");
  const [shareBps, setShareBps] = useState(5000);
  const proofError = proof.trim() === "" ? null : validateJobText(proof, "Proof");

  const isPoster = wallet !== "" && wallet === job.poster;
  const isWorker = wallet !== "" && wallet === job.worker;
  const isArbiter = wallet !== "" && wallet === arbiter;
  const connected = wallet !== "";
  const canAct = !readOnly && connected && !busy;
  const currentStep = stepIndex(job.state);
  const expired =
    height !== null &&
    ((job.state === "OPEN" || job.state === "FUNDED") && height > job.submitDeadline ||
      (job.state === "SUBMITTED" && height >= job.reviewDeadline));
  const reviewDeadlinePassed =
    height !== null && job.state === "SUBMITTED" && height >= job.reviewDeadline;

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

  return (
    <aside className="job-detail panel" aria-label={`Job #${job.id} details`}>
      <div className="job-detail__head">
        <div>
          <span className="job-detail__index">JOB / #{job.id}</span>
          <h3 className="job-detail__title">{job.title}</h3>
        </div>
        <span className={`status-chip ${stateClass(job.state)}`}>{job.state}</span>
      </div>

      <p className="job-detail__amount">
        {formatGnot(job.amountUgnot)}
        <span>held in escrow</span>
      </p>

      {job.description ? <p className="job-detail__desc">{job.description}</p> : null}

      <ol className="job-steps" aria-label="Job lifecycle">
        {STEPS.map((label, i) => (
          <li key={label} className={i <= currentStep ? "is-done" : ""}>
            <span aria-hidden="true">{i < currentStep ? "✓" : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      <dl className="job-detail__fields">
        <div>
          <dt>POSTER</dt>
          <dd title={job.poster}>{shortenAddress(job.poster)}</dd>
        </div>
        <div>
          <dt>WORKER</dt>
          <dd title={job.worker}>{job.worker ? shortenAddress(job.worker) : "Not claimed yet"}</dd>
        </div>
        <div>
          <dt>SUBMIT BY</dt>
          <dd>
            block {job.submitDeadline.toLocaleString()}
            {(() => {
              const left = blocksRemaining(job.submitDeadline, height);
              return left ? ` · ${left}` : "";
            })()}
          </dd>
        </div>
        <div>
          <dt>REVIEW BY</dt>
          <dd>
            {job.reviewDeadline > 0
              ? `block ${job.reviewDeadline.toLocaleString()}${(() => {
                  const left = blocksRemaining(job.reviewDeadline, height);
                  return left ? ` · ${left}` : "";
                })()}`
              : "after submission"}
          </dd>
        </div>
      </dl>

      {job.proof ? (
        <div className="job-detail__proof">
          <span>PROOF OF WORK</span>
          <p>{job.proof}</p>
        </div>
      ) : null}

      <div className="job-detail__actions">
        {job.state === "OPEN" && !isPoster ? (
          <button type="button" className="btn btn--primary btn--full" disabled={!canAct} onClick={() => onClaim(job.id)}>
            Claim this bounty
          </button>
        ) : null}

        {job.state === "OPEN" && isPoster ? (
          <button type="button" className="btn btn--outline btn--full" disabled={!canAct} onClick={() => onCancel(job.id)}>
            Cancel and refund me
          </button>
        ) : null}

        {job.state === "FUNDED" && isWorker ? (
          <div className="job-detail__submit">
            <label className="field">
              <span className="field__label">PROOF OF WORK</span>
              <input
                value={proof}
                onChange={(event) => setProof(event.target.value)}
                placeholder="Link to PR, files, draft…"
                aria-label="Proof of work"
              />
              {proofError ? <span className="field__error">{proofError}</span> : null}
            </label>
            <button
              type="button"
              className="btn btn--primary btn--full"
              disabled={!canAct || proof.trim() === "" || proofError !== null}
              onClick={() => onSubmit(job.id, proof.trim())}
            >
              Submit work
            </button>
          </div>
        ) : null}

        {job.state === "SUBMITTED" && isPoster && !reviewDeadlinePassed ? (
          <>
            <button type="button" className="btn btn--primary btn--full" disabled={!canAct} onClick={() => onApprove(job.id)}>
              Approve &amp; release {formatGnot(job.amountUgnot)}
            </button>
            <button type="button" className="btn btn--outline btn--full" disabled={!canAct} onClick={() => onReject(job.id)}>
              Reject &amp; dispute
            </button>
          </>
        ) : null}

        {job.state === "DISPUTED" && isWorker ? (
          <button type="button" className="btn btn--outline btn--full" disabled={!canAct} onClick={() => onAcceptRefund(job.id)}>
            Concede and refund the poster
          </button>
        ) : null}

        {job.state === "DISPUTED" && isArbiter ? (
          <div className="job-detail__resolve">
            <div className="range-field__head">
              <span>WORKER SHARE</span>
              <b>{Math.round(shareBps / 100)}%</b>
            </div>
            <input
              type="range"
              min={0}
              max={10000}
              step={100}
              value={shareBps}
              onChange={(event) => setShareBps(Number(event.target.value))}
              aria-label="Worker share percent"
            />
            <button
              type="button"
              className="btn btn--primary btn--full"
              disabled={!canAct}
              onClick={() => onResolve(job.id, shareBps)}
            >
              Resolve dispute
            </button>
          </div>
        ) : null}

        {expired ? (
          <button type="button" className="btn btn--dark btn--full" disabled={!canAct} onClick={() => onSettle(job.id)}>
            {job.state === "SUBMITTED" ? "Auto-release to worker (deadline passed)" : "Expire & refund poster"}
          </button>
        ) : null}

        {readOnly ? <p className="job-detail__note">Offline preview is read-only. Switch to Onyx to act.</p> : null}
        {!readOnly && !connected ? <p className="job-detail__note">Connect Adena to act on this job.</p> : null}
        {job.state === "DISPUTED" && !isArbiter && !isWorker ? (
          <p className="job-detail__note">
            In dispute. Arbiter <span title={arbiter}>{shortenAddress(arbiter)}</span> decides the split.
          </p>
        ) : null}
        {job.state === "RELEASED" ? (
          <p className="job-detail__note">
            Settled. The worker received {(job.workerShareBps / 100).toFixed(0)}% of the escrow.
          </p>
        ) : null}
      </div>

      <details className="job-detail__cmd">
        <summary>gnokey command</summary>
        <pre>{cmd("GetJobJSON", [String(job.id)])}</pre>
        <button type="button" className="btn btn--ghost btn--tiny" onClick={() => void copy(cmd("GetJobJSON", [String(job.id)]), "Command")}>
          Copy
        </button>
      </details>

      {gnowebUrl ? (
        <a className="job-detail__link" href={gnowebJobUrl(gnowebUrl, job.id)} target="_blank" rel="noreferrer">
          Open on gnoweb ↗
        </a>
      ) : null}
    </aside>
  );
}
