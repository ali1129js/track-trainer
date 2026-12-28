import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { LANG_KEY } from "../i18n/lang";
import { quizForLevel } from "../lib/levels";
import { PROGRESS_KEY } from "../lib/progress";
import { parseCatalogue } from "../lib/schema";

const files: Record<string, string> = {
  "animals.json": readFileSync(resolve("public/animals.json"), "utf8"),
  "animals.de.json": readFileSync(resolve("public/animals.de.json"), "utf8"),
};

const catalogue = parseCatalogue(JSON.parse(files["animals.json"] ?? "{}"));
const beginner = quizForLevel(catalogue, "beginner");

function mockFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const name = String(url).split("/").pop() ?? "";
      const body = files[name];
      return body === undefined ? new Response("no", { status: 404 }) : new Response(body);
    }),
  );
}

function setUp(lang: "en" | "de") {
  localStorage.setItem(
    "track-trainer.prefs",
    JSON.stringify({
      version: 1,
      theme: "gloss",
      scheme: "dark",
      motion: "static",
      level: "beginner",
    }),
  );
  localStorage.setItem(LANG_KEY, lang);
  window.location.hash = "#/quiz";
}

beforeEach(() => {
  localStorage.clear();
  mockFetch();
});

function choiceName(id: string, lang: "en" | "de"): string {
  const animal = catalogue.animals.find((a) => a.id === id);
  if (!animal) return id;
  if (lang === "en") return animal.commonName;
  const overlay = (
    JSON.parse(files["animals.de.json"] ?? "{}") as { animals?: Record<string, { name?: string }> }
  ).animals?.[id];
  return overlay?.name ?? animal.germanName;
}

async function answerCurrent(
  user: ReturnType<typeof userEvent.setup>,
  animalId: string,
  lang: "en" | "de",
) {
  const want = choiceName(animalId, lang);
  const buttons = Array.from(document.querySelectorAll<HTMLElement>("fieldset.choices button"));
  const target = buttons.find((b) => b.querySelector(".choice-name")?.textContent === want);
  if (!target) throw new Error("no choice for " + want);
  await user.click(target);
  await screen.findByTestId("quiz-explain");
  await user.keyboard("{Enter}");
}

/** Plays the beginner quiz, answering question i with the correct animal unless picks[i] is given. */
async function playBeginner(
  user: ReturnType<typeof userEvent.setup>,
  picks: Record<number, string>,
  lang: "en" | "de",
) {
  await user.click(
    await screen.findByRole("button", { name: lang === "en" ? "Start the quiz" : "Quiz starten" }),
  );
  for (let i = 0; i < beginner.length; i += 1) {
    const item = beginner[i];
    if (!item) throw new Error("missing quiz item");
    await answerCurrent(user, picks[i] ?? item.animalId, lang);
  }
  await waitFor(() => expect(screen.getByTestId("quiz-score")).toBeInTheDocument());
}

function questionHeading(): string {
  return document.querySelector("#quiz-heading")?.textContent ?? "";
}

describe("TT-30 missed prints practise", () => {
  it("starts a round with only the missed prints and hides the button when nothing was missed", async () => {
    setUp("en");
    const user = userEvent.setup();
    render(<App />);
    await playBeginner(user, { 0: "domestic-cat", 2: "domestic-dog" }, "en");

    const again = screen.getByRole("button", { name: "Try the quiz again" });
    const practise = screen.getByRole("button", { name: "Missed prints practise" });
    expect(again.nextElementSibling).toBe(practise);

    await user.click(practise);
    await screen.findByRole("heading", { level: 2 });
    expect(screen.getByText("Beginner quiz 1 of 2")).toBeInTheDocument();
    expect(questionHeading()).toBe(beginner[0]?.prompt);

    await answerCurrent(user, beginner[0]!.animalId, "en");
    expect(screen.getByText("Beginner quiz 2 of 2")).toBeInTheDocument();
    expect(questionHeading()).toBe(beginner[2]?.prompt);
    await answerCurrent(user, beginner[2]!.animalId, "en");

    await waitFor(() =>
      expect(screen.getByTestId("quiz-score")).toHaveTextContent("2 out of 2 right."),
    );
    expect(
      screen.queryByRole("button", { name: "Missed prints practise" }),
    ).not.toBeInTheDocument();
  });

  it("leaves saved progress unchanged after a missed-prints round, including a wrong practise answer", async () => {
    setUp("en");
    const user = userEvent.setup();
    render(<App />);
    await playBeginner(user, { 0: "domestic-cat", 2: "domestic-dog" }, "en");
    const saved = localStorage.getItem(PROGRESS_KEY);
    expect(saved).not.toBeNull();
    const progressLine = screen.getByTestId("quiz-progress").textContent;

    await user.click(screen.getByRole("button", { name: "Missed prints practise" }));
    await answerCurrent(user, beginner[0]!.animalId, "en");
    // Miss the second practise print on purpose.
    await answerCurrent(user, "domestic-cat", "en");
    await waitFor(() =>
      expect(screen.getByTestId("quiz-score")).toHaveTextContent("1 out of 2 right."),
    );

    expect(localStorage.getItem(PROGRESS_KEY)).toBe(saved);
    expect(screen.getByTestId("quiz-progress").textContent).toBe(progressLine);
    // The practise result still lists its own miss, so it can be practised again.
    expect(screen.getByRole("button", { name: "Missed prints practise" })).toBeInTheDocument();
  });

  it("records a normal round again after Try the quiz again leaves the practise round", async () => {
    setUp("en");
    const user = userEvent.setup();
    render(<App />);
    await playBeginner(user, { 0: "domestic-cat" }, "en");
    await user.click(screen.getByRole("button", { name: "Missed prints practise" }));
    await answerCurrent(user, beginner[0]!.animalId, "en");
    await waitFor(() =>
      expect(screen.getByTestId("quiz-score")).toHaveTextContent("1 out of 1 right."),
    );
    const afterPractise = localStorage.getItem(PROGRESS_KEY);

    await user.click(screen.getByRole("button", { name: "Try the quiz again" }));
    await playBeginner(user, {}, "en");
    expect(screen.getByTestId("quiz-score")).toHaveTextContent(
      `${beginner.length} out of ${beginner.length} right.`,
    );
    expect(localStorage.getItem(PROGRESS_KEY)).not.toBe(afterPractise);
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "{}") as {
      levels?: { beginner?: { rounds?: number } };
    };
    expect(saved.levels?.beginner?.rounds).toBe(2);
  });

  it("shows the German practise button", async () => {
    setUp("de");
    const user = userEvent.setup();
    render(<App />);
    await playBeginner(user, { 0: "domestic-cat" }, "de");
    expect(screen.getByRole("button", { name: "Verpasste Spuren üben" })).toBeInTheDocument();
  });
});
