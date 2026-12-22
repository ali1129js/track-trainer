import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { App } from "../App";

// TT-17: automated axe checks for the main views in English and German.
// jsdom cannot compute colours, so color-contrast stays in the browser pass (npm run e2e).

const files: Record<string, string> = {
  "animals.json": readFileSync(resolve("public/animals.json"), "utf8"),
  "animals.de.json": readFileSync(resolve("public/animals.de.json"), "utf8"),
};

function mockFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const name = String(url).split("/").pop() ?? "";
      const body = files[name];
      return body === undefined ? new Response("no", { status: 404 }) : new Response(body);
    }),
  );
}

const views = ["#/", "#/quiz", "#/lookup", "#/animals", "#/measure"] as const;
const langs = [
  { code: "EN", button: "EN English" },
  { code: "DE", button: "DE Deutsch" },
] as const;

describe("TT-17 axe accessibility checks", () => {
  for (const lang of langs) {
    for (const hash of views) {
      it(`has no axe violations on ${hash} in ${lang.code}`, async () => {
        mockFetch();
        localStorage.setItem(
          "track-trainer.prefs",
          JSON.stringify({
            version: 1,
            theme: "gloss",
            scheme: "dark",
            motion: "static",
            level: "advanced",
          }),
        );
        window.location.hash = hash;
        const user = userEvent.setup();
        const { container } = render(<App />);
        await user.click(await screen.findByRole("button", { name: lang.button }));
        await waitFor(() =>
          expect(screen.getAllByRole("heading", { level: 2 }).length).toBeGreaterThan(0),
        );
        const results = await axe(container, { rules: { "color-contrast": { enabled: false } } });
        expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
      });
    }
  }
});
