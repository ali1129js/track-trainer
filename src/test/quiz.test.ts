import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { quizForLevel } from "../lib/levels";
import { formatResultCopy, isCorrectChoice, resultBand, scoreQuiz, shuffleCopy } from "../lib/quiz";
import { parseCatalogue } from "../lib/schema";

const catalogue = parseCatalogue(JSON.parse(readFileSync(resolve("public/animals.json"), "utf8")));
const advanced = quizForLevel(catalogue, "advanced");
const beginner = quizForLevel(catalogue, "beginner");

describe("quiz scoring", () => {
  it("scores a perfect Advanced round as all correct", () => {
    const answers = advanced.map((item) => ({
      questionId: item.id,
      choiceId: item.animalId,
    }));
    const result = scoreQuiz(advanced, answers);
    expect(result.total).toBe(12);
    expect(result.correct).toBe(12);
    expect(result.answers.every((row) => row.correct)).toBe(true);
  });

  it("scores a missed Advanced question as incorrect and keeps the rest", () => {
    const answers = advanced.map((item, index) => ({
      questionId: item.id,
      choiceId: index === 0 ? "domestic-dog" : item.animalId,
    }));
    const result = scoreQuiz(advanced, answers);
    expect(result.correct).toBe(11);
    expect(result.answers[0]?.correct).toBe(false);
    expect(isCorrectChoice(advanced[0]!, "red-fox")).toBe(true);
  });

  it("scores a perfect Beginner round as all correct", () => {
    const answers = beginner.map((item) => ({
      questionId: item.id,
      choiceId: item.animalId,
    }));
    const result = scoreQuiz(beginner, answers);
    expect(result.total).toBe(4);
    expect(result.correct).toBe(4);
    expect(resultBand(result.correct, result.total)).toBe("allCorrect");
  });

  it("bands a mixed or low Beginner score honestly", () => {
    expect(resultBand(3, 4)).toBe("mixed");
    expect(resultBand(2, 4)).toBe("low");
    expect(resultBand(1, 4)).toBe("low");
    expect(resultBand(0, 4)).toBe("low");
    expect(formatResultCopy("You got {correct} out of {total} right.", 3, 4)).toBe(
      "You got 3 out of 4 right.",
    );
  });

  it("ignores answers that do not belong to a quiz item", () => {
    const result = scoreQuiz(advanced, [{ questionId: "not-a-question", choiceId: "red-fox" }]);
    expect(result.total).toBe(0);
    expect(result.correct).toBe(0);
  });

  it("shuffles without dropping items", () => {
    const ids = advanced.map((item) => item.id);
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
