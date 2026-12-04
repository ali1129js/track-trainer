import { useEffect, useState } from "react";
import { loadCatalogue } from "./lib/animals";
import { loadMotion, loadScheme, loadTheme, saveMotion, saveScheme, saveTheme } from "./lib/prefs";
import type { Motion, Scheme, Theme } from "./lib/prefs";
import type { Catalogue } from "./lib/schema";
import { applyMotion, applyScheme, applyTheme, prefersReducedMotion } from "./theme/apply";
import { MotionToggle } from "./theme/MotionToggle";
import { SchemeSwitch } from "./theme/SchemeSwitch";
import { ThemePicker } from "./theme/ThemePicker";
import type { View } from "./lib/routes";
import { hashFor, parseHash } from "./lib/routes";
import { AnimalCard } from "./screens/AnimalCard";
import { AnimalList } from "./screens/AnimalList";
import { Home } from "./screens/Home";
import { Lookup } from "./screens/Lookup";
import { Quiz } from "./screens/Quiz";

export function App() {
  const [theme, setTheme] = useState<Theme>(() => loadTheme());
  const [scheme, setScheme] = useState<Scheme>(() => loadScheme());
  const [motion, setMotion] = useState<Motion>(() => loadMotion());
  const [view, setView] = useState<View>(() =>
    typeof window === "undefined" ? { name: "home" } : parseHash(window.location.hash),
  );
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const locked = prefersReducedMotion();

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
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load the animal data.");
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
          </div>
          <div className="controls">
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
              catalogue={catalogue}
              onHome={() => go({ name: "home" })}
              onOpenAnimal={(id) => go({ name: "card", id })}
            />
          ) : view.name === "lookup" ? (
            <Lookup
              catalogue={catalogue}
              onHome={() => go({ name: "home" })}
              onOpenAnimal={(id) => go({ name: "card", id })}
            />
          ) : view.name === "list" ? (
            <AnimalList
              catalogue={catalogue}
              onHome={() => go({ name: "home" })}
              onOpenAnimal={(id) => go({ name: "card", id })}
            />
          ) : view.name === "card" ? (
            catalogue.animals.some((a) => a.id === view.id) ? (
              <AnimalCard
                catalogue={catalogue}
                animalId={view.id}
                onBack={() => go({ name: "list" })}
                onOpenAnimal={(id) => go({ name: "card", id })}
              />
            ) : (
              <section className="panel card-3d">
                <h2>That animal is not in this set</h2>
                <button type="button" className="btn" onClick={() => go({ name: "list" })}>
                  See the animals
                </button>
              </section>
            )
          ) : (
            <Home
              catalogue={catalogue}
              onQuiz={() => go({ name: "quiz" })}
              onLookup={() => go({ name: "lookup" })}
              onBrowse={() => go({ name: "list" })}
            />
          )}
        </main>
      </div>
      <footer className="site-footer">
        <p>
          Local preview only. Field notes are for learning on a hike, not a guarantee. A single
          print, especially a large dog-like one, is not enough to name a wolf. Sources are in
          SOURCES.md.
        </p>
      </footer>
    </div>
  );
}
