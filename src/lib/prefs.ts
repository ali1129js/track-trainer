import { z } from "zod";
import { LevelIdSchema } from "./schema";
import type { LevelId } from "./schema";

export const SCHEMES = ["light", "dark"] as const;
export const MOTIONS = ["static", "animated"] as const;
export const THEMES = ["clay", "nordic", "gloss", "neon"] as const;
export const LEVELS = ["beginner", "advanced"] as const;

export const SchemeSchema = z.enum(SCHEMES);
export const MotionSchema = z.enum(MOTIONS);
export const ThemeSchema = z.enum(THEMES);

export type Scheme = z.infer<typeof SchemeSchema>;
export type Motion = z.infer<typeof MotionSchema>;
export type Theme = z.infer<typeof ThemeSchema>;
export type { LevelId };

/** Gloss is the default (in dark). Change this one line to switch. */
export const DEFAULT_THEME: Theme = "gloss";
/** First-time visitors get dark. The operating system is not followed. */
export const DEFAULT_SCHEME: Scheme = "dark";
/** First-time visitors start on Beginner. */
export const DEFAULT_LEVEL: LevelId = "beginner";
export const DEFAULT_MOTION: Motion = "static";

export const PREFS_STORAGE_VERSION = 1;
export const PREFS_KEY = "track-trainer.prefs";

/** Legacy single-value keys. Migration reads them and never deletes them. */
export const SCHEME_KEY = "track-trainer.scheme";
export const MOTION_KEY = "track-trainer.motion";
export const THEME_KEY = "track-trainer.theme";

export const THEME_LABELS: Readonly<Record<Theme, string>> = {
  clay: "Clay",
  nordic: "Nordic",
  gloss: "Gloss",
  neon: "Neon (optional)",
};

export const LEVEL_LABELS: Readonly<Record<LevelId, string>> = {
  beginner: "Beginner",
  advanced: "Advanced",
};

export interface SavedPrefs {
  version: typeof PREFS_STORAGE_VERSION;
  theme: Theme;
  scheme: Scheme;
  motion: Motion;
  level: LevelId;
}

export const PrefsV1Schema = z.object({
  version: z.literal(1),
  theme: ThemeSchema,
  scheme: SchemeSchema,
  motion: MotionSchema,
  level: LevelIdSchema,
});

const defaults: SavedPrefs = {
  version: PREFS_STORAGE_VERSION,
  theme: DEFAULT_THEME,
  scheme: DEFAULT_SCHEME,
  motion: DEFAULT_MOTION,
  level: DEFAULT_LEVEL,
};

function parseLegacyString<T>(key: string, schema: z.ZodType<T>): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return undefined;
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

function hasLegacyKeys(): boolean {
  try {
    return [THEME_KEY, SCHEME_KEY, MOTION_KEY].some((key) => localStorage.getItem(key) !== null);
  } catch {
    return false;
  }
}

function readLegacy(): Partial<SavedPrefs> {
  const partial: Partial<SavedPrefs> = {};
  const theme = parseLegacyString(THEME_KEY, ThemeSchema);
  const scheme = parseLegacyString(SCHEME_KEY, SchemeSchema);
  const motion = parseLegacyString(MOTION_KEY, MotionSchema);
  if (theme) partial.theme = theme;
  if (scheme) partial.scheme = scheme;
  if (motion) partial.motion = motion;
  return partial;
}

/** Keep unreadable data under a timestamped backup key. Never delete the original. */
export function backupPrefs(raw: string, stamp = Date.now()): string | null {
  const key = `${PREFS_KEY}.backup.${stamp}`;
  try {
    localStorage.setItem(key, raw);
    return key;
  } catch {
    return null;
  }
}

function writePrefsBlob(prefs: SavedPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Storage can be blocked (private mode); the choice then only lasts for this visit.
  }
}

function coalesce(partial: Partial<SavedPrefs>): SavedPrefs {
  return {
    version: PREFS_STORAGE_VERSION,
    theme: partial.theme ?? defaults.theme,
    scheme: partial.scheme ?? defaults.scheme,
    motion: partial.motion ?? defaults.motion,
    level: partial.level ?? defaults.level,
  };
}

/**
 * Read whatever can be salvaged from a versioned blob. Unknown or broken fields
 * fall back; valid fields are kept. Returns null only when the value is not an object.
 */
function salvage(raw: unknown): Partial<SavedPrefs> | null {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const theme = ThemeSchema.safeParse(rec.theme);
  const scheme = SchemeSchema.safeParse(rec.scheme);
  const motion = MotionSchema.safeParse(rec.motion);
  const level = LevelIdSchema.safeParse(rec.level);
  const partial: Partial<SavedPrefs> = {};
  if (theme.success) partial.theme = theme.data;
  if (scheme.success) partial.scheme = scheme.data;
  if (motion.success) partial.motion = motion.data;
  if (level.success) partial.level = level.data;
  return partial;
}

/**
 * Load saved preferences. The versioned key wins when it can be read.
 * Otherwise legacy keys are copied into a new v1 blob. Existing keys are never removed.
 */
export function loadPrefs(): SavedPrefs {
  let migrated: SavedPrefs | null = null;
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw !== null) {
      try {
        const parsed = PrefsV1Schema.safeParse(JSON.parse(raw));
        if (parsed.success) return parsed.data;
        backupPrefs(raw);
        const salvaged = salvage(JSON.parse(raw));
        if (salvaged) migrated = coalesce({ ...readLegacy(), ...salvaged });
      } catch {
        backupPrefs(raw);
      }
    }
  } catch {
    // unreadable storage
  }

  if (!migrated) {
    const legacy = readLegacy();
    migrated = coalesce(legacy);
    // Persist a v1 blob only when there was something to migrate, not on a first visit.
    if (!hasLegacyKeys()) return migrated;
  }

  writePrefsBlob(migrated);
  return migrated;
}

export function savePrefs(patch: Partial<Omit<SavedPrefs, "version">>): SavedPrefs {
  const next: SavedPrefs = { ...loadPrefs(), ...patch, version: PREFS_STORAGE_VERSION };
  writePrefsBlob(next);
  return next;
}

export const loadScheme = (fallback: Scheme = DEFAULT_SCHEME): Scheme =>
  loadPrefs().scheme ?? fallback;
export const loadMotion = (): Motion => loadPrefs().motion;
export const loadTheme = (fallback: Theme = DEFAULT_THEME): Theme => loadPrefs().theme ?? fallback;
export const loadLevel = (fallback: LevelId = DEFAULT_LEVEL): LevelId =>
  loadPrefs().level ?? fallback;

export const saveScheme = (scheme: Scheme): void => {
  savePrefs({ scheme });
};
export const saveMotion = (motion: Motion): void => {
  savePrefs({ motion });
};
export const saveTheme = (theme: Theme): void => {
  savePrefs({ theme });
};
export const saveLevel = (level: LevelId): void => {
  savePrefs({ level });
};
