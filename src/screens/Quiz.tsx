import { useMemo, useState } from "react";
import { findAnimal, quizImage, requireAnimal } from "../lib/animals";
import { requireLevel } from "../lib/levels";
import {
  formatResultCopy,
  isCorrectChoice,
  mulberry32,
  resultBand,
  scoreQuiz,
  shuffleCopy,
} from "../lib/quiz";
import { formatProgressLine, loadProgress, progressForLevel, recordAttempt } from "../lib/progress";
import type { Catalogue, LevelId, QuizItem } from "../lib/schema";
import { CluePills } from "../components/CluePills";
import { TrackDiagram } from "../components/TrackDiagram";
import { TrackImage } from "../components/TrackImage";

interface Props {
  catalogue: Catalogue;
  levelId: LevelId;
  seed?: number;
  onOpenAnimal: (id: string) => void;
  onHome: () => void;
}

export function Quiz({ catalogue, levelId, seed = 1, onOpenAnimal, onHome }: Props) {
  const level = requireLevel(catalogue, levelId);
  const items = level.quiz;
  const [phase, setPhase] = useState<"intro" | "question">(
    level.introSteps.length > 0 ? "intro" : "question",
  );
  const [index, setIndex] = useState(0);
  const [choiceId, setChoiceId] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [answers, setAnswers] = useState<{ questionId: string; choiceId: string }[]>([]);

  const item = items[index];
  const finished = phase === "question" && index >= items.length;
  const score = scoreQuiz(items, answers);
  const beginner = levelId === "beginner";

  function restart(): void {
    setPhase(level.introSteps.length > 0 ? "intro" : "question");
    setIndex(0);
    setChoiceId(null);
    setShowHint(false);
    setAnswers([]);
  }

  if (phase === "intro") {
    return (
      <section
        className="panel card-3d"
        aria-labelledby="quiz-intro-heading"
        data-testid="quiz-intro"
      >
        <p className="eyebrow">{level.label}</p>
        <h2 id="quiz-intro-heading">Before you start, use these three looks</h2>
        <p>A short habit for the path: shape, toes, then claws.</p>
        <ol className="intro-steps">
          {level.introSteps.map((step, stepIndex) => (
            <li key={step.title}>
              <span className="step-num" aria-hidden="true">
                {stepIndex + 1}
              </span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="row">
          <button type="button" className="btn primary" onClick={() => setPhase("question")}>
            Start the quiz
          </button>
          <button type="button" className="btn" onClick={onHome}>
            Back to the start
          </button>
        </div>
      </section>
    );
  }

  if (finished || !item) {
    const band = resultBand(score.correct, items.length);
    const copy = formatResultCopy(level.result[band], score.correct, items.length);
    return (
      <section className="panel card-3d" aria-labelledby="quiz-done">
        <p className="eyebrow">{level.label}</p>
        <h2 id="quiz-done">{beginner ? "How you did" : "End of the path"}</h2>
        <p className="score" data-testid="quiz-score">
          {score.correct} out of {items.length} right.
        </p>
        <p data-testid="quiz-result-copy">{copy}</p>
        <ProgressNote levelId={levelId} label={level.label} />
        <div className="row">
          <button type="button" className="btn primary" onClick={restart}>
            Try the quiz again
          </button>
          <button type="button" className="btn" onClick={onHome}>
            Back to the start
          </button>
        </div>
      </section>
    );
  }

  const animal = requireAnimal(catalogue, item.animalId);
  const image = quizImage(animal, item.image);
  const revealed = choiceId !== null;
  const correct = choiceId !== null && isCorrectChoice(item, choiceId);

  return (
    <div className="stack">
      <section className="panel card-3d" aria-labelledby="quiz-heading">
        <p className="eyebrow">
          {level.label} quiz {index + 1} of {items.length}
        </p>
        <h2 id="quiz-heading">{item.prompt}</h2>
        {image ? <TrackImage image={image} /> : <TrackDiagram animal={animal} />}
        {!revealed && item.hint ? (
          <div className="hint-block">
            <button
              type="button"
              className="btn"
              aria-expanded={showHint}
              data-testid="quiz-hint-button"
              onClick={() => setShowHint(true)}
            >
              Hint
            </button>
            {showHint ? (
              <div className="quiz-hint" data-testid="quiz-hint">
                {item.clue ? <p className="eyebrow">{item.clue}</p> : null}
                <p>{item.hint}</p>
              </div>
            ) : null}
          </div>
        ) : null}
        <fieldset className="choices" disabled={revealed}>
          <legend className="sr-only">Choose the animal</legend>
          <ChoiceList
            item={item}
            catalogue={catalogue}
            seed={seed + index}
            choiceId={choiceId}
            onChoose={setChoiceId}
          />
        </fieldset>
        {revealed && choiceId ? (
          <div className={correct ? "explain ok" : "explain bad"} data-testid="quiz-explain">
            <p className="verdict">{correct ? "Yes." : "Not that one."}</p>
            <p>
              It was the <strong>{animal.commonName}</strong>
              {beginner ? (
                <> ({animal.germanName}).</>
              ) : (
                <>
                  {" "}
                  ({animal.germanName}, <em>{animal.scientificName}</em>).
                </>
              )}
            </p>
            <p>{item.why}</p>
            {beginner ? null : <CluePills animal={animal} />}
            <div className="row">
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  const nextAnswers = [...answers, { questionId: item.id, choiceId }];
                  setAnswers(nextAnswers);
                  setChoiceId(null);
                  setShowHint(false);
                  setIndex((n) => n + 1);
                  if (index + 1 === items.length) {
                    const nextScore = scoreQuiz(items, nextAnswers);
                    recordAttempt({
                      level: levelId,
                      correct: nextScore.correct,
                      total: items.length,
                    });
                  }
                }}
              >
                {index + 1 === items.length ? "See your score" : "Next print"}
              </button>
              <button type="button" className="btn" onClick={() => onOpenAnimal(animal.id)}>
                Open the {animal.commonName.toLowerCase()} card
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function ChoiceList({
  item,
  catalogue,
  seed,
  choiceId,
  onChoose,
}: {
  item: QuizItem;
  catalogue: Catalogue;
  seed: number;
  choiceId: string | null;
  onChoose: (id: string) => void;
}) {
  const order = useMemo(() => shuffleCopy(item.choices, mulberry32(seed)), [item, seed]);

  return (
    <div className={`choice-grid choices-${item.choices.length}`}>
      {order.map((id) => {
        const option = findAnimal(catalogue, id);
        if (!option) return null;
        const selected = choiceId === id;
        const right = id === item.animalId;
        const state = choiceId === null ? "" : right ? " is-right" : selected ? " is-wrong" : "";
        return (
          <button
            key={id}
            type="button"
            className={`choice card-3d${state}`}
            aria-pressed={selected}
            onClick={() => onChoose(id)}
          >
            <span className="choice-name">{option.commonName}</span>
            <span className="choice-de">{option.germanName}</span>
          </button>
        );
      })}
    </div>
  );
}

function ProgressNote({ levelId, label }: { levelId: LevelId; label: string }) {
  const summary = progressForLevel(loadProgress(), levelId);
  if (!summary) return null;
  return (
    <p className="progress-line" data-testid="quiz-progress">
      {formatProgressLine(summary, label)} Saved on this device.
    </p>
  );
}
