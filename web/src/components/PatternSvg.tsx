import { useMemo } from "react";
import { buildEmblemGeometry } from "../engine/emblem";
import type { Patch } from "../types/pattern";

interface PatternSvgProps {
  patch: Patch;
  generation?: number;
  activeStep?: number;
  pulse?: boolean;
  size?: number;
  className?: string;
  title?: string;
}

/**
 * Renders the same integer geometry as `RenderCanvas` in svg.gno.
 * The optional activeStep/pulse only decorate the live preview; the base
 * artwork is byte-for-byte the on-chain composition.
 */
export function PatternSvg({
  patch,
  generation = 1,
  activeStep = -1,
  pulse = false,
  size = 360,
  className = "",
  title,
}: PatternSvgProps) {
  const geometry = useMemo(
    () => buildEmblemGeometry(patch, generation),
    [patch, generation],
  );
  const { palette, facets, dots } = geometry;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 400 400"
      className={`emblem ${className}`.trim()}
      role="img"
      aria-label={title ?? `Emblem Pattern, ${patch.symmetry}-fold, generation ${generation}`}
    >
      {title ? <title>{title}</title> : null}

      <rect x={0} y={0} width={400} height={400} fill={palette.bg} />
      <rect
        x={14}
        y={14}
        width={372}
        height={372}
        fill="none"
        stroke={palette.frame}
        strokeWidth={2}
      />
      <circle
        cx={200}
        cy={200}
        r={152}
        fill="none"
        stroke={palette.frame}
        strokeWidth={1}
        opacity={0.7}
      />

      {dots.map((dot) => {
        const current = activeStep === dot.step;
        return (
          <g key={dot.step}>
            {current ? (
              <circle
                cx={dot.x}
                cy={dot.y}
                r={dot.r + 5}
                fill="none"
                stroke={palette.accent}
                strokeWidth={1.5}
                opacity={0.85}
              />
            ) : null}
            <circle
              cx={dot.x}
              cy={dot.y}
              r={current ? dot.r + 2 : dot.r}
              fill={current ? palette.accent : dot.fill}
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
        {facets.map((facet) => (
          <g key={`${facet.layer}-${facet.index}`}>
            <polygon
              points={facet.leftPoints}
              fill={facet.leftColor}
              stroke={palette.ink}
              strokeWidth={1}
              opacity={0.94}
            />
            <polygon
              points={facet.rightPoints}
              fill={facet.rightColor}
              stroke={palette.ink}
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
        fill={palette.accent}
        stroke={palette.ink}
        strokeWidth={1}
        style={{ transition: "r 110ms ease-out" }}
      />
      <circle cx={200} cy={200} r={6} fill={palette.light} />

      <text
        x={374}
        y={376}
        fill={palette.ink}
        textAnchor="end"
        style={{ font: "600 10px monospace", opacity: 0.75 }}
      >
        GEN {generation}
      </text>
    </svg>
  );
}
