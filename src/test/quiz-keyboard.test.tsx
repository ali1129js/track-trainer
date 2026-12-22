import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";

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

beforeEach(() => {
  localStorage.clear();
  mockFetch();
});

describe("TT-14 quiz keyboard shortcuts", () => {
  it("plays through the advanced quiz using number keys and Enter", async () => {
    setPrefs("advanced", "#/quiz");
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { level: 2, name: /Sandweg/ });

    // Enter before answering should not reveal or advance
    await user.keyboard("{Enter}");
    expect(screen.queryByTestId("quiz-explain")).not.toBeInTheDocument();

    for (let i = 0; i < 12; i += 1) {
      if (screen.queryByTestId("quiz-score")) break;
      await user.keyboard("1");
      await screen.findByTestId("quiz-explain");
      await user.keyboard("{Enter}");
    }

    await waitFor(() => expect(screen.getByTestId("quiz-score")).toBeInTheDocument());
  });

  it("ignores number keys with modifiers, out-of-range keys, and editable inputs", async () => {
    setPrefs("advanced", "#/quiz");
    render(
      <>
        <App />
        <input aria-label="Scratch input" />
        <textarea aria-label="Scratch textarea" />
        <select aria-label="Scratch select">
          <option value="1">One</option>
        </select>
      </>,
    );
    await screen.findByRole("heading", { level: 2, name: /Sandweg/ });

    // Modifier keys ignored
    fireEvent.keyDown(window, { key: "1", ctrlKey: true });
    fireEvent.keyDown(window, { key: "1", metaKey: true });
    fireEvent.keyDown(window, { key: "1", altKey: true });
    expect(screen.queryByTestId("quiz-explain")).not.toBeInTheDocument();

    // Editable fields ignored
    for (const label of ["Scratch input", "Scratch textarea", "Scratch select"]) {
      const el = screen.getByLabelText(label);
      el.focus();
      fireEvent.keyDown(el, { key: "1", bubbles: true });
      expect(screen.queryByTestId("quiz-explain")).not.toBeInTheDocument();
    }

    // Out-of-range key ignored
    fireEvent.keyDown(window, { key: "9" });
    expect(screen.queryByTestId("quiz-explain")).not.toBeInTheDocument();
  });
});
