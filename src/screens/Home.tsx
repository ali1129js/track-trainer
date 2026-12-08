import { useI18n } from "../i18n/useI18n";
import { findLevel } from "../lib/levels";
import { formatProgressLine, loadProgress, progressForLevel } from "../lib/progress";
import type { Catalogue, LevelId } from "../lib/schema";

interface Props {
  catalogue: Catalogue;
  levelId: LevelId;
  onQuiz: () => void;
  onLookup: () => void;
  onBrowse: () => void;
  onMeasure?: () => void;
}

export function Home({ catalogue, levelId, onQuiz, onLookup, onBrowse, onMeasure }: Props) {
  const { t } = useI18n();
  const beginner = levelId === "beginner";
  const mode = beginner ? "beginner" : "advanced";
  const level = findLevel(catalogue, levelId);
  return (
    <div className="stack">
      <section className="panel card-3d" aria-labelledby="home-heading">
        <p className="eyebrow">{t(`home.${mode}.eyebrow`)}</p>
        <h2 id="home-heading">{t("home.heading")}</h2>
        {beginner ? (
          <p>{t("home.beginner.body")}</p>
        ) : (
          <>
            <p>{t("home.advanced.body1")}</p>
            <p>{t("home.advanced.body2")}</p>
            <p className="muted">{catalogue.measurementNote}</p>
          </>
        )}
        <HomeProgress levelId={levelId} label={level?.label ?? t(`level.${mode}`)} />
      </section>
      <ul className="action-grid">
        <li>
          <button type="button" className="action-card card-3d" onClick={onQuiz}>
            <h3>{t("home.quiz.title")}</h3>
            <p>{t(`home.quiz.${mode}`)}</p>
          </button>
        </li>
        <li>
          <button type="button" className="action-card card-3d" onClick={onLookup}>
            <h3>{t("home.lookup.title")}</h3>
            <p>{t(`home.lookup.${mode}`)}</p>
          </button>
        </li>
        <li>
          <button type="button" className="action-card card-3d" onClick={onBrowse}>
            <h3>{t("home.cards.title")}</h3>
            <p>{t(`home.cards.${mode}`)}</p>
          </button>
        </li>
        {!beginner && onMeasure ? (
          <li>
            <button type="button" className="action-card card-3d" onClick={onMeasure}>
              <h3>{t("home.measure.title")}</h3>
              <p>{t("home.measure.body")}</p>
            </button>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

function HomeProgress({ levelId, label }: { levelId: LevelId; label: string }) {
  const i18n = useI18n();
  const summary = progressForLevel(loadProgress(), levelId);
  if (!summary) return null;
  return (
    <p className="progress-line" data-testid="home-progress">
      {formatProgressLine(summary, label, i18n)}
    </p>
  );
}
