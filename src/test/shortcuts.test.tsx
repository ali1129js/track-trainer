import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "../App";
import { LANG_KEY } from "../i18n/lang";
import { STRINGS } from "../i18n/strings";
import { SHORTCUTS, isHelpKey, isTypingTarget } from "../lib/shortcuts";

const files: Record<string, string> = {
  "animals.json": readFileSync(resolve("public/animals.json"), "utf8"),
  "animals.de.json": readFileSync(resolve("public/animals.de.json"), "utf8"),
};

function mockFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const body = files[String(url).split("/").pop() ?? ""];
      return body === undefined ? new Response("no", { status: 404 }) : new Response(body);
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  document.documentElement.lang = "";
  window.location.hash = "";
});

describe("shortcuts (TT-21)", () => {
  it("has EN and DE labels for every shortcut", () => {
    for (const item of SHORTCUTS) {
      expect(STRINGS.en[item.labelKey]).toBeTruthy();
      expect(STRINGS.de[item.labelKey]).toBeTruthy();
    }
  });

  it("ignores ? while typing or with modifiers", () => {
    const input = document.createElement("input");
    expect(isTypingTarget(input)).toBe(true);
    expect(isTypingTarget(document.body)).toBe(false);
    const base = { key: "?", ctrlKey: false, metaKey: false, altKey: false };
    expect(isHelpKey({ ...base, target: document.body })).toBe(true);
    expect(isHelpKey({ ...base, target: input })).toBe(false);
    expect(isHelpKey({ ...base, ctrlKey: true, target: document.body })).toBe(false);
    expect(isHelpKey({ ...base, key: "a", target: document.body })).toBe(false);
  });

  it("opens with the German button, closes on Escape and returns focus", async () => {
    mockFetch();
    const user = userEvent.setup();
    render(<App />);
    const button = await screen.findByRole("button", { name: "Tastenkürzel (?)" });
    await user.click(button);
    const dialog = screen.getByRole("dialog", { name: "Tastenkürzel" });
    expect(dialog).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Schließen" })).toHaveFocus());
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(button).toHaveFocus());
    expect(localStorage.getItem(LANG_KEY)).toBeNull();
  });

  it("toggles with ? in English", async () => {
    localStorage.setItem(LANG_KEY, JSON.stringify("en"));
    mockFetch();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("button", { name: "Keyboard shortcuts (?)" });
    await user.keyboard("?");
    expect(screen.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeInTheDocument();
    await user.keyboard("?");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
