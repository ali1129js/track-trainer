import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { LANG_KEY } from "../i18n/lang";
import { quizForLevel } from "../lib/levels";
import { missedAnswers, scoreQuiz } from "../lib/quiz";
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

describe("TT-24 missedAnswers", () => {
  it("returns only the wrong answers, in quiz order, with the animal the print belonged to", () => {
    const answers = beginner.map((item, index) => ({
      questionId: item.id,
      choiceId:
        index === 0 || index === 2
          ? (item.choices.find((c) => c !== item.animalId) ?? "")
          : item.animalId,
    }));
    const missed = missedAnswers(scoreQuiz(beginner, answers));
    expect(missed.map((m) => m.questionId)).toEqual([beginner[0]?.id, beginner[2]?.id]);
    expect(missed.map((m) => m.animalId)).toEqual([beginner[0]?.animalId, beginner[2]?.animalId]);
    expect(missed.every((m) => m.choiceId !== m.animalId)).toBe(true);
  });

  it("returns an empty list for a perfect round", () => {
    const answers = beginner.map((item) => ({ questionId: item.id, choiceId: item.animalId }));
    expect(missedAnswers(scoreQuiz(beginner, answers))).toEqual([]);
  });

  it("ignores answers for unknown question ids", () => {
    const score = scoreQuiz(beginner, [{ questionId: "not-a-question", choiceId: "domestic-dog" }]);
    expect(missedAnswers(score)).toEqual([]);
  });
});

function choiceName(id: string, lang: "en" | "de"): string {
  const animal = catalogue.animals.find((a) => a.id === id);
  if (!animal) return id;
  // The German catalogue shows the German name (overlay name, else germanName).
  if (lang === "en") return animal.commonName;
  const overlay = (
    JSON.parse(files["animals.de.json"] ?? "{}") as { animals?: Record<string, { name?: string }> }
  ).animals?.[id];
  return overlay?.name ?? animal.germanName;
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
    const want = choiceName(picks[i] ?? item.animalId, lang);
    const buttons = Array.from(document.querySelectorAll<HTMLElement>("fieldset.choices button"));
    const target = buttons.find((b) => b.querySelector(".choice-name")?.textContent === want);
    if (!target) throw new Error("no choice for " + want);
    await user.click(target);
    await screen.findByTestId("quiz-explain");
    await user.keyboard("{Enter}");
  }
  await waitFor(() => expect(screen.getByTestId("quiz-score")).toBeInTheDocument());
}

describe("TT-24 review missed prints on the quiz result screen", () => {
  it("lists the missed prints in English and opens the animal card from its button", async () => {
    setUp("en");
    const user = userEvent.setup();
    render(<App />);
    // Q1 answered as Domestic cat, Q3 answered as Domestic dog, the others correct.
    await playBeginner(user, { 0: "domestic-cat", 2: "domestic-dog" }, "en");

    const review = screen.getByTestId("quiz-missed");
    expect(
      within(review).getByRole("heading", { name: "Review missed prints" }),
    ).toBeInTheDocument();
    const items = within(review).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Domestic dog");
    expect(items[0]).toHaveTextContent("(you picked Domestic cat)");
    expect(items[1]).toHaveTextContent("Roe deer");
    expect(items[1]).toHaveTextContent("(you picked Domestic dog)");

    await user.click(within(review).getByRole("button", { name: "Open the roe deer card" }));
    await waitFor(() => expect(window.location.hash).toContain("roe-deer"));
  });

  it("shows a short note instead of the list when every print was right", async () => {
    setUp("en");
    const user = userEvent.setup();
    render(<App />);
    await playBeginner(user, {}, "en");
    expect(screen.queryByTestId("quiz-missed")).not.toBeInTheDocument();
    expect(screen.getByTestId("quiz-missed-none")).toHaveTextContent(
      "No missed prints this round.",
    );
  });

  it("shows the German heading and card button", async () => {
    setUp("de");
    const user = userEvent.setup();
    render(<App />);
    await playBeginner(user, { 0: "domestic-cat" }, "de");
    const review = screen.getByTestId("quiz-missed");
    expect(
      within(review).getByRole("heading", { name: "Verpasste Abdrücke ansehen" }),
    ).toBeInTheDocument();
    expect(within(review).getAllByRole("listitem")).toHaveLength(1);
    expect(
      within(review).getByRole("button", { name: "Karte öffnen: Haushund" }),
    ).toBeInTheDocument();
  });
});
