import { useState } from "react";
import type { GaitPattern, WidthBucket } from "../lib/schema";
import type { Catalogue } from "../lib/schema";
import {
  EMPTY_CLUES,
  TOE_OPTIONS,
  gaitLabel,
  narrowCatalogue,
  widthLabel,
} from "../lib/lookup";
import type { ClawAnswer, LookupClues } from "../lib/lookup";
import { CluePills } from "../components/CluePills";
import { TrackDiagram } from "../components/TrackDiagram";

interface Props {
  catalogue: Catalogue;
  onOpenAnimal: (id: string) => void;
  onHome: () => void;
}

export function Lookup({ catalogue, onOpenAnimal, onHome }: Props) {
  const [clues, setClues] = useState<LookupClues>(EMPTY_CLUES);
  const result = narrowCatalogue(catalogue, clues);

  return (
    <div className="stack">
      <section className="panel card-3d" aria-labelledby="lookup-heading">
        <p className="eyebrow">What am I looking at?</p>
        <h2 id="lookup-heading">Crouch down and take the print apart.</h2>
        <p>
          Answer the questions you can. Skip any you cannot see clearly. The list below shrinks as
          you go, the way it should when you are actually standing over a print.
        </p>
        <div className="clue-questions">
          <fieldset>
            <legend>How many toe or hoof marks can you count?</legend>
            <div className="segmented wrap">
              {TOE_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className="segment"
                  aria-pressed={clues.toes === n}
                  onClick={() => setClues((c) => ({ ...c, toes: n }))}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                className="segment"
                aria-pressed={clues.toes === "unsure"}
                onClick={() => setClues((c) => ({ ...c, toes: "unsure" }))}
              >
                Not sure
              </button>
            </div>
          </fieldset>
          <fieldset>
            <legend>Are claw marks visible?</legend>
            <div className="segmented wrap">
              {(["yes", "no", "unsure"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className="segment"
                  aria-pressed={clues.claws === value}
                  onClick={() => setClues((c) => ({ ...c, claws: value satisfies ClawAnswer }))}
                >
                  {value === "unsure" ? "Not sure" : value === "yes" ? "Yes" : "No"}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>About how wide is the print?</legend>
            <div className="segmented wrap">
              {(["under-4", "4-to-6", "over-6"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className="segment"
                  aria-pressed={clues.width === value}
                  onClick={() => setClues((c) => ({ ...c, width: value satisfies WidthBucket }))}
                >
                  {widthLabel(value)}
                </button>
              ))}
              <button
                type="button"
                className="segment"
                aria-pressed={clues.width === "unsure"}
                onClick={() => setClues((c) => ({ ...c, width: "unsure" }))}
              >
                Not sure
              </button>
            </div>
          </fieldset>
          <fieldset>
            <legend>How do the prints run along the path?</legend>
            <div className="segmented wrap">
              {(["straight-line", "pairs", "groups-of-4"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className="segment"
                  aria-pressed={clues.gait === value}
                  onClick={() => setClues((c) => ({ ...c, gait: value satisfies GaitPattern }))}
                >
                  {gaitLabel(value)}
                </button>
              ))}
              <button
                type="button"
                className="segment"
                aria-pressed={clues.gait === "unsure"}
                onClick={() => setClues((c) => ({ ...c, gait: "unsure" }))}
              >
                Not sure
              </button>
            </div>
            <p className="hint">
              Straight line: prints fall almost on one string (foxes often do this). Staggered
              pairs: left and right sit in a wider double row (dogs and badgers often do). Groups
              of 4: a cluster, then a gap, as when a deer bounds away.
            </p>
          </fieldset>
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={() => setClues(EMPTY_CLUES)}>
            Clear clues
          </button>
          <button type="button" className="btn" onClick={onHome}>
            Back to the start
          </button>
        </div>
      </section>
      <section className="panel card-3d" aria-labelledby="lookup-results" data-testid="lookup-results">
        <h2 id="lookup-results">
          {result.asked === 0
            ? `All ${result.candidates.length} animals`
            : result.candidates.length === 0
              ? "Nothing in this set fits all of those clues"
              : result.candidates.length === 1
                ? "1 animal still fits"
                : `${result.candidates.length} animals still fit`}
        </h2>
        {result.candidates.length === 0 ? (
          <p>
            That combination does not match this short list. Check the toe count and whether you
            really saw claw marks. A wild boar can look like two marks or four, if the dewclaws
            printed.
          </p>
        ) : (
          <ul className="card-grid">
            {result.candidates.map((row) => (
              <li key={row.animal.id}>
                <button
                  type="button"
                  className="mini-card card-3d"
                  onClick={() => onOpenAnimal(row.animal.id)}
                >
                  <TrackDiagram animal={row.animal} className="diagram compact" />
                  <h3>
                    {row.animal.commonName}{" "}
                    <span className="de">{row.animal.germanName}</span>
                  </h3>
                  <CluePills animal={row.animal} />
                  {row.reasons.length > 0 ? <p className="muted">{row.reasons[0]}</p> : null}
                </button>
              </li>
            ))}
          </ul>
        )}
        {result.excluded.length > 0 ? (
          <details className="excluded">
            <summary>Ruled out ({result.excluded.length})</summary>
            <ul>
              {result.excluded.map((row) => (
                <li key={row.animal.id}>
                  <strong>{row.animal.commonName}:</strong> {row.mismatches[0]}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>
    </div>
  );
}
