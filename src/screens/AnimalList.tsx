import type { Catalogue } from "../lib/schema";
import { CluePills } from "../components/CluePills";
import { TrackDiagram } from "../components/TrackDiagram";

interface Props {
  catalogue: Catalogue;
  onOpenAnimal: (id: string) => void;
  onHome: () => void;
}

export function AnimalList({ catalogue, onOpenAnimal, onHome }: Props) {
  return (
    <div className="stack">
      <section className="panel card-3d" aria-labelledby="list-heading">
        <p className="eyebrow">The set</p>
        <h2 id="list-heading">Seven animals you may meet on a Brandenburg path</h2>
        <p>
          Open a card to see a licensed photo, a simple diagram, and the field clues. Dogs and
          house cats are included on purpose: they share the woods with the wild species.
        </p>
        <button type="button" className="btn" onClick={onHome}>
          Back to the start
        </button>
      </section>
      <ul className="card-grid">
        {catalogue.animals.map((animal) => (
          <li key={animal.id}>
            <button type="button" className="mini-card card-3d" onClick={() => onOpenAnimal(animal.id)}>
              <TrackDiagram animal={animal} className="diagram compact" />
              <h3>
                {animal.commonName} <span className="de">{animal.germanName}</span>
              </h3>
              <p className="sci">{animal.scientificName}</p>
              <CluePills animal={animal} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
