import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { TrailDiagram } from "../components/TrailDiagram";
import { formatAnimalText } from "../lib/animalText";
import { useI18n } from "../i18n/useI18n";
import { findAnimal, requireAnimal } from "../lib/animals";
import { isAnimalInLevel } from "../lib/levels";
import { neighbouringAnimals } from "../lib/cardNav";
import { cardArrowDirection } from "../lib/shortcuts";
import type { Animal, Catalogue, LevelId } from "../lib/schema";
import { CluePills } from "../components/CluePills";
import { TrackDiagram } from "../components/TrackDiagram";
import { TrackImage } from "../components/TrackImage";
import { gaitLabel } from "../lib/lookup";
import { clawLabel } from "../lib/quiz";

interface Props {
  catalogue: Catalogue;
  animalId: string;
  levelId: LevelId;
  onOpenAnimal: (id: string) => void;
  onBack: () => void;
  backToLookup?: boolean;
}

export function AnimalCard({
  catalogue,
  animalId,
  levelId,
  onOpenAnimal,
  onBack,
  backToLookup = false,
}: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const animal = requireAnimal(catalogue, animalId);
  const beginner = levelId === "beginner";
  const [copied, setCopied] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const openAnimalRef = useRef(onOpenAnimal);
  useEffect(() => {
    openAnimalRef.current = onOpenAnimal;
  }, [onOpenAnimal]);
  // TT-29: set when Previous/Next (button or arrow key) changes the animal, so focus
  // moves to the new card heading once it renders.
  const focusHeadingOnChange = useRef(false);

  useEffect(() => {
    if (!focusHeadingOnChange.current) return;
    focusHeadingOnChange.current = false;
    headingRef.current?.focus();
  }, [animalId]);

  const lookalikes = animal.lookalikeIds.filter((id) => isAnimalInLevel(catalogue, levelId, id));
  const neighbours = neighbouringAnimals(catalogue, levelId, animalId);
  const previousAnimal = neighbours ? findAnimal(catalogue, neighbours.previous) : undefined;
  const nextAnimal = neighbours ? findAnimal(catalogue, neighbours.next) : undefined;

  const previousId = neighbours?.previous;
  const nextId = neighbours?.next;

  function openNeighbour(id: string): void {
    focusHeadingOnChange.current = true;
    openAnimalRef.current(id);
  }

  useEffect(() => {
    if (previousId === undefined || nextId === undefined) return;
    const onKey = (event: KeyboardEvent) => {
      const shortcutsOpen = document.querySelector("[data-shortcuts]") !== null;
      const direction = cardArrowDirection(event, shortcutsOpen);
      if (!direction) return;
      event.preventDefault();
      focusHeadingOnChange.current = true;
      openAnimalRef.current(direction === "previous" ? previousId : nextId);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previousId, nextId]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(formatAnimalText(animal, i18n.lang));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <article className="stack" aria-labelledby="card-heading">
      <section className="panel card-3d">
        <p className="eyebrow">
          {beginner
            ? animal.germanName !== animal.commonName
              ? animal.germanName
              : t("card.eyebrowFallback")
            : animal.scientificName}
        </p>
        <h2 id="card-heading" ref={headingRef} tabIndex={-1}>
          {animal.commonName}{" "}
          {beginner || animal.germanName === animal.commonName ? null : (
            <span className="de">({animal.germanName})</span>
          )}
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
            <h3>{t("card.look")}</h3>
            <dl className="facts">
              <div>
                <dt>{t("card.toesOrMarks")}</dt>
                <dd>
                  {t("card.usually", {
                    what:
                      animal.toes.lookup[0] === 2
                        ? t("card.twoHoofMarks")
                        : t("card.nToes", { n: animal.toes.lookup[0] ?? "" }),
                  })}
                </dd>
              </div>
              <div>
                <dt>{t("card.claws")}</dt>
                <dd>{t(`card.clawsPlain.${animal.claws.visible}`)}</dd>
              </div>
            </dl>
          </>
        ) : (
          <>
            <h3>{t("card.clues")}</h3>
            <dl className="facts">
              <div>
                <dt>{t("card.toes")}</dt>
                <dd>
                  {t("card.toesCount", { front: animal.toes.front, hind: animal.toes.hind })}{" "}
                  {animal.toes.note}
                </dd>
              </div>
              <div>
                <dt>{t("card.claws")}</dt>
                <dd>
                  {clawLabel(animal.claws.visible, i18n)}. {animal.claws.note}
                </dd>
              </div>
              <div>
                <dt>{t("card.width")}</dt>
                <dd>
                  {animal.widthCm.min}–{animal.widthCm.max} cm. {animal.widthCm.typical}
                </dd>
              </div>
              <div>
                <dt>{t("card.gait")}</dt>
                <dd>
                  {t("card.gaitTypically", {
                    gaitInline: t(`gait.${animal.gait.typical}.inline`),
                    gait: gaitLabel(animal.gait.typical, i18n),
                  })}{" "}
                  {animal.gait.note}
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
            <h3>{t(beginner ? "card.lookalikes.beginner" : "card.lookalikes.advanced")}</h3>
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
        {lookalikes.length > 0 ? (
          <LookalikeComparison
            key={animalId + ":" + levelId}
            catalogue={catalogue}
            animal={animal}
            lookalikes={lookalikes}
            beginner={beginner}
          />
        ) : null}
        {neighbours && previousAnimal && nextAnimal ? (
          <nav className="row wrap card-nav no-print" aria-label={t("card.nav.label")}>
            <button
              type="button"
              className="btn"
              onClick={() => openNeighbour(neighbours.previous)}
            >
              <span aria-hidden="true">← </span>
              {t("card.nav.previous")}
              <span className="muted">: {previousAnimal.commonName}</span>
            </button>
            <button type="button" className="btn" onClick={() => openNeighbour(neighbours.next)}>
              {t("card.nav.next")}
              <span className="muted">: {nextAnimal.commonName}</span>
              <span aria-hidden="true"> →</span>
            </button>
          </nav>
        ) : null}
        <div className="row no-print">
          <button type="button" className="btn" onClick={onBack}>
            {t(backToLookup ? "card.backToLookup" : "common.back")}
          </button>
          <button type="button" className="btn" onClick={() => void handleCopy()}>
            {copied ? t("common.copied") : t("common.copy")}
          </button>
          <button type="button" className="btn" onClick={() => window.print()}>
            {t("common.print")}
          </button>
          <span className="visually-hidden" role="status" aria-live="polite">
            {copied ? t("common.copied") : ""}
          </span>
        </div>
      </section>
    </article>
  );
}

/** TT-31: temporary side-by-side comparison. Nothing here is saved or counted as progress. */
function LookalikeComparison({
  catalogue,
  animal,
  lookalikes,
  beginner,
}: {
  catalogue: Catalogue;
  animal: Animal;
  lookalikes: readonly string[];
  beginner: boolean;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const selectId = useId();
  const [selected, setSelected] = useState("");
  const options = lookalikes.flatMap((id) => {
    const other = findAnimal(catalogue, id);
    return other ? [other] : [];
  });
  if (options.length === 0) return null;
  const chosen = options.find((other) => other.id === selected);
  const columns = chosen ? [animal, chosen] : [];

  const diagram = {
    label: t("card.compare.diagram"),
    render: (a: Animal): ReactNode => <TrackDiagram animal={a} className="diagram compact" />,
  };
  const rows: { label: string; render: (a: Animal) => ReactNode }[] = beginner
    ? [
        diagram,
        {
          label: t("card.toesOrMarks"),
          render: (a) =>
            t("card.usually", {
              what:
                a.toes.lookup[0] === 2
                  ? t("card.twoHoofMarks")
                  : t("card.nToes", { n: a.toes.lookup[0] ?? "" }),
            }),
        },
        { label: t("card.claws"), render: (a) => t(`card.clawsPlain.${a.claws.visible}`) },
      ]
    : [
        diagram,
        {
          label: t("card.toes"),
          render: (a) => (
            <>
              {t("card.toesCount", { front: a.toes.front, hind: a.toes.hind })} {a.toes.note}
            </>
          ),
        },
        {
          label: t("card.claws"),
          render: (a) => (
            <>
              {clawLabel(a.claws.visible, i18n)}. {a.claws.note}
            </>
          ),
        },
        {
          label: t("card.width"),
          render: (a) => (
            <>
              {a.widthCm.min}–{a.widthCm.max} cm. {a.widthCm.typical}
            </>
          ),
        },
        {
          label: t("card.gait"),
          render: (a) => (
            <>
              {t("card.gaitTypically", {
                gaitInline: t(`gait.${a.gait.typical}.inline`),
                gait: gaitLabel(a.gait.typical, i18n),
              })}{" "}
              {a.gait.note}
            </>
          ),
        },
      ];

  const caption = chosen
    ? t("card.compare.caption", { list: animal.commonName + " / " + chosen.commonName })
    : "";
  return (
    <div className="lookalike-compare">
      <div className="field">
        <label htmlFor={selectId}>{t("card.compare.label")}</label>
        <select
          id={selectId}
          className="theme-select"
          value={chosen?.id ?? ""}
          onChange={(event) => setSelected(event.target.value)}
        >
          <option value="">{t("card.compare.none")}</option>
          {options.map((other) => (
            <option key={other.id} value={other.id}>
              {other.commonName}
            </option>
          ))}
        </select>
      </div>
      {chosen ? (
        <div className="lookalike-compare-scroll" role="region" aria-label={caption} tabIndex={0}>
          <table className="lookalike-compare-table">
            <caption>{caption}</caption>
            <thead>
              <tr>
                <th scope="col">{t("card.compare.feature")}</th>
                {columns.map((a) => (
                  <th scope="col" key={a.id}>
                    {a.commonName}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  {columns.map((a) => (
                    <td key={a.id}>{row.render(a)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
