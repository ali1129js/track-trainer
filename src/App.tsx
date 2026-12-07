import { useEffect, useState } from "react";
import { loadCatalogue } from "./lib/animals";
import { isAnimalInLevel } from "./lib/levels";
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
import { LevelSwitch } from "./theme/LevelSwitch";
import { MotionToggle } from "./theme/MotionToggle";
import { SchemeSwitch } from "./theme/SchemeSwitch";
import { ThemePicker } from "./theme/ThemePicker";
import type { View } from "./lib/routes";
import { hashFor, parseHash } from "./lib/routes";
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
    typeof window === "undefined" ? { name: "home" } : parseHash(window.location.hash),
  );
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const locked = prefersReducedMotion();
  const pwaNotice = usePwaNotice();

  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => applyScheme(scheme), [scheme]);
  useEffect(() => applyMotion(motion), [motion]);

  useEffect(() => {
    const onHash = () => setView(parseHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadCatalogue()
      .then((data) => {
        if (!cancelled) setCatalogue(data);
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : "Could not load the animal data.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function go(next: View): void {
    const nextHash = hashFor(next);
    if (window.location.hash !== nextHash) window.location.hash = nextHash;
    setView(next);
  }

  function changeLevel(next: LevelId): void {
    setLevel(next);
    saveLevel(next);
    if (view.name === "card" && catalogue && !isAnimalInLevel(catalogue, next, view.id)) {
      go({ name: "list" });
    }
  }

  const labels = Object.fromEntries(
    (catalogue?.levels ?? []).map((item) => [item.id, item.label]),
  ) as Partial<Record<LevelId, string>>;

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="app">
        <header className="app-header">
          <div className="brand">
            <p className="wordmark">Track Trainer</p>
            <p className="tagline">Prints on a Brandenburg path</p>
            {pwaNotice ? <OfflineReadyNote /> : null}
          </div>
          <div className="controls">
            <LevelSwitch value={level} onChange={changeLevel} labels={labels} />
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
              <h2>The data file did not load</h2>
              <p>{error}</p>
            </section>
          ) : !catalogue ? (
            <section className="panel card-3d" aria-busy="true">
              <h2>Looking at the path…</h2>
              <p>Loading the animal file.</p>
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
              onHome={() => go({ name: "home" })}
              onOpenAnimal={(id) => go({ name: "card", id })}
              onMeasure={() => go({ name: "measure" })}
            />
          ) : view.name === "measure" ? (
            <Measure onLookup={() => go({ name: "lookup" })} onHome={() => go({ name: "home" })} />
          ) : view.name === "list" ? (
            <AnimalList
              catalogue={catalogue}
              levelId={level}
              onHome={() => go({ name: "home" })}
              onOpenAnimal={(id) => go({ name: "card", id })}
            />
          ) : view.name === "card" ? (
            isAnimalInLevel(catalogue, level, view.id) ? (
              <AnimalCard
                catalogue={catalogue}
                animalId={view.id}
                levelId={level}
                onBack={() => go({ name: "list" })}
                onOpenAnimal={(id) => go({ name: "card", id })}
              />
            ) : (
              <section className="panel card-3d">
                <h2>That animal is not in this set</h2>
                <p>
                  {level === "beginner"
                    ? "This card is in the Advanced set. Switch the level at the top, or go back to the beginner animals."
                    : "That name is not in the animal file."}
                </p>
                <button type="button" className="btn" onClick={() => go({ name: "list" })}>
                  See the animals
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
      <footer className="site-footer">
        <p>
          Field notes are for learning on a hike, not a guarantee. A single print, especially a
          large dog-like one, is not enough to name a wolf. Sources are in SOURCES.md.
        </p>
      </footer>
    </div>
  );
}
