import { JobDetail } from "../components/JobDetail";
import type { NetworkPreset } from "../lib/gno";
import type { JobRecord } from "../types/payhold";

interface JobViewProps {
  job: JobRecord | null;
  jobId: number | null;
  loading: boolean;
  error: string;
  onRetry: () => void;
  wallet: string;
  arbiter: string;
  busy: boolean;
  readOnly: boolean;
  height: number | null;
  network: NetworkPreset;
  gnowebUrl: string;
  onBack: () => void;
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

export function JobView(props: JobViewProps) {
  const { job, jobId, loading, error, onBack, onRetry } = props;

  return (
    <section className="section job-page">
      <button type="button" className="link-button job-page__back" onClick={onBack}>
        ← Back to the board
      </button>

      {job ? (
        <JobDetail
          job={job}
          wallet={props.wallet}
          arbiter={props.arbiter}
          busy={props.busy}
          readOnly={props.readOnly}
          height={props.height}
          network={props.network}
          gnowebUrl={props.gnowebUrl}
          onClaim={props.onClaim}
          onSubmit={props.onSubmit}
          onApprove={props.onApprove}
          onReject={props.onReject}
          onAcceptRefund={props.onAcceptRefund}
          onResolve={props.onResolve}
          onSettle={props.onSettle}
          onCancel={props.onCancel}
          onNotice={props.onNotice}
        />
      ) : (
        <div className="empty">
          <span className="empty__mark">◆</span>
          <h3>
            {error ? "The chain is not answering." : loading ? "Loading job…" : "Job not found."}
          </h3>
          <p>
            {error
              ? error
              : loading
                ? jobId !== null
                  ? `Reading job #${jobId} from the realm.`
                  : "Reading the board."
                : "It may have been cancelled, or the link points at a job that does not exist."}
          </p>
          <div className="empty__actions">
            {error ? (
              <button type="button" className="btn btn--primary" onClick={onRetry}>
                Try again
              </button>
            ) : null}
            <button type="button" className={`btn ${error ? "btn--outline" : "btn--primary"}`} onClick={onBack}>
              Back to the board
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
