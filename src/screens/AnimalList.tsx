import { animalsForLevel, requireLevel } from "../lib/levels";
import type { Catalogue, LevelId } from "../lib/schema";
import { capitalize, countWord, fillAnimalCount } from "../lib/countWords";
import { CluePills } from "../components/CluePills";
import { TrackDiagram } from "../components/TrackDiagram";

interface Props {
  catalogue: Catalogue;
  levelId: LevelId;
  onOpenAnimal: (id: string) => void;
  onHome: () => void;
}

export function AnimalList({ catalogue, levelId, onOpenAnimal, onHome }: Props) {
  const level = requireLevel(catalogue, levelId);
  const animals = animalsForLevel(catalogue, levelId);
  const beginner = levelId === "beginner";

  return (
    <div className="stack">
      <section className="panel card-3d" aria-labelledby="list-heading">
        <p className="eyebrow">{beginner ? "The beginner set" : "The set"}</p>
        <h2 id="list-heading">
          {capitalize(countWord(animals.length))} animals you may meet on a Brandenburg path
        </h2>
        <p>
          {beginner
            ? "Open a card to see a photo, a simple diagram, and a short note in plain words. Dogs and house cats are included on purpose: they share the woods with the wild species."
            : "Open a card to see a licensed photo, a simple diagram, and the field clues. Dogs and house cats are included on purpose: they share the woods with the wild species."}
        </p>
        <p className="muted">{fillAnimalCount(level.tagline, animals.length)}</p>
        <button type="button" className="btn" onClick={onHome}>
          Back to the start
        </button>
      </section>
      <ul className="card-grid">
        {animals.map((animal) => (
          <li key={animal.id}>
            <button
              type="button"
              className="mini-card card-3d"
              onClick={() => onOpenAnimal(animal.id)}
            >
              <TrackDiagram animal={animal} className="diagram compact" />
              <h3>
                {animal.commonName} <span className="de">{animal.germanName}</span>
              </h3>
              {beginner ? (
                <p>{animal.beginnerSummary ?? animal.fieldClues[0]}</p>
              ) : (
                <>
                  <p className="sci">{animal.scientificName}</p>
                  <CluePills animal={animal} />
                </>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
