import type { GaitPattern } from "./schema";

/** One footprint mark in a teaching trail, in diagram units. */
export interface TrailMark {
  x: number;
  y: number;
  /** Which side of the line of travel the foot is on. */
  side: "left" | "right" | "centre";
  /** Index of the group the mark belongs to (groups of 4), otherwise its own index. */
  group: number;
}

export const TRAIL_VIEW = { width: 300, height: 90, midY: 45 } as const;

/**
 * Positions for a schematic trail, travelling left to right. These are teaching shapes, not to scale:
 * - straight-line: every print on the line of travel, evenly spaced (the fox's "schnüren").
 * - pairs: left and right prints sit either side of the line, staggered (a walking or trotting dog).
 * - groups-of-4: clusters of four with a long gap between clusters (a bounding hare or squirrel).
 */
export function trailMarks(pattern: GaitPattern): TrailMark[] {
  const { midY } = TRAIL_VIEW;
  if (pattern === "straight-line") {
    return Array.from({ length: 8 }, (_, i) => ({
      x: 24 + i * 34,
      y: midY,
      side: "centre",
      group: i,
    }));
  }
  if (pattern === "pairs") {
    return Array.from({ length: 8 }, (_, i) => {
      const left = i % 2 === 0;
      return {
        x: 24 + i * 34,
        y: left ? midY - 14 : midY + 14,
        side: left ? "left" : "right",
        group: i,
      };
    });
  }
  // Groups of four: two smaller prints behind, two larger ahead, then a long gap.
  const marks: TrailMark[] = [];
  for (let g = 0; g < 3; g++) {
    const x0 = 22 + g * 100;
    marks.push(
      { x: x0, y: midY - 6, side: "left", group: g },
      { x: x0 + 14, y: midY + 6, side: "right", group: g },
      { x: x0 + 38, y: midY - 16, side: "left", group: g },
      { x: x0 + 38, y: midY + 16, side: "right", group: g },
    );
  }
  return marks;
}

export const TRAIL_TEXT: Record<GaitPattern, string> = {
  "straight-line": "Straight line: each print lands on one line of travel, like beads on a string.",
  pairs:
    "Staggered pairs: left and right prints sit either side of the line, offset from each other.",
  "groups-of-4": "Groups of 4: four prints close together, then a long gap to the next group.",
};
