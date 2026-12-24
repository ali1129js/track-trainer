import { useId } from "react";
import { useI18n } from "../i18n/useI18n";
import { animalsForLevel, requireLevel } from "../lib/levels";
import type { Catalogue, LevelId } from "../lib/schema";
import { capitalize, fillAnimalCount } from "../lib/countWords";
import { filterAnimalsByQuery } from "../lib/animalSearch";
import { CluePills } from "../components/CluePills";
import { TrackDiagram } from "../components/TrackDiagram";

interface Props {
  catalogue: Catalogue;
  levelId: LevelId;
  onOpenAnimal: (id: string) => void;
  onHome: () => void;
  /** Search text, synced to ?q= by App. */
  query?: string;
  onQueryChange?: (next: string) => void;
  /** Extra names per animal id, so English names still match while German is shown. */
  extraNamesById?: ReadonlyMap<string, readonly string[]>;
}

export function AnimalList({
  catalogue,
  levelId,
  onOpenAnimal,
  onHome,
  query = "",
  onQueryChange,
  extraNamesById,
}: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const level = requireLevel(catalogue, levelId);
  const animals = animalsForLevel(catalogue, levelId);
  const beginner = levelId === "beginner";
  const searchId = useId();
  const searching = query.trim().length > 0;
  const visible = filterAnimalsByQuery(animals, query, extraNamesById);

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
        <div className="field list-search" role="search">
          <label htmlFor={searchId}>{t("list.search.label")}</label>
          <input
            id={searchId}
            type="search"
            value={query}
            placeholder={t("list.search.placeholder")}
            autoComplete="off"
            onChange={(event) => onQueryChange?.(event.target.value)}
          />
        </div>
        <div className="list-search-actions">
          <p className="muted" role="status" aria-live="polite" data-testid="list-search-count">
            {searching
              ? i18n.tn("list.search.results", visible.length, {
                  n: visible.length,
                  total: animals.length,
                })
              : ""}
          </p>
          {searching ? (
            <button type="button" className="btn" onClick={() => onQueryChange?.("")}>
              {t("list.search.clear")}
            </button>
          ) : null}
        </div>
        <button type="button" className="btn" onClick={onHome}>
          {t("common.backToStart")}
        </button>
      </section>
      {searching && visible.length === 0 ? (
        <p className="panel card-3d" data-testid="list-search-empty">
          {t("list.search.empty", { query: query.trim() })}
        </p>
      ) : (
        <ul className="card-grid">
          {visible.map((animal) => (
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
      )}
    </div>
  );
}
