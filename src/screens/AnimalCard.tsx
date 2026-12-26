import { useEffect, useRef, useState } from "react";
import { TrailDiagram } from "../components/TrailDiagram";
import { formatAnimalText } from "../lib/animalText";
import { useI18n } from "../i18n/useI18n";
import { findAnimal, requireAnimal } from "../lib/animals";
import { isAnimalInLevel } from "../lib/levels";
import { neighbouringAnimals } from "../lib/cardNav";
import { cardArrowDirection } from "../lib/shortcuts";
import type { Catalogue, LevelId } from "../lib/schema";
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
}

export function AnimalCard({ catalogue, animalId, levelId, onOpenAnimal, onBack }: Props) {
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
            {t("common.back")}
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
