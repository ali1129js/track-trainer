import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TrailDiagram } from "../components/TrailDiagram";
import { parseCatalogue, GAIT_PATTERNS } from "../lib/schema";
import { TRAIL_VIEW, trailMarks } from "../lib/trail";
import { AnimalCard } from "../screens/AnimalCard";
import { Lookup } from "../screens/Lookup";

const catalogue = parseCatalogue(JSON.parse(readFileSync(resolve("public/animals.json"), "utf8")));

describe("trail geometry", () => {
  it("puts every straight-line print on the line of travel", () => {
    const marks = trailMarks("straight-line");
    expect(marks.length).toBeGreaterThanOrEqual(6);
    expect(new Set(marks.map((m) => m.y)).size).toBe(1);
    expect(marks.every((m) => m.side === "centre")).toBe(true);
  });

  it("alternates staggered pairs left and right of the line", () => {
    const marks = trailMarks("pairs");
    marks.forEach((m, i) => expect(m.side).toBe(i % 2 === 0 ? "left" : "right"));
    for (let i = 1; i < marks.length; i++) {
      expect(marks[i]!.x).toBeGreaterThan(marks[i - 1]!.x);
    }
  });

  it("builds groups of exactly four with a longer gap between groups than inside them", () => {
    const marks = trailMarks("groups-of-4");
    const groups = new Map<number, number[]>();
    for (const m of marks) groups.set(m.group, [...(groups.get(m.group) ?? []), m.x]);
    expect([...groups.values()].every((xs) => xs.length === 4)).toBe(true);
    const spans = [...groups.values()].map((xs) => [Math.min(...xs), Math.max(...xs)] as const);
    const inside = Math.max(...spans.map(([a, b]) => b - a));
    const gap = spans[1]![0] - spans[0]![1];
    expect(gap).toBeGreaterThan(inside);
  });

  it("keeps every mark inside the drawing, so nothing is cropped at 390 px", () => {
    for (const pattern of GAIT_PATTERNS) {
      for (const m of trailMarks(pattern)) {
        expect(m.x - 7).toBeGreaterThanOrEqual(0);
        expect(m.x + 7).toBeLessThanOrEqual(TRAIL_VIEW.width - 22);
        expect(m.y - 5).toBeGreaterThanOrEqual(0);
        expect(m.y + 5).toBeLessThanOrEqual(TRAIL_VIEW.height);
      }
    }
  });
});

describe("TrailDiagram", () => {
  it("is a labelled image drawn only in currentColor and says it is not to scale", () => {
    const { container } = render(<TrailDiagram pattern="pairs" />);
    expect(screen.getByRole("img", { name: "Trail pattern: staggered pairs" })).toBeInTheDocument();
    expect(screen.getByText(/not to scale/)).toBeInTheDocument();
    const colours = [...container.querySelectorAll("[fill],[stroke]")].flatMap((el) =>
      ["fill", "stroke"].map((a) => el.getAttribute(a)).filter((v): v is string => v !== null),
    );
    expect(colours.length).toBeGreaterThan(0);
    expect(colours.every((c) => c === "currentColor")).toBe(true);
  });

  it("shows the typical trail on an Advanced card, next to the fox trail photo", () => {
    render(
      <AnimalCard
        catalogue={catalogue}
        animalId="red-fox"
        levelId="advanced"
        onBack={() => undefined}
        onOpenAnimal={() => undefined}
      />,
    );
    const pair = screen.getByTestId("trail-straight-line").parentElement as HTMLElement;
    expect(pair).toHaveClass("trail-pair");
    expect(within(pair).getByRole("img", { name: /fox trail|schn/i })).toBeInTheDocument();
  });

  it("keeps the Beginner card simple, without a trail diagram", () => {
    render(
      <AnimalCard
        catalogue={catalogue}
        animalId="domestic-dog"
        levelId="beginner"
        onBack={() => undefined}
        onOpenAnimal={() => undefined}
      />,
    );
    expect(screen.queryByTestId("trail-pairs")).toBeNull();
  });

  it("offers all three patterns as help in the Advanced lookup", async () => {
    const user = userEvent.setup();
    render(
      <Lookup
        catalogue={catalogue}
        levelId="advanced"
        onHome={() => undefined}
        onOpenAnimal={() => undefined}
      />,
    );
    await user.click(screen.getByText("What do the three patterns look like?"));
    for (const p of GAIT_PATTERNS) expect(screen.getByTestId(`trail-${p}`)).toBeInTheDocument();
  });
});
