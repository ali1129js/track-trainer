import { useI18n } from "../i18n/useI18n";
import { animalsForLevel, requireLevel } from "../lib/levels";
import type { Catalogue, LevelId } from "../lib/schema";
import { capitalize, fillAnimalCount } from "../lib/countWords";
import { CluePills } from "../components/CluePills";
import { TrackDiagram } from "../components/TrackDiagram";

interface Props {
  catalogue: Catalogue;
  levelId: LevelId;
  onOpenAnimal: (id: string) => void;
  onHome: () => void;
}

export function AnimalList({ catalogue, levelId, onOpenAnimal, onHome }: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const level = requireLevel(catalogue, levelId);
  const animals = animalsForLevel(catalogue, levelId);
  const beginner = levelId === "beginner";

  return (
    <div className="stack">
      <section className="panel card-3d" aria-labelledby="list-heading">
        <p className="eyebrow">{t(beginner ? "list.eyebrow.beginner" : "list.eyebrow.advanced")}</p>
        <h2 id="list-heading">
          {i18n.tn("list.heading", animals.length, {
            count: capitalize(i18n.countWord(animals.length), i18n.lang),
          })}
        </h2>
        <p>{t(beginner ? "list.intro.beginner" : "list.intro.advanced")}</p>
        <p className="muted">{fillAnimalCount(level.tagline, animals.length, i18n.lang)}</p>
        <button type="button" className="btn" onClick={onHome}>
          {t("common.backToStart")}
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
                {animal.commonName}{" "}
                {animal.germanName !== animal.commonName ? (
                  <span className="de">{animal.germanName}</span>
                ) : null}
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
