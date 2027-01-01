import { useEffect, useMemo, useRef, useState } from "react";
import { SHORTCUTS, isHelpKey } from "./lib/shortcuts";
import { applyOverlay, loadOverlay } from "./i18n/content";
import type { ContentOverlay } from "./i18n/content";
import { I18nProvider } from "./i18n/I18nContext";
import { applyLang, loadLang, saveLang } from "./i18n/lang";
import type { Lang } from "./i18n/lang";
import { createI18n } from "./i18n/strings";
import { loadCatalogue } from "./lib/animals";
import { isAnimalInLevel } from "./lib/levels";
import { widthForMeasurement } from "./lib/measure";
import type { CarriedMeasurement } from "./lib/measure";
import { EMPTY_CLUES } from "./lib/lookup";
import type { LookupClues } from "./lib/lookup";
import {
  loadLevel,
  loadMotion,
  loadScheme,
  loadTheme,
  saveLevel,
  saveMotion,
  saveScheme,
  saveTheme,
} from "./lib/prefs";
import type { Motion, Scheme, Theme } from "./lib/prefs";
import type { Catalogue, LevelId } from "./lib/schema";
import { applyMotion, applyScheme, applyTheme, prefersReducedMotion } from "./theme/apply";
import { LangSwitch } from "./theme/LangSwitch";
import { LevelSwitch } from "./theme/LevelSwitch";
import { MotionToggle } from "./theme/MotionToggle";
import { SchemeSwitch } from "./theme/SchemeSwitch";
import { ThemePicker } from "./theme/ThemePicker";
import type { View } from "./lib/routes";
import {
  buildListQueryUrl,
  buildViewUrl,
  parseHash,
  readListQuery,
  resolveInitialView,
} from "./lib/routes";
import { OfflineReadyNote, UpdateReadyBanner } from "./components/PwaStatus";
import { usePwaNotice } from "./lib/usePwaNotice";
import { AnimalCard } from "./screens/AnimalCard";
import { AnimalList } from "./screens/AnimalList";
import { Home } from "./screens/Home";
import { Lookup } from "./screens/Lookup";
import { Measure } from "./screens/Measure";
import { Quiz } from "./screens/Quiz";

