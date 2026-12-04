import { findAnimal, requireAnimal } from "../lib/animals";
import type { Catalogue } from "../lib/schema";
import { CluePills } from "../components/CluePills";
import { TrackDiagram } from "../components/TrackDiagram";
import { TrackImage } from "../components/TrackImage";
import { CLAW_LABELS, GAIT_LABELS } from "../lib/quiz";

interface Props {
  catalogue: Catalogue;
  animalId: string;
  onOpenAnimal: (id: string) => void;
  onBack: () => void;
}

export function AnimalCard({ catalogue, animalId, onOpenAnimal, onBack }: Props) {
  const animal = requireAnimal(catalogue, animalId);
  return (
    <article className="stack" aria-labelledby="card-heading">
      <section className="panel card-3d">
        <p className="eyebrow">{animal.scientificName}</p>
        <h2 id="card-heading">
          {animal.commonName} <span className="de">({animal.germanName})</span>
        </h2>
        <CluePills animal={animal} />
        <p>{animal.presence}</p>
        {animal.images.trackPhoto ? <TrackImage image={animal.images.trackPhoto} /> : null}
        <TrackDiagram animal={animal} />
        {animal.images.trailPhoto ? <TrackImage image={animal.images.trailPhoto} /> : null}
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
        <h3>Lookalikes in this set</h3>
        <ul className="row wrap">
          {animal.lookalikeIds.map((id) => {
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
        <div className="row">
          <button type="button" className="btn" onClick={onBack}>
            Back
          </button>
        </div>
      </section>
    </article>
  );
}
