import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { LANG_KEY } from "../i18n/lang";
import { parseCatalogue } from "../lib/schema";
import { AnimalCard } from "../screens/AnimalCard";

const files: Record<string, string> = {
  "animals.json": readFileSync(resolve("public/animals.json"), "utf8"),
  "animals.de.json": readFileSync(resolve("public/animals.de.json"), "utf8"),
};
const catalogue = parseCatalogue(JSON.parse(files["animals.json"] ?? "{}"));

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const body = files[String(url).split("/").pop() ?? ""];
      return body === undefined ? new Response("no", { status: 404 }) : new Response(body);
    }),
  );
});

function card(animalId: string, levelId: "beginner" | "advanced" = "advanced") {
  return (
    <AnimalCard
      catalogue={catalogue}
      animalId={animalId}
      levelId={levelId}
      onBack={() => undefined}
      onOpenAnimal={() => undefined}
    />
  );
}
const select = () => screen.getByRole("combobox", { name: "Compare side by side" });
const rowNames = (table: HTMLElement) =>
  within(table)
    .getAllByRole("rowheader")
    .map((h) => h.textContent);

describe("TT-31 compare an animal with a lookalike", () => {
  it("starts with no comparison and hides the table again when cleared", async () => {
    const user = userEvent.setup();
    render(card("domestic-dog"));
    expect(select()).toHaveValue("");
    expect(
      within(select())
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["No comparison", "Grey wolf", "Red fox"]);
    expect(screen.queryByRole("table")).toBeNull();
    await user.selectOptions(select(), "red-fox");
    expect(
      screen.getByRole("table", { name: "Comparison: Domestic dog / Red fox" }),
    ).toBeInTheDocument();
    await user.selectOptions(select(), "");
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows the advanced rows for both animals", async () => {
    const user = userEvent.setup();
    render(card("domestic-dog"));
    await user.selectOptions(select(), "grey-wolf");
    const table = screen.getByRole("table");
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((h) => h.textContent),
    ).toEqual(["Feature", "Domestic dog", "Grey wolf"]);
    expect(rowNames(table)).toEqual(["Track diagram", "Toes", "Claw marks", "Width", "Gait"]);
    expect(within(table).getAllByRole("img")).toHaveLength(2);
    expect(table.querySelectorAll(".diagram.compact")).toHaveLength(2);
    const wolf = catalogue.animals.find((a) => a.id === "grey-wolf")!;
    expect(table).toHaveTextContent(wolf.widthCm.min + "–" + wolf.widthCm.max + " cm");
  });

  it("shows only the simple rows in beginner level", async () => {
    const user = userEvent.setup();
    render(card("roe-deer", "beginner"));
    await user.selectOptions(select(), "wild-boar");
    const table = screen.getByRole("table");
    expect(rowNames(table)).toEqual(["Track diagram", "Toes or marks", "Claw marks"]);
    expect(within(table).getAllByText("Usually two hoof marks.")).toHaveLength(2);
    expect(within(table).getAllByText("These are hooves, not a paw.")).toHaveLength(2);
  });

  it("hides the select when no lookalike is in the current level", () => {
    render(card("domestic-dog", "beginner"));
    expect(screen.queryByRole("combobox", { name: "Compare side by side" })).toBeNull();
  });

  it("resets when another animal opens, even when returning to the first", async () => {
    const user = userEvent.setup();
    const view = render(card("red-fox"));
    await user.selectOptions(select(), "domestic-dog");
    expect(screen.getByRole("table")).toBeInTheDocument();
    view.rerender(card("domestic-cat"));
    expect(select()).toHaveValue("");
    expect(screen.queryByRole("table")).toBeNull();
    view.rerender(card("red-fox"));
    expect(select()).toHaveValue("");
  });

  it.each(["en", "de"] as const)(
    "works in the full app in %s without changing saved data",
    async (lang) => {
      localStorage.setItem(
        "track-trainer.prefs",
        JSON.stringify({
          version: 1,
          theme: "gloss",
          scheme: "dark",
          motion: "static",
          level: "advanced",
        }),
      );
      localStorage.setItem(LANG_KEY, lang);
      window.location.hash = "#/animals/red-fox";
      const user = userEvent.setup();
      render(<App />);
      const label = lang === "de" ? "Nebeneinander vergleichen" : "Compare side by side";
      const box = await screen.findByRole("combobox", { name: label });
      if (lang === "de") {
        await waitFor(() =>
          expect(
            within(screen.getByRole("combobox", { name: label })).getByRole("option", {
              name: /hund/i,
            }),
          ).toBeInTheDocument(),
        );
      }
      const before = { ...localStorage };
      await user.selectOptions(screen.getByRole("combobox", { name: label }), "domestic-dog");
      const table = screen.getByRole("table");
      if (lang === "de") {
        expect(within(box).getAllByRole("option")[0]).toHaveTextContent("Kein Vergleich");
        expect(rowNames(table)).toEqual([
          "Spurskizze",
          "Zehen",
          "Krallenspuren",
          "Breite",
          "Gangart",
        ]);
      }
      expect({ ...localStorage }).toEqual(before);

      const buttons = screen
        .getAllByRole("button")
        .filter((b) => b.closest("ul.row.wrap") !== null);
      expect(buttons.length).toBeGreaterThan(0);
      await user.click(buttons[0]!);
      await waitFor(() => expect(window.location.hash).toBe("#/animals/domestic-dog"));
      await waitFor(() => expect(screen.getByRole("combobox", { name: label })).toHaveValue(""));
      expect(screen.queryByRole("table")).toBeNull();

      await user.selectOptions(screen.getByRole("combobox", { name: label }), "red-fox");
      cleanup();
      render(<App />);
      expect(await screen.findByRole("combobox", { name: label })).toHaveValue("");
      expect(screen.queryByRole("table")).toBeNull();
    },
  );
});
