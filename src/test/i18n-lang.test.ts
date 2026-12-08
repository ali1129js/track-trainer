import {
  DEFAULT_LANG,
  LANG_BOOTSTRAP,
  LANG_KEY,
  applyLang,
  loadLang,
  saveLang,
} from "../i18n/lang";
import { loadPrefs, savePrefs } from "../lib/prefs";

describe("language choice", () => {
  it("is German by default, whatever the browser language says", () => {
    expect(DEFAULT_LANG).toBe("de");
    expect(loadLang()).toBe("de");
    const nav = vi.spyOn(navigator, "languages", "get").mockReturnValue(["en-GB", "en"]);
    expect(loadLang()).toBe("de");
    nav.mockRestore();
  });

  it("reading never writes anything", () => {
    loadLang();
    expect(localStorage.getItem(LANG_KEY)).toBeNull();
    expect(localStorage.length).toBe(0);
  });

  it("stores the choice under track-trainer.lang and reads it back", () => {
    expect(LANG_KEY).toBe("track-trainer.lang");
    expect(saveLang("en")).toBe(true);
    expect(localStorage.getItem("track-trainer.lang")).toBe('"en"');
    expect(loadLang()).toBe("en");
    saveLang("de");
    expect(loadLang()).toBe("de");
  });

  it("also reads a bare value, and ignores an invalid one without deleting it", () => {
    localStorage.setItem(LANG_KEY, "en");
    expect(loadLang()).toBe("en");
    localStorage.setItem(LANG_KEY, '"fr"');
    expect(loadLang()).toBe("de");
    expect(localStorage.getItem(LANG_KEY)).toBe('"fr"');
  });

  it("backs up an unreadable value before overwriting it", () => {
    localStorage.setItem(LANG_KEY, "garbage{");
    saveLang("en", new Date("2026-12-08T12:00:00Z"));
    expect(localStorage.getItem(`${LANG_KEY}.backup.2026-12-08T12:00:00.000Z`)).toBe("garbage{");
    expect(loadLang()).toBe("en");
  });

  it("never touches the saved preferences, the ruler or the progress", () => {
    savePrefs({ theme: "nordic", scheme: "light", level: "advanced" });
    localStorage.setItem("track-trainer.ruler", '{"version":1,"pxPerMm":4}');
    localStorage.setItem("track-trainer.progress", "keep me");
    const before = ["track-trainer.prefs", "track-trainer.ruler", "track-trainer.progress"].map(
      (k) => localStorage.getItem(k),
    );
    saveLang("en");
    saveLang("de");
    const after = ["track-trainer.prefs", "track-trainer.ruler", "track-trainer.progress"].map(
      (k) => localStorage.getItem(k),
    );
    expect(after).toEqual(before);
    expect(loadPrefs().theme).toBe("nordic");
  });

  it("sets <html lang>", () => {
    applyLang("en");
    expect(document.documentElement.lang).toBe("en");
    applyLang("de");
    expect(document.documentElement.lang).toBe("de");
  });

  it("has a bootstrap that picks the saved choice, else German", () => {
    document.documentElement.lang = "";
    new Function(LANG_BOOTSTRAP)();
    expect(document.documentElement.lang).toBe("de");
    localStorage.setItem(LANG_KEY, '"en"');
    new Function(LANG_BOOTSTRAP)();
    expect(document.documentElement.lang).toBe("en");
  });
});
