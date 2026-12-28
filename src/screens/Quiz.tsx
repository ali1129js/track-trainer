import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n/useI18n";
import { findAnimal, quizImage, requireAnimal } from "../lib/animals";
import { requireLevel } from "../lib/levels";
import {
  formatResultCopy,
  isCorrectChoice,
  missedAnswers,
  mulberry32,
  resultBand,
  scoreQuiz,
  shuffleCopy,
} from "../lib/quiz";
import { formatProgressLine, loadProgress, progressForLevel, recordAttempt } from "../lib/progress";
import {
  copyQuizResultText,
  downloadQuizResultMarkdown,
  formatQuizResultText,
  quizResultToMarkdown,
  type QuizResultTextInput,
} from "../lib/quizResultText";
import type { Catalogue, LevelId, QuizItem } from "../lib/schema";
import type { MissedAnswer } from "../lib/quiz";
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

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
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
  // TT-30: question ids of a "Missed prints practise" round, or null for a normal round.
  // A practise round uses only the prints missed in the round it started from, and its
  // result is shown for that round only: it never calls recordAttempt.
  const [practiceIds, setPracticeIds] = useState<readonly string[] | null>(null);
  const practising = practiceIds !== null;
  const roundItems =
    practiceIds === null ? items : items.filter((entry) => practiceIds.includes(entry.id));

  const item = roundItems[index];
  const finished = phase === "question" && index >= roundItems.length;
  const score = scoreQuiz(roundItems, answers);
  const beginner = levelId === "beginner";

  const orderedChoices = item
    ? shuffleCopy(item.choices, mulberry32(seed + index)).filter((id) =>
        Boolean(findAnimal(catalogue, id)),
      )
    : [];

  // Keyboard focus follows the quiz. Answering disables the choice buttons, and "Next print"
  // replaces the question, so without this the focus falls back to <body> and the next Tab
  // starts again at the skip link. After an answer, focus moves to the explanation; after
  // "Next print", to the new question heading, and on the result screen to its heading. Starting
  // the quiz from the beginner intro moves focus to the first question heading too, and "Try the
  // quiz again" on Beginner moves it to the intro heading. Not on the
  // first render, so opening the quiz from a link does not jump the focus. (TT-07)
  const explainRef = useRef<HTMLDivElement>(null);
  const nextBtnRef = useRef<HTMLButtonElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const introRef = useRef<HTMLHeadingElement>(null);
  const lastFocusKey = useRef<string | null>(null);
  const focusKey = `${phase}:${index}:${choiceId !== null ? "answered" : "open"}`;
  useEffect(() => {
    if (lastFocusKey.current === null) {
      lastFocusKey.current = focusKey;
      return;
    }
    if (lastFocusKey.current === focusKey) return;
    lastFocusKey.current = focusKey;
    if (phase === "intro") {
      // "Try the quiz again" on Beginner goes back to the intro.
      introRef.current?.focus();
      return;
    }
    if (finished) {
      doneRef.current?.focus();
      return;
    }
    if (choiceId !== null) explainRef.current?.focus();
    else headingRef.current?.focus();
  }, [phase, focusKey, finished, choiceId]);

  function advance(): void {
    if (!item || !choiceId) return;
    const nextAnswers = [...answers, { questionId: item.id, choiceId }];
    setAnswers(nextAnswers);
    setChoiceId(null);
    setShowHint(false);
    setIndex((n) => n + 1);
    if (index + 1 === roundItems.length && !practising) {
      const nextScore = scoreQuiz(roundItems, nextAnswers);
      recordAttempt({
        level: levelId,
        correct: nextScore.correct,
        total: roundItems.length,
      });
    }
  }

  useEffect(() => {
    if (phase !== "question" || finished || !item) return;

    const currentChoices = shuffleCopy(item.choices, mulberry32(seed + index)).filter((id) =>
      Boolean(findAnimal(catalogue, id)),
    );

    const onKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector("[data-shortcuts]")) return;
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;

      if (choiceId === null && event.key >= "1" && event.key <= "9") {
        const optionIndex = Number(event.key) - 1;
        const picked = currentChoices[optionIndex];
        if (picked) {
          event.preventDefault();
          setChoiceId(picked);
        }
        return;
      }

      if (choiceId !== null && event.key === "Enter") {
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          (target.tagName === "A" || (target.tagName === "BUTTON" && target !== nextBtnRef.current))
        ) {
          return;
        }
        event.preventDefault();
        const nextAnswers = [...answers, { questionId: item.id, choiceId }];
        setAnswers(nextAnswers);
        setChoiceId(null);
        setShowHint(false);
        setIndex((n) => n + 1);
        if (index + 1 === roundItems.length && !practising) {
          const nextScore = scoreQuiz(roundItems, nextAnswers);
          recordAttempt({
            level: levelId,
            correct: nextScore.correct,
            total: roundItems.length,
          });
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    answers,
    catalogue,
    choiceId,
    finished,
    index,
    item,
    levelId,
    phase,
    practising,
    roundItems,
    seed,
  ]);

  function restart(): void {
    setPracticeIds(null);
    setPhase(level.introSteps.length > 0 ? "intro" : "question");
    setIndex(0);
    setChoiceId(null);
    setShowHint(false);
    setAnswers([]);
  }

  function practiseMissed(): void {
    const missed = missedAnswers(score);
    if (missed.length === 0) return;
    setPracticeIds(missed.map((entry) => entry.questionId));
    setPhase("question");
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
        <h2 id="quiz-intro-heading" ref={introRef} tabIndex={-1}>
          {t("quiz.intro.title")}
        </h2>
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
    const band = resultBand(score.correct, roundItems.length);
    const copy = formatResultCopy(level.result[band], score.correct, roundItems.length);
    return (
      <section className="panel card-3d" aria-labelledby="quiz-done">
        <p className="eyebrow">{level.label}</p>
        <h2 id="quiz-done" ref={doneRef} tabIndex={-1}>
          {t(beginner ? "quiz.done.beginner" : "quiz.done.advanced")}
        </h2>
        <p className="score" data-testid="quiz-score">
          {t("quiz.score", { correct: score.correct, total: roundItems.length })}
        </p>
        <p data-testid="quiz-result-copy">{copy}</p>
        <ProgressNote levelId={levelId} label={level.label} />
        <MissedReview
          missed={missedAnswers(score)}
          catalogue={catalogue}
          onOpenAnimal={onOpenAnimal}
        />
        <div className="row">
          <button type="button" className="btn primary" onClick={restart}>
            {t("quiz.again")}
          </button>
          {missedAnswers(score).length > 0 ? (
            <button
              type="button"
              className="btn"
              data-testid="quiz-missed-practise"
              onClick={practiseMissed}
            >
              {t("quiz.missed.practise")}
            </button>
          ) : null}
          <ResultExportButtons
            input={() => ({
              levelLabel: level.label,
              correct: score.correct,
              total: roundItems.length,
              resultSentence: copy,
              missed: missedAnswers(score).flatMap((entry) => {
                const animal = findAnimal(catalogue, entry.animalId);
                if (!animal) return [];
                const picked = findAnimal(catalogue, entry.choiceId);
                return [
                  {
                    animalName: animal.commonName,
                    pickedName: picked && picked.id !== animal.id ? picked.commonName : null,
                  },
                ];
              }),
            })}
          />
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
          {t("quiz.eyebrow", { level: level.label, n: index + 1, total: roundItems.length })}
        </p>
        <h2 id="quiz-heading" ref={headingRef} tabIndex={-1}>
          {item.prompt}
        </h2>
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
            order={orderedChoices}
            choiceId={choiceId}
            onChoose={setChoiceId}
          />
        </fieldset>
        {orderedChoices.length > 0 ? (
          <p className="shortcut-hint">{t("quiz.shortcuts", { max: orderedChoices.length })}</p>
        ) : null}
        {revealed && choiceId ? (
          <div
            className={correct ? "explain ok" : "explain bad"}
            data-testid="quiz-explain"
            ref={explainRef}
            tabIndex={-1}
          >
            <p className="verdict">{t(correct ? "quiz.verdict.yes" : "quiz.verdict.no")}</p>
            <p>
              {t("quiz.itWas")} <strong>{animal.commonName}</strong>
              {aside ? <> ({aside}).</> : "."}
            </p>
            <p>{item.why}</p>
            {beginner ? null : <CluePills animal={animal} />}
            <div className="row">
              <button type="button" className="btn primary" ref={nextBtnRef} onClick={advance}>
                {t(index + 1 === roundItems.length ? "quiz.seeScore" : "quiz.next")}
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
  order,
  choiceId,
  onChoose,
}: {
  item: QuizItem;
  catalogue: Catalogue;
  order: readonly string[];
  choiceId: string | null;
  onChoose: (id: string) => void;
}) {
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

/** TT-24: lists the prints answered wrong, each with a button to open that animal's card. */
function MissedReview({
  missed,
  catalogue,
  onOpenAnimal,
}: {
  missed: readonly MissedAnswer[];
  catalogue: Catalogue;
  onOpenAnimal: (id: string) => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const rows = missed.flatMap((entry) => {
    const animal = findAnimal(catalogue, entry.animalId);
    return animal ? [{ entry, animal }] : [];
  });
  if (rows.length === 0) {
    return (
      <p className="missed-none" data-testid="quiz-missed-none">
        {t("quiz.missed.none")}
      </p>
    );
  }
  return (
    <section
      className="missed-review"
      aria-labelledby="quiz-missed-title"
      data-testid="quiz-missed"
    >
      <h3 id="quiz-missed-title">{t("quiz.missed.title")}</h3>
      <ul className="missed-list">
        {rows.map(({ entry, animal }) => {
          const picked = findAnimal(catalogue, entry.choiceId);
          return (
            <li key={entry.questionId} className="missed-item">
              <span className="missed-text">
                <strong>{animal.commonName}</strong>
                {picked && picked.id !== animal.id ? (
                  <span className="muted">
                    {" "}
                    {t("quiz.missed.picked", { name: picked.commonName })}
                  </span>
                ) : null}
              </span>
              <button type="button" className="btn" onClick={() => onOpenAnimal(animal.id)}>
                {t("quiz.openCard", i18n.animal(animal))}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * TT-27 and TT-28: "Copy result" and "Download result .md" share one polite status, so the
 * result screen keeps a single status region.
 */
function ResultExportButtons({ input }: { input: () => QuizResultTextInput }) {
  const i18n = useI18n();
  const { t } = i18n;
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  async function handleCopy(): Promise<void> {
    const ok = await copyQuizResultText(formatQuizResultText(input(), i18n.lang));
    if (!ok) return;
    setDownloaded(false);
    setCopied(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  }

  function handleDownload(): void {
    downloadQuizResultMarkdown(quizResultToMarkdown(input(), i18n.lang));
    setCopied(false);
    setDownloaded(true);
  }

  return (
    <>
      <button
        type="button"
        className="btn"
        data-testid="quiz-copy-result"
        onClick={() => void handleCopy()}
      >
        {copied ? t("common.copied") : t("quiz.copyResult")}
      </button>
      <button
        type="button"
        className="btn"
        data-testid="quiz-download-result-md"
        onClick={handleDownload}
      >
        {t("quiz.downloadResultMd")}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? t("common.copied") : downloaded ? t("quiz.resultMdDownloaded") : ""}
      </span>
    </>
  );
}
