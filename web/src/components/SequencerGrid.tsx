import React from "react";

interface SequencerGridProps {
  leadMask: number;
  bassMask: number;
  activeStep: number;
  readonly?: boolean;
  onToggleLead?: (step: number) => void;
  onToggleBass?: (step: number) => void;
}

export const SequencerGrid: React.FC<SequencerGridProps> = ({
  leadMask,
  bassMask,
  activeStep,
  readonly = false,
  onToggleLead,
  onToggleBass,
}) => {
  const steps = Array.from({ length: 16 }, (_, i) => i);

  return (
    <div className="seq-grid">
      <div className="seq-row">
        <span className="seq-label">LEAD</span>
        <div className="seq-cells">
          {steps.map((step) => {
            const on = (leadMask & (1 << step)) !== 0;
            const current = activeStep === step;
            return (
              <button
                key={step}
                type="button"
                disabled={readonly}
                onClick={() => onToggleLead?.(step)}
                className={`seq-cell ${on ? "on-lead" : ""} ${current ? "is-now" : ""} ${step % 4 === 0 ? "is-beat" : ""}`}
                title={`Lead Step ${step + 1}`}
              />
            );
          })}
        </div>
      </div>

      <div className="seq-row">
        <span className="seq-label">BASS</span>
        <div className="seq-cells">
          {steps.map((step) => {
            const on = (bassMask & (1 << step)) !== 0;
            const current = activeStep === step;
            return (
              <button
                key={step}
                type="button"
                disabled={readonly}
                onClick={() => onToggleBass?.(step)}
                className={`seq-cell ${on ? "on-bass" : ""} ${current ? "is-now" : ""} ${step % 4 === 0 ? "is-beat" : ""}`}
                title={`Bass Step ${step + 1}`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
