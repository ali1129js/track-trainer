import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "../App";

// TT-07: the fixes found by the browser axe and keyboard pass, pinned in the unit suite.
// The axe run itself needs a real browser (scripts/e2e-a11y.mjs, `npm run e2e`).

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

function setPrefs(level: "beginner" | "advanced", hash: string) {
  localStorage.setItem(
    "track-trainer.prefs",
    JSON.stringify({ version: 1, theme: "gloss", scheme: "dark", motion: "static", level }),
  );
  window.location.hash = hash;
}

describe("TT-07 accessibility fixes", () => {
  it("gives the page one h1, the Track Trainer wordmark", async () => {
    mockFetch();
    setPrefs("beginner", "#/");
    render(<App />);
    await screen.findByRole("heading", { level: 2 });
    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent("Track Trainer");
  });

  it("names the language buttons with the visible short code first (WCAG 2.5.3)", async () => {
    mockFetch();
    setPrefs("beginner", "#/");
    render(<App />);
    const en = await screen.findByRole("button", { name: "EN English" });
    const de = screen.getByRole("button", { name: "DE Deutsch" });
    expect(en).toHaveTextContent("EN");
    expect(de).toHaveTextContent("DE");
    expect(en.getAttribute("aria-label")?.startsWith("EN")).toBe(true);
    expect(de.getAttribute("aria-label")?.startsWith("DE")).toBe(true);
  });

  it("moves keyboard focus to the explanation, then to the next question heading", async () => {
    mockFetch();
    setPrefs("advanced", "#/quiz");
    const user = userEvent.setup();
    render(<App />);
    const firstHeading = await screen.findByRole("heading", { level: 2, name: /Sandweg/ });
    // Opening the quiz directly does not steal focus.
    expect(firstHeading).not.toHaveFocus();

    const choices = screen.getAllByRole("button").filter((b) => b.classList.contains("choice"));
    const first = choices[0];
    expect(first).toBeDefined();
    first?.focus();
    await user.keyboard("{Enter}");
    const explain = await screen.findByTestId("quiz-explain");
    await waitFor(() => expect(explain).toHaveFocus());
    expect(explain).toHaveAttribute("tabindex", "-1");

    await user.click(screen.getByRole("button", { name: "Nächster Abdruck" }));
    await waitFor(() => {
      const heading = document.getElementById("quiz-heading");
      expect(heading).toHaveFocus();
    });
    expect(document.getElementById("quiz-heading")).toHaveAttribute("tabindex", "-1");
  });

  it("moves focus to the first question after the beginner intro, and to the result heading", async () => {
    mockFetch();
    setPrefs("beginner", "#/quiz");
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole("button", { name: "Quiz starten" }));
    await waitFor(() => expect(document.getElementById("quiz-heading")).toHaveFocus());

    for (let i = 0; i < 6; i += 1) {
      const choice = document.querySelector<HTMLButtonElement>("fieldset.choices button.choice");
      if (!choice) break;
      await user.click(choice);
      const next = screen.queryByRole("button", { name: /^(Nächster Abdruck|Ergebnis ansehen)$/ });
      if (next) await user.click(next);
    }
    await waitFor(() => expect(document.getElementById("quiz-done")).toHaveFocus());
  });
});
