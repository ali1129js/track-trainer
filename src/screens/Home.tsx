import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { useI18n } from "../i18n/useI18n";
import { findLevel } from "../lib/levels";
import {
  exportProgressBackup,
  formatProgressLine,
  importProgressBackup,
  loadProgress,
  progressForLevel,
} from "../lib/progress";
import { progressToCsv } from "../lib/progressCsv";
import {
  copyProgressMarkdown,
  downloadProgressMarkdown,
  progressToMarkdown,
} from "../lib/progressMarkdown";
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
  const { lang, t } = useI18n();
  const beginner = levelId === "beginner";
  const mode = beginner ? "beginner" : "advanced";
  const level = findLevel(catalogue, levelId);
  const [revision, setRevision] = useState(0);
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleExport() {
    const json = exportProgressBackup();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "track-trainer-progress.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setBackupStatus(t("home.backup.exported"));
  }

  function handleExportCsv() {
    const csv = progressToCsv(loadProgress());
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "track-trainer-progress.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setBackupStatus(t("home.backup.csvExported"));
  }

  async function handleCopyMarkdown() {
    const md = progressToMarkdown(loadProgress(), lang);
    const ok = await copyProgressMarkdown(md);
    setBackupStatus(t(ok ? "home.backup.mdCopied" : "home.backup.mdCopyFailed"));
  }

  function handleDownloadMarkdown() {
    // Same text as Copy as Markdown, in the current language.
    downloadProgressMarkdown(progressToMarkdown(loadProgress(), lang));
    setBackupStatus(t("home.backup.mdDownloaded"));
  }

  async function handleImportChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const result = importProgressBackup(text);
      if (!result.ok) {
        setBackupStatus(t("home.backup.invalid"));
        return;
      }
      setRevision((r) => r + 1);
      setBackupStatus(t("home.backup.imported"));
    } catch {
      setBackupStatus(t("home.backup.invalid"));
    }
  }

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
        <HomeProgress key={revision} levelId={levelId} label={level?.label ?? t(`level.${mode}`)} />
        <div className="row" style={{ gap: "0.5rem", marginTop: "0.75rem", flexWrap: "wrap" }}>
          <button type="button" className="btn" onClick={handleExport}>
            {t("home.backup.export")}
          </button>
          <button type="button" className="btn" onClick={handleExportCsv}>
            {t("home.backup.exportCsv")}
          </button>
          <button type="button" className="btn" onClick={() => void handleCopyMarkdown()}>
            {t("home.backup.copyMarkdown")}
          </button>
          <button type="button" className="btn" onClick={handleDownloadMarkdown}>
            {t("home.backup.downloadMarkdown")}
          </button>
          <button type="button" className="btn" onClick={() => fileInputRef.current?.click()}>
            {t("home.backup.import")}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            aria-label={t("home.backup.import")}
            style={{ display: "none" }}
            onChange={(event) => {
              void handleImportChange(event);
            }}
          />
        </div>
        {backupStatus ? (
          <p className="muted" role="status" style={{ marginTop: "0.5rem" }}>
            {backupStatus}
          </p>
        ) : null}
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
