import { TrailDiagram } from "../components/TrailDiagram";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n/useI18n";
import type { GaitPattern, LevelId, WidthBucket } from "../lib/schema";
import type { Catalogue } from "../lib/schema";
import {
  BEGINNER_TOE_OPTIONS,
  EMPTY_CLUES,
  TOE_OPTIONS,
  gaitLabel,
  narrowCatalogue,
  widthLabel,
} from "../lib/lookup";
import type { ClawAnswer, LookupClues, PrintKind } from "../lib/lookup";
import { scopedCatalogue } from "../lib/levels";
import { CluePills } from "../components/CluePills";
import { TrackDiagram } from "../components/TrackDiagram";

interface Props {
  catalogue: Catalogue;
  levelId: LevelId;
  onOpenAnimal: (id: string) => void;
  onHome: () => void;
  onMeasure?: () => void;
  /** Controlled clues, when the app keeps them while other screens are open. */
  clues?: LookupClues;
  onCluesChange?: (change: (current: LookupClues) => LookupClues) => void;
  focusAnimalId?: string | null;
}

export function Lookup({
  catalogue,
  levelId,
  onOpenAnimal,
  onHome,
  onMeasure,
  clues: controlledClues,
  onCluesChange,
  focusAnimalId = null,
}: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const [localClues, setLocalClues] = useState<LookupClues>(EMPTY_CLUES);
  const clues = controlledClues ?? localClues;
  const setClues = onCluesChange ?? setLocalClues;
  const resultsRef = useRef<HTMLUListElement>(null);
  const widthRef = useRef<HTMLFieldSetElement>(null);

  useEffect(() => {
    if (focusAnimalId === null) return;
    const buttons = resultsRef.current?.querySelectorAll<HTMLButtonElement>(
      "button[data-lookup-animal]",
    );
    Array.from(buttons ?? [])
      .find((button) => button.dataset.lookupAnimal === focusAnimalId)
      ?.focus();
  }, [focusAnimalId]);
  const beginner = levelId === "beginner";
  const scoped = scopedCatalogue(catalogue, levelId);
  const result = narrowCatalogue(scoped, clues, i18n);
  const mode = beginner ? "beginner" : "advanced";
  const toeOptions = beginner ? BEGINNER_TOE_OPTIONS : TOE_OPTIONS;

  return (
    <div className="stack">
      <section className="panel card-3d" aria-labelledby="lookup-heading">
        <p className="eyebrow">{t("lookup.eyebrow")}</p>
        <h2 id="lookup-heading">{t(`lookup.heading.${mode}`)}</h2>
        <p>{t(`lookup.intro.${mode}`)}</p>
        <div className="clue-questions">
          <fieldset>
            <legend>{t("lookup.q.toes")}</legend>
            <div className="segmented wrap">
              {toeOptions.map((n) => (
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
                {t("common.notSure")}
              </button>
            </div>
          </fieldset>
          <fieldset>
            <legend>{t("lookup.q.claws")}</legend>
            <div className="segmented wrap">
              {(["yes", "no", "unsure"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className="segment"
                  aria-pressed={clues.claws === value}
                  onClick={() => setClues((c) => ({ ...c, claws: value satisfies ClawAnswer }))}
                >
                  {t(
                    value === "unsure"
                      ? "common.notSure"
                      : value === "yes"
                        ? "common.yes"
                        : "common.no",
                  )}
                </button>
              ))}
            </div>
          </fieldset>
          {beginner ? (
            <fieldset>
              <legend>{t("lookup.q.kind")}</legend>
              <div className="segmented wrap">
                {(["hoof", "paw", "unsure"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    className="segment"
                    aria-pressed={clues.kind === value}
                    onClick={() =>
                      setClues((c) => ({ ...c, kind: value satisfies PrintKind | "unsure" }))
                    }
                  >
                    {t(
                      value === "unsure"
                        ? "common.notSure"
                        : value === "hoof"
                          ? "lookup.kind.hoof"
                          : "lookup.kind.paw",
                    )}
                  </button>
                ))}
              </div>
            </fieldset>
          ) : (
            <>
              <fieldset>
                <legend>{t("lookup.q.gait")}</legend>
                <div className="segmented wrap">
                  {(["straight-line", "pairs", "groups-of-4"] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      className="segment"
                      aria-pressed={clues.gait === value}
                      onClick={() => setClues((c) => ({ ...c, gait: value satisfies GaitPattern }))}
                    >
                      {gaitLabel(value, i18n)}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="segment"
                    aria-pressed={clues.gait === "unsure"}
                    onClick={() => setClues((c) => ({ ...c, gait: "unsure" }))}
                  >
                    {t("common.notSure")}
                  </button>
                </div>
                <details className="trail-help">
                  <summary>{t("trail.helpSummary")}</summary>
                  <div className="trail-help-grid">
                    {(["straight-line", "pairs", "groups-of-4"] as const).map((p) => (
                      <TrailDiagram key={p} pattern={p} compact />
                    ))}
                  </div>
                  <p className="muted">{t("trail.helpNote")}</p>
                </details>
                <p className="hint">{t("trail.helpHint")}</p>
              </fieldset>
            </>
          )}
          {!beginner || clues.measurement ? (
            <fieldset ref={widthRef} tabIndex={-1}>
              <legend>{t("lookup.q.width")}</legend>
              {clues.measurement ? (
                <div className="stack" data-testid="carried-measurement">
                  <p>
                    {t(
                      clues.measurement.source === "photo"
                        ? "lookup.carried.photo"
                        : "lookup.carried.manual",
                      {
                        cm: i18n.num(clues.measurement.cm),
                        low: i18n.num(clues.measurement.lowCm),
                        high: i18n.num(clues.measurement.highCm),
                      },
                    )}
                  </p>
                  {clues.measurement.buckets.length > 1 ? (
                    <>
                      <p>{t("lookup.carried.choose")}</p>
                      <div
                        className="row wrap"
                        role="group"
                        aria-label={t("lookup.carried.options")}
                      >
                        {clues.measurement.buckets.map((value) => (
                          <button
                            key={value}
                            type="button"
                            className="btn"
                            aria-pressed={clues.width === value}
                            onClick={() => setClues((c) => ({ ...c, width: value }))}
                          >
                            {widthLabel(value, i18n)}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : null}
                  <div className="row wrap no-print">
                    <button
                      type="button"
                      className="link-button"
                      onClick={() =>
                        widthRef.current
                          ?.querySelector<HTMLButtonElement>("[data-width-choice]")
                          ?.focus()
                      }
                    >
                      {t("lookup.carried.change")}
                    </button>
                    <button
                      type="button"
                      className="link-button"
                      onClick={() =>
                        setClues((c) => {
                          const next = { ...c, width: null };
                          delete next.measurement;
                          return next;
                        })
                      }
                    >
                      {t("lookup.carried.clear")}
                    </button>
                  </div>
                </div>
              ) : null}
              <div className="segmented wrap">
                {(["under-4", "4-to-6", "over-6"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    className="segment"
                    data-width-choice=""
                    aria-pressed={clues.width === value}
                    onClick={() => setClues((c) => ({ ...c, width: value satisfies WidthBucket }))}
                  >
                    {widthLabel(value, i18n)}
                  </button>
                ))}
                <button
                  type="button"
                  className="segment"
                  aria-pressed={clues.width === "unsure"}
                  onClick={() => setClues((c) => ({ ...c, width: "unsure" }))}
                >
                  {t("common.notSure")}
                </button>
              </div>
              {onMeasure ? (
                <button type="button" className="link-button" onClick={onMeasure}>
                  {t("lookup.measureLink")}
                </button>
              ) : null}
            </fieldset>
          ) : null}
        </div>
        <div className="row no-print">
          <button type="button" className="btn" onClick={() => setClues(() => EMPTY_CLUES)}>
            {t("lookup.clear")}
          </button>
          <button type="button" className="btn" onClick={() => window.print()}>
            {t("common.print")}
          </button>
          <button type="button" className="btn" onClick={onHome}>
            {t("common.backToStart")}
          </button>
        </div>
      </section>
      <section
        className="panel card-3d"
        aria-labelledby="lookup-results"
        data-testid="lookup-results"
      >
        <h2 id="lookup-results">
          {result.asked === 0
            ? i18n.tn("lookup.all", result.candidates.length)
            : result.candidates.length === 0
              ? t("lookup.none")
              : i18n.tn("lookup.fit", result.candidates.length)}
        </h2>
        {result.candidates.length === 0 ? (
          <p>{t(`lookup.noMatch.${mode}`)}</p>
        ) : (
          <ul className="card-grid" ref={resultsRef}>
            {result.candidates.map((row) => (
              <li key={row.animal.id}>
                <button
                  type="button"
                  className="mini-card card-3d"
                  data-lookup-animal={row.animal.id}
                  onClick={() => onOpenAnimal(row.animal.id)}
                >
                  <TrackDiagram animal={row.animal} className="diagram compact" />
                  <h3>
                    {row.animal.commonName}{" "}
                    {row.animal.germanName !== row.animal.commonName ? (
                      <span className="de">{row.animal.germanName}</span>
                    ) : null}
                  </h3>
                  {beginner ? (
                    <p>{row.animal.beginnerSummary ?? row.reasons[0]}</p>
                  ) : (
                    <>
                      <CluePills animal={row.animal} />
                      {row.reasons.length > 0 ? <p className="muted">{row.reasons[0]}</p> : null}
                    </>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
        {result.excluded.length > 0 ? (
          <details className="excluded">
            <summary>{t("lookup.ruledOut", { n: result.excluded.length })}</summary>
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
