import { useMemo, useState } from "react";
import { findAnimal, quizImage, requireAnimal } from "../lib/animals";
import { isCorrectChoice, mulberry32, scoreQuiz, shuffleCopy } from "../lib/quiz";
import type { Catalogue, QuizItem } from "../lib/schema";
import { CluePills } from "../components/CluePills";
import { TrackDiagram } from "../components/TrackDiagram";
import { TrackImage } from "../components/TrackImage";

interface Props {
  catalogue: Catalogue;
  seed?: number;
  onOpenAnimal: (id: string) => void;
  onHome: () => void;
}

export function Quiz({ catalogue, seed = 1, onOpenAnimal, onHome }: Props) {
  const items = catalogue.quiz;
  const [index, setIndex] = useState(0);
  const [choiceId, setChoiceId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<{ questionId: string; choiceId: string }[]>([]);

  const item = items[index];
  const finished = index >= items.length;
  const score = scoreQuiz(catalogue, answers);

  if (finished || !item) {
    return (
      <section className="panel card-3d" aria-labelledby="quiz-done">
        <h2 id="quiz-done">End of the path</h2>
        <p className="score" data-testid="quiz-score">
          {score.correct} out of {items.length} right.
        </p>
        <p>
          Walk the same prints again, or open a card and sit with the field clues until they feel
          obvious.
        </p>
        <div className="row">
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              setIndex(0);
              setChoiceId(null);
              setAnswers([]);
            }}
          >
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
          Quiz {index + 1} of {items.length}
        </p>
        <h2 id="quiz-heading">{item.prompt}</h2>
        {image ? (
          <TrackImage image={image} />
        ) : (
          <TrackDiagram animal={animal} />
        )}
        <fieldset className="choices" disabled={revealed}>
          <legend className="sr-only">Choose the animal</legend>
          <ChoiceList item={item} catalogue={catalogue} seed={seed + index} choiceId={choiceId} onChoose={setChoiceId} />
        </fieldset>
        {revealed && choiceId ? (
          <div className={correct ? "explain ok" : "explain bad"} data-testid="quiz-explain">
            <p className="verdict">{correct ? "Yes." : "Not that one."}</p>
            <p>
              It was the <strong>{animal.commonName}</strong> ({animal.germanName},{" "}
              <em>{animal.scientificName}</em>).
            </p>
            <p>{item.why}</p>
            <CluePills animal={animal} />
            <div className="row">
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  setAnswers((prev) => [...prev, { questionId: item.id, choiceId }]);
                  setChoiceId(null);
                  setIndex((n) => n + 1);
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
  const order = useMemo(
    () => shuffleCopy(item.choices, mulberry32(seed)),
    [item, seed],
  );

  return (
    <div className="choice-grid">
      {order.map((id) => {
        const option = findAnimal(catalogue, id);
        if (!option) return null;
        const selected = choiceId === id;
        const right = id === item.animalId;
        const state =
          choiceId === null ? "" : right ? " is-right" : selected ? " is-wrong" : "";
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
