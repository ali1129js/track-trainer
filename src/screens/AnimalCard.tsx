import { TrailDiagram } from "../components/TrailDiagram";
import { findAnimal, requireAnimal } from "../lib/animals";
import { isAnimalInLevel } from "../lib/levels";
import type { Catalogue, LevelId } from "../lib/schema";
import { CluePills } from "../components/CluePills";
import { TrackDiagram } from "../components/TrackDiagram";
import { TrackImage } from "../components/TrackImage";
import { CLAW_LABELS, GAIT_LABELS } from "../lib/quiz";

interface Props {
  catalogue: Catalogue;
  animalId: string;
  levelId: LevelId;
  onOpenAnimal: (id: string) => void;
  onBack: () => void;
}

const PLAIN_CLAWS: Readonly<Record<string, string>> = {
  usually: "Usually yes",
  rarely: "Usually no",
  hooves: "These are hooves, not a paw.",
};

export function AnimalCard({ catalogue, animalId, levelId, onOpenAnimal, onBack }: Props) {
  const animal = requireAnimal(catalogue, animalId);
  const beginner = levelId === "beginner";
  const lookalikes = animal.lookalikeIds.filter((id) => isAnimalInLevel(catalogue, levelId, id));

  return (
    <article className="stack" aria-labelledby="card-heading">
      <section className="panel card-3d">
        <p className="eyebrow">{beginner ? animal.germanName : animal.scientificName}</p>
        <h2 id="card-heading">
          {animal.commonName} {beginner ? null : <span className="de">({animal.germanName})</span>}
        </h2>
        {beginner ? (
          <p>{animal.beginnerSummary}</p>
        ) : (
          <>
            <CluePills animal={animal} />
            <p>{animal.presence}</p>
          </>
        )}
        {animal.images.trackPhoto ? <TrackImage image={animal.images.trackPhoto} /> : null}
        <TrackDiagram animal={animal} />
        {beginner ? null : (
          <div className="trail-pair">
            <TrailDiagram pattern={animal.gait.typical} />
            {animal.images.trailPhoto ? <TrackImage image={animal.images.trailPhoto} /> : null}
          </div>
        )}
        {beginner ? (
          <>
            <h3>What to look for</h3>
            <dl className="facts">
              <div>
                <dt>Toes or marks</dt>
                <dd>
                  Usually{" "}
                  {animal.toes.lookup[0] === 2 ? "two hoof marks" : `${animal.toes.lookup[0]} toes`}
                  .
                </dd>
              </div>
              <div>
                <dt>Claw marks</dt>
                <dd>{PLAIN_CLAWS[animal.claws.visible] ?? animal.claws.note}</dd>
              </div>
            </dl>
          </>
        ) : (
          <>
            <h3>Field clues</h3>
            <dl className="facts">
              <div>
                <dt>Toes</dt>
                <dd>
                  Front {animal.toes.front}, hind {animal.toes.hind}. {animal.toes.note}
                </dd>
              </div>
              <div>
                <dt>Claw marks</dt>
                <dd>
                  {CLAW_LABELS[animal.claws.visible]}. {animal.claws.note}
                </dd>
              </div>
              <div>
                <dt>Width</dt>
                <dd>
                  {animal.widthCm.min}–{animal.widthCm.max} cm. {animal.widthCm.typical}
                </dd>
              </div>
              <div>
                <dt>Gait</dt>
                <dd>
                  Typically {GAIT_LABELS[animal.gait.typical]?.toLowerCase()}. {animal.gait.note}
                </dd>
              </div>
            </dl>
            <ul className="clue-list">
              {animal.fieldClues.map((clue) => (
                <li key={clue}>{clue}</li>
              ))}
            </ul>
            <p className="caution">{animal.caution}</p>
          </>
        )}
        {lookalikes.length > 0 ? (
          <>
            <h3>{beginner ? "Easy to mix up" : "Lookalikes in this set"}</h3>
            <ul className="row wrap">
              {lookalikes.map((id) => {
                const other = findAnimal(catalogue, id);
                if (!other) return null;
                return (
                  <li key={id}>
                    <button type="button" className="btn" onClick={() => onOpenAnimal(id)}>
                      {other.commonName}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}
        <div className="row">
          <button type="button" className="btn" onClick={onBack}>
            Back
          </button>
        </div>
      </section>
    </article>
  );
}
