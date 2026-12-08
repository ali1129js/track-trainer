import { useMemo, useState } from "react";
import { useI18n } from "../i18n/useI18n";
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
  const i18n = useI18n();
  const { t } = i18n;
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
        <h2 id="quiz-intro-heading">{t("quiz.intro.title")}</h2>
        <p>{t("quiz.intro.lead")}</p>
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
            {t("quiz.start")}
          </button>
          <button type="button" className="btn" onClick={onHome}>
            {t("common.backToStart")}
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
        <h2 id="quiz-done">{t(beginner ? "quiz.done.beginner" : "quiz.done.advanced")}</h2>
        <p className="score" data-testid="quiz-score">
          {t("quiz.score", { correct: score.correct, total: items.length })}
        </p>
        <p data-testid="quiz-result-copy">{copy}</p>
        <ProgressNote levelId={levelId} label={level.label} />
        <div className="row">
          <button type="button" className="btn primary" onClick={restart}>
            {t("quiz.again")}
          </button>
          <button type="button" className="btn" onClick={onHome}>
            {t("common.backToStart")}
          </button>
        </div>
      </section>
    );
  }

  const animal = requireAnimal(catalogue, item.animalId);
  const image = quizImage(animal, item.image);
  const revealed = choiceId !== null;
  const correct = choiceId !== null && isCorrectChoice(item, choiceId);
  // "(Haushund, Canis familiaris)": the other-language name only when it differs, Latin on Advanced.
  const otherName = animal.germanName !== animal.commonName ? animal.germanName : null;
  const aside =
    otherName || !beginner ? (
      <>
        {otherName}
        {otherName && !beginner ? ", " : null}
        {beginner ? null : <em>{animal.scientificName}</em>}
      </>
    ) : null;

  return (
    <div className="stack">
      <section className="panel card-3d" aria-labelledby="quiz-heading">
        <p className="eyebrow">
          {t("quiz.eyebrow", { level: level.label, n: index + 1, total: items.length })}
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
              {t("quiz.hint")}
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
          <legend className="sr-only">{t("quiz.choose")}</legend>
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
            <p className="verdict">{t(correct ? "quiz.verdict.yes" : "quiz.verdict.no")}</p>
            <p>
              {t("quiz.itWas")} <strong>{animal.commonName}</strong>
              {aside ? <> ({aside}).</> : "."}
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
                {t(index + 1 === items.length ? "quiz.seeScore" : "quiz.next")}
              </button>
              <button type="button" className="btn" onClick={() => onOpenAnimal(animal.id)}>
                {t("quiz.openCard", i18n.animal(animal))}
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
            {option.germanName !== option.commonName ? (
              <span className="choice-de">{option.germanName}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function ProgressNote({ levelId, label }: { levelId: LevelId; label: string }) {
  const i18n = useI18n();
  const summary = progressForLevel(loadProgress(), levelId);
  if (!summary) return null;
  return (
    <p className="progress-line" data-testid="quiz-progress">
      {formatProgressLine(summary, label, i18n)} {i18n.t("common.savedOnDevice")}
    </p>
  );
}
