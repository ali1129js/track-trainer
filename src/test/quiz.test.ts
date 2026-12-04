import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isCorrectChoice, scoreQuiz, shuffleCopy } from "../lib/quiz";
import { parseCatalogue } from "../lib/schema";

const catalogue = parseCatalogue(JSON.parse(readFileSync(resolve("public/animals.json"), "utf8")));

describe("quiz scoring", () => {
  it("scores a perfect round as all correct", () => {
    const answers = catalogue.quiz.map((item) => ({
      questionId: item.id,
      choiceId: item.animalId,
    }));
    const result = scoreQuiz(catalogue, answers);
    expect(result.total).toBe(7);
    expect(result.correct).toBe(7);
    expect(result.answers.every((row) => row.correct)).toBe(true);
  });

  it("scores a missed question as incorrect and keeps the rest", () => {
    const answers = catalogue.quiz.map((item, index) => ({
      questionId: item.id,
      choiceId: index === 0 ? "domestic-dog" : item.animalId,
    }));
    const result = scoreQuiz(catalogue, answers);
    expect(result.correct).toBe(6);
    expect(result.answers[0]?.correct).toBe(false);
    expect(isCorrectChoice(catalogue.quiz[0]!, "red-fox")).toBe(true);
  });

  it("ignores answers that do not belong to a quiz item", () => {
    const result = scoreQuiz(catalogue, [{ questionId: "not-a-question", choiceId: "red-fox" }]);
    expect(result.total).toBe(0);
    expect(result.correct).toBe(0);
  });

  it("shuffles without dropping items", () => {
    const ids = catalogue.quiz.map((item) => item.id);
    const rng = (() => {
      let i = 0;
      return () => {
        i += 1;
        return (i % 10) / 10;
      };
    })();
    expect(shuffleCopy(ids, rng).sort()).toEqual([...ids].sort());
  });
});
