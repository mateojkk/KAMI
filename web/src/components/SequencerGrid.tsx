interface SequencerGridProps {
  leadMask: number;
  bassMask: number;
  activeStep?: number;
  readonly?: boolean;
  onToggleLead?: (step: number) => void;
  onToggleBass?: (step: number) => void;
}

const STEPS = Array.from({ length: 16 }, (_, index) => index);

export function SequencerGrid({
  leadMask,
  bassMask,
  activeStep = -1,
  readonly = false,
  onToggleLead,
  onToggleBass,
}: SequencerGridProps) {
  return (
    <div className="sequencer" aria-label="16-step sequencer">
      <div className="sequencer__row">
        <span className="sequencer__label">Lead</span>
        <div className="sequencer__cells">
          {STEPS.map((step) => {
            const on = (leadMask & (1 << step)) !== 0;
            const current = activeStep === step;
            return (
              <button
                key={step}
                type="button"
                className={[
                  "sequencer__cell",
                  on ? "is-lead" : "",
                  current ? "is-current" : "",
                  step % 4 === 0 ? "is-beat" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                disabled={readonly}
                aria-pressed={on}
                aria-label={`Lead step ${step + 1}${on ? ", on" : ", off"}`}
                onClick={() => onToggleLead?.(step)}
              />
            );
          })}
        </div>
      </div>

      <div className="sequencer__row">
        <span className="sequencer__label">Bass</span>
        <div className="sequencer__cells">
          {STEPS.map((step) => {
            const on = (bassMask & (1 << step)) !== 0;
            const current = activeStep === step;
            return (
              <button
                key={step}
                type="button"
                className={[
                  "sequencer__cell",
                  on ? "is-bass" : "",
                  current ? "is-current" : "",
                  step % 4 === 0 ? "is-beat" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                disabled={readonly}
                aria-pressed={on}
                aria-label={`Bass step ${step + 1}${on ? ", on" : ", off"}`}
                onClick={() => onToggleBass?.(step)}
              />
            );
          })}
        </div>
      </div>

      <div className="sequencer__numbers" aria-hidden="true">
        <span />
        <div>
          {STEPS.map((step) => (
            <span key={step} className={step % 4 === 0 ? "is-beat" : ""}>
              {step + 1}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
