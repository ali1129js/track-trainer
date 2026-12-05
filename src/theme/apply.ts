import { DEFAULT_SCHEME, DEFAULT_THEME } from "../lib/prefs";
import type { Motion, Scheme, Theme } from "../lib/prefs";

const REDUCE = "(prefers-reduced-motion: reduce)";

type Match = (query: string) => { matches: boolean };
const browserMatch: Match = (q) => window.matchMedia(q);

/** True when the operating system asks for reduced motion. */
export function prefersReducedMotion(match: Match = browserMatch): boolean {
  return match(REDUCE).matches;
}

/** Reduced motion always wins over the saved choice. */
export function effectiveMotion(stored: Motion, match: Match = browserMatch): Motion {
  return prefersReducedMotion(match) ? "static" : stored;
}

export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  root.dataset.theme = theme;
}

export function applyScheme(scheme: Scheme, root: HTMLElement = document.documentElement): void {
  root.dataset.scheme = scheme;
  root.style.colorScheme = scheme;
}

/** Motion is only on when the page says so: data-motion="animated" on the root element. */
export function applyMotion(
  stored: Motion,
  root: HTMLElement = document.documentElement,
  match: Match = browserMatch,
): void {
  root.dataset.motion = effectiveMotion(stored, match);
}

/**
 * Inline bootstrap for index.html, run before paint so the first frame is already Gloss dark
 * (or the visitor's saved choices). Keep in sync with loadTheme / loadScheme / loadMotion.
 */
export const THEME_BOOTSTRAP = `(function(){function read(key,list,fallback){try{var raw=localStorage.getItem(key);if(raw==null)return fallback;var value=JSON.parse(raw);return list.indexOf(value)>=0?value:fallback;}catch(e){return fallback;}}function fromPrefs(list,field,fallback){try{var raw=localStorage.getItem("track-trainer.prefs");if(raw==null)return fallback;var p=JSON.parse(raw);if(!p||typeof p!=="object")return fallback;return list.indexOf(p[field])>=0?p[field]:fallback;}catch(e){return fallback;}}var themes=["clay","nordic","gloss","neon"];var schemes=["light","dark"];var motions=["static","animated"];var theme=fromPrefs(themes,"theme",read("track-trainer.theme",themes,"${DEFAULT_THEME}"));var scheme=fromPrefs(schemes,"scheme",read("track-trainer.scheme",schemes,"${DEFAULT_SCHEME}"));var motion=fromPrefs(motions,"motion",read("track-trainer.motion",motions,"static"));try{if(matchMedia("(prefers-reduced-motion: reduce)").matches)motion="static";}catch(e){motion="static";}var root=document.documentElement;root.dataset.theme=theme;root.dataset.scheme=scheme;root.dataset.motion=motion;root.style.colorScheme=scheme;})();`;
