import { useI18n } from "../i18n/useI18n";
import { gaitLabel } from "../lib/lookup";
import type { GaitPattern } from "../lib/schema";
import { TRAIL_VIEW, trailMarks, trailText } from "../lib/trail";

interface Props {
  pattern: GaitPattern;
  compact?: boolean;
}

/** Original schematic of a trail pattern. Colours come from currentColor, so it follows the theme. */
export function TrailDiagram({ pattern, compact = false }: Props) {
  const i18n = useI18n();
  const { width, height, midY } = TRAIL_VIEW;
  const label = i18n.t("trail.label", { pattern: i18n.t(`gait.${pattern}.inline`) });
  return (
    <figure className={compact ? "trail compact" : "trail"} data-testid={`trail-${pattern}`}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="trail-svg">
        <title>{label}</title>
        <line
          x1={8}
          y1={midY}
          x2={width - 22}
          y2={midY}
          stroke="currentColor"
          strokeOpacity={0.35}
          strokeWidth={1.5}
          strokeDasharray="5 5"
        />
        <path
          d={`M${width - 22} ${midY - 6} L${width - 10} ${midY} L${width - 22} ${midY + 6} Z`}
          fill="currentColor"
          fillOpacity={0.5}
        />
        {trailMarks(pattern).map((m, i) => (
          <ellipse key={i} cx={m.x} cy={m.y} rx={7} ry={5} fill="currentColor" fillOpacity={0.85} />
        ))}
      </svg>
      <figcaption>
        {compact
          ? gaitLabel(pattern, i18n)
          : `${trailText(pattern, i18n)} ${i18n.t("trail.captionSuffix")}`}
      </figcaption>
    </figure>
  );
}