export function App() {
  const [theme, setTheme] = useState<Theme>(() => loadTheme());
  const [scheme, setScheme] = useState<Scheme>(() => loadScheme());
  const [motion, setMotion] = useState<Motion>(() => loadMotion());
  const [level, setLevel] = useState<LevelId>(() => loadLevel());
  const [view, setView] = useState<View>(() =>
    typeof window === "undefined"
      ? { name: "home" }
      : resolveInitialView(window.location.search, window.location.hash),
  );
  const [lang, setLang] = useState<Lang>(() => loadLang());
  const [listQuery, setListQuery] = useState<string>(() =>
    typeof window === "undefined" ? "" : readListQuery(window.location.search),
  );
  // TT-32: lookup clues and the return path live only in memory.
  const [lookupClues, setLookupClues] = useState<LookupClues>(EMPTY_CLUES);
  const [lookupAnimal, setLookupAnimal] = useState<string | null>(null);
  const [lookupFocus, setLookupFocus] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const helpOpenerRef = useRef<HTMLElement | null>(null);
  const helpCloseRef = useRef<HTMLButtonElement | null>(null);
  const [baseCatalogue, setBaseCatalogue] = useState<Catalogue | null>(null);
  const [overlay, setOverlay] = useState<ContentOverlay | null>(null);
  const [error, setError] = useState<string | null>(null);
  const locked = prefersReducedMotion();
  const pwaNotice = usePwaNotice();

  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => applyScheme(scheme), [scheme]);
  useEffect(() => applyMotion(motion), [motion]);
  useEffect(() => {
    applyLang(lang);
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", createI18n(lang).t("app.metaDescription"));
  }, [lang]);

  // Translated content is an overlay on the English file. If it cannot load, English shows instead.
  useEffect(() => {
    if (!baseCatalogue || lang === "en") return;
    let cancelled = false;
    void loadOverlay(lang, baseCatalogue).then((loaded) => {
      if (!cancelled) setOverlay(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [lang, baseCatalogue]);

  const catalogue = useMemo(
    () =>
      baseCatalogue && overlay && overlay.lang === lang
        ? applyOverlay(baseCatalogue, overlay)
        : baseCatalogue,
    [baseCatalogue, overlay, lang],
  );
  const i18n = useMemo(() => createI18n(lang), [lang]);
  // English and German names from the untranslated file, so a search matches either language.
  const englishNamesById = useMemo(
    () =>
      new Map<string, readonly string[]>(
        (baseCatalogue?.animals ?? []).map((animal) => [
          animal.id,
          [animal.commonName, animal.germanName],
        ]),
      ),
    [baseCatalogue],
  );

  function clearLookup(): void {
    setLookupClues(EMPTY_CLUES);
    setLookupAnimal(null);
    setLookupFocus(null);
  }

  useEffect(() => {
    // A direct link in the browser starts an independent view.
    const onHash = () => {
      const next = parseHash(window.location.hash);
      setLookupClues(EMPTY_CLUES);
      setLookupAnimal(null);
      setLookupFocus(null);
      setView(next);
      window.history.replaceState(
        null,
        "",
        buildViewUrl(window.location.pathname, window.location.search, next),
      );
      if (next.name !== "list") setListQuery("");
    };
    const onPopState = () => {
      setLookupClues(EMPTY_CLUES);
      setLookupAnimal(null);
      setLookupFocus(null);
      setView(resolveInitialView(window.location.search, window.location.hash));
      setListQuery(readListQuery(window.location.search));
    };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadCatalogue()
      .then((data) => {
        if (!cancelled) setBaseCatalogue(data);
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setError(
            err instanceof Error ? err.message : createI18n(loadLang()).t("app.loadErrorFallback"),
          );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function go(next: View): void {
    window.history.replaceState(
      null,
      "",
      buildViewUrl(window.location.pathname, window.location.search, next),
    );
    setView(next);
    setLookupFocus(null);
    if (next.name === "home" || next.name === "quiz" || next.name === "list") clearLookup();
    if (next.name !== "list") setListQuery("");
  }

  function changeListQuery(next: string): void {
    window.history.replaceState(
      null,
      "",
      buildListQueryUrl(
        window.location.pathname,
        window.location.search,
        window.location.hash,
        next,
      ),
    );
    setListQuery(next);
  }

  function changeLevel(next: LevelId): void {
    if (next !== level) clearLookup();
    setLevel(next);
    saveLevel(next);
    if (view.name === "card" && catalogue && !isAnimalInLevel(catalogue, next, view.id)) {
      go({ name: "list" });
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && helpOpen) {
        event.preventDefault();
        setHelpOpen(false);
        return;
      }
      if (!isHelpKey(event)) return;
      event.preventDefault();
      if (!helpOpen && document.activeElement instanceof HTMLElement) {
        helpOpenerRef.current = document.activeElement;
      }
      setHelpOpen((open) => !open);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [helpOpen]);

  const wasHelpOpen = useRef(false);
  useEffect(() => {
    if (helpOpen) {
      helpCloseRef.current?.focus();
    } else if (wasHelpOpen.current) {
      const opener = helpOpenerRef.current;
      if (opener?.isConnected) opener.focus();
    }
    wasHelpOpen.current = helpOpen;
  }, [helpOpen]);

  const labels = Object.fromEntries(
    (catalogue?.levels ?? []).map((item) => [item.id, item.label]),
  ) as Partial<Record<LevelId, string>>;

  return (
    <I18nProvider lang={lang}>
      <div className="shell">
        <a className="skip-link" href="#main">
          {i18n.t("app.skip")}
        </a>
        <div className="app">
          <header className="app-header">
            <div className="brand">
              <h1 className="wordmark">Track Trainer</h1>
              <p className="tagline">{i18n.t("app.tagline")}</p>
              {pwaNotice ? <OfflineReadyNote /> : null}
            </div>
            <div className="controls">
              <LevelSwitch value={level} onChange={changeLevel} labels={labels} />
              <LangSwitch
                value={lang}
                onChange={(next) => {
                  setLang(next);
                  saveLang(next);
                }}
              />
              <ThemePicker
                value={theme}
                onChange={(next) => {
                  setTheme(next);
                  saveTheme(next);
                }}
              />
              <SchemeSwitch
                value={scheme}
                onChange={(next) => {
                  setScheme(next);
                  saveScheme(next);
                }}
              />
              <button
                type="button"
                className="btn shortcuts-btn"
                aria-haspopup="dialog"
                onClick={(event) => {
                  helpOpenerRef.current = event.currentTarget;
                  setHelpOpen(true);
                }}
              >
                {i18n.t("shortcuts.button")}
              </button>
              <MotionToggle
                value={motion}
                locked={locked}
                onChange={(next) => {
                  setMotion(next);
                  saveMotion(next);
                }}
              />
            </div>
          </header>
          {pwaNotice === "update-ready" ? <UpdateReadyBanner /> : null}
          <main id="main">
            {error ? (
              <section className="panel card-3d">
                <h2>{i18n.t("app.loadErrorTitle")}</h2>
                <p>{error}</p>
              </section>
            ) : !catalogue ? (
              <section className="panel card-3d" aria-busy="true">
                <h2>{i18n.t("app.loadingTitle")}</h2>
                <p>{i18n.t("app.loadingBody")}</p>
              </section>
            ) : view.name === "quiz" ? (
              <Quiz
                key={level}
                catalogue={catalogue}
                levelId={level}
                onHome={() => go({ name: "home" })}
                onOpenAnimal={(id) => go({ name: "card", id })}
              />
            ) : view.name === "lookup" ? (
              <Lookup
                key={level}
                catalogue={catalogue}
                levelId={level}
                clues={lookupClues}
                onCluesChange={setLookupClues}
                focusAnimalId={lookupFocus}
                onHome={() => go({ name: "home" })}
                onOpenAnimal={(id) => {
                  go({ name: "card", id });
                  setLookupAnimal(id);
                }}
                onMeasure={() => go({ name: "measure" })}
              />
            ) : view.name === "measure" ? (
              <Measure
                onLookup={(measurement?: CarriedMeasurement) => {
                  if (measurement) {
                    setLookupClues((current) => ({
                      ...current,
                      width: widthForMeasurement(measurement),
                      measurement,
                    }));
                  }
                  go({ name: "lookup" });
                }}
                onHome={() => go({ name: "home" })}
              />
            ) : view.name === "list" ? (
              <AnimalList
                catalogue={catalogue}
                levelId={level}
                onHome={() => go({ name: "home" })}
                onOpenAnimal={(id) => go({ name: "card", id })}
                query={listQuery}
                onQueryChange={changeListQuery}
                extraNamesById={englishNamesById}
              />
            ) : view.name === "card" ? (
              isAnimalInLevel(catalogue, level, view.id) ? (
                <AnimalCard
                  catalogue={catalogue}
                  animalId={view.id}
                  levelId={level}
                  backToLookup={lookupAnimal !== null}
                  onBack={() => {
                    if (lookupAnimal !== null) {
                      go({ name: "lookup" });
                      setLookupFocus(lookupAnimal);
                    } else {
                      go({ name: "list" });
                    }
                  }}
                  onOpenAnimal={(id) => go({ name: "card", id })}
                />
              ) : (
                <section className="panel card-3d">
                  <h2>{i18n.t("app.notInSetTitle")}</h2>
                  <p>
                    {level === "beginner"
                      ? i18n.t("app.notInSetAdvanced")
                      : i18n.t("app.notInSetUnknown")}
                  </p>
                  <button type="button" className="btn" onClick={() => go({ name: "list" })}>
                    {i18n.t("app.seeAnimals")}
                  </button>
                </section>
              )
            ) : (
              <Home
                catalogue={catalogue}
                levelId={level}
                onQuiz={() => go({ name: "quiz" })}
                onLookup={() => go({ name: "lookup" })}
                onBrowse={() => go({ name: "list" })}
                onMeasure={() => go({ name: "measure" })}
              />
            )}
          </main>
        </div>
        {helpOpen ? (
          <div
            className="panel card-3d shortcuts-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortcuts-title"
            data-shortcuts=""
          >
            <h2 id="shortcuts-title">{i18n.t("shortcuts.title")}</h2>
            <dl>
              {SHORTCUTS.map((item) => (
                <div key={item.keys}>
                  <dt>
                    <kbd>{item.keys}</kbd>
                  </dt>
                  <dd>{i18n.t(item.labelKey)}</dd>
                </div>
              ))}
            </dl>
            <button
              ref={helpCloseRef}
              type="button"
              className="btn"
              onClick={() => setHelpOpen(false)}
            >
              {i18n.t("shortcuts.closeButton")}
            </button>
          </div>
        ) : null}
        <footer className="site-footer">
          <p>{i18n.t("app.footer")}</p>
        </footer>
      </div>
    </I18nProvider>
  );
}
