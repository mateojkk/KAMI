import React, { useMemo } from "react";
import { buildOrigamiGeometry } from "../engine/origami";
import { Patch } from "../types/kami";

interface OrigamiSvgProps {
  patch: Patch;
  generation?: number;
  activeStep?: number;
  pulse?: boolean;
  size?: number;
  className?: string;
}

export const OrigamiSvg: React.FC<OrigamiSvgProps> = ({
  patch,
  generation = 1,
  activeStep = -1,
  pulse = false,
  size = 360,
  className = "",
}) => {
  const geo = useMemo(() => buildOrigamiGeometry(patch, generation), [patch, generation]);
  const { palette: pal, facets, dots } = geo;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 400 400"
      className={`kami-svg ${className}`}
      role="img"
      aria-label={`Origami ${patch.symmetry}-fold Gen ${generation}`}
    >
      <rect x={0} y={0} width={400} height={400} fill={pal.bg} rx={12} />
      <rect
        x={14}
        y={14}
        width={372}
        height={372}
        fill="none"
        stroke={pal.frame}
        strokeWidth={2}
        rx={6}
      />
      <circle
        cx={200}
        cy={200}
        r={152}
        fill="none"
        stroke={pal.frame}
        strokeWidth={1}
        opacity={0.7}
      />

      {dots.map((dot) => {
        const isCurrent = activeStep === dot.step;
        return (
          <g key={dot.step}>
            {isCurrent && (
              <circle
                cx={dot.x}
                cy={dot.y}
                r={dot.r + 5}
                fill="none"
                stroke={pal.accent}
                strokeWidth={1.5}
                opacity={0.85}
              />
            )}
            <circle
              cx={dot.x}
              cy={dot.y}
              r={isCurrent ? dot.r + 2 : dot.r}
              fill={isCurrent ? pal.accent : dot.fill}
            />
          </g>
        );
      })}

      <g
        style={{
          transformOrigin: "200px 200px",
          transform: pulse ? "scale(1.035)" : "scale(1)",
          transition: "transform 110ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {facets.map((f, idx) => (
          <g key={idx}>
            <polygon
              points={f.leftPoints}
              fill={f.leftColor}
              stroke={pal.ink}
              strokeWidth={1}
              opacity={0.94}
            />
            <polygon
              points={f.rightPoints}
              fill={f.rightColor}
              stroke={pal.ink}
              strokeWidth={1}
              opacity={0.94}
            />
          </g>
        ))}
      </g>

      <circle
        cx={200}
        cy={200}
        r={pulse ? 19 : 16}
        fill={pal.accent}
        stroke={pal.ink}
        strokeWidth={1}
        style={{ transition: "r 110ms ease-out" }}
      />
      <circle cx={200} cy={200} r={6} fill={pal.light} />

      <text
        x={374}
        y={376}
        fill={pal.ink}
        style={{
          font: "600 10px monospace",
          textAnchor: "end",
          opacity: 0.75,
        }}
      >
        GEN {generation}
      </text>
    </svg>
  );
};
