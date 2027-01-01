import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { LANG_KEY } from "../i18n/lang";
import { createI18n } from "../i18n/strings";

const files: Record<string, string> = {
  "animals.json": readFileSync(resolve("public/animals.json"), "utf8"),
  "animals.de.json": readFileSync(resolve("public/animals.de.json"), "utf8"),
};
const en = createI18n("en").t;

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const body = files[String(url).split("/").pop() ?? ""];
      return body === undefined ? new Response("no", { status: 404 }) : new Response(body);
    }),
  );
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    writable: true,
    value: vi.fn(() => "blob:synthetic-photo"),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    writable: true,
    value: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

async function start(
  level: "beginner" | "advanced" = "advanced",
  hash = "#/measure",
  lang: "en" | "de" = "en",
) {
  localStorage.setItem(
    "track-trainer.prefs",
    JSON.stringify({ version: 1, theme: "gloss", scheme: "dark", motion: "static", level }),
  );
  localStorage.setItem(LANG_KEY, lang);
  window.history.replaceState(null, "", "/" + hash);
  render(<App />);
  const t = createI18n(lang).t;
  await screen.findByRole("heading", {
    name: t(hash === "#/measure" ? "measure.heading" : "lookup.heading." + level),
  });
}

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const group = (key: string) => screen.getByRole("group", { name: en(key) });
const pressed = (key: string, name: string) =>
  within(group(key)).getAllByRole("button", { name }).at(-1)?.getAttribute("aria-pressed");

function manual(cm: number | null) {
  fireEvent.change(screen.getByLabelText(en("measure.manual.refLen")), {
    target: { value: "200" },
  });
  fireEvent.change(screen.getByLabelText(en("measure.manual.printLen")), {
    target: { value: cm === null ? "" : String((cm * 10 * 200) / 25.75) },
  });
}

function photo(cm: number) {
  fireEvent.change(screen.getByLabelText(en("measure.photo.fileLabel")), {
    target: { files: [new File(["synthetic"], "print.png", { type: "image/png" })] },
  });
  const img = screen.getByAltText(en("measure.photo.alt"));
  vi.spyOn(img, "getBoundingClientRect").mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: 2000,
    bottom: 1000,
    width: 2000,
    height: 1000,
    toJSON: () => ({}),
  });
  const length = (cm * 10 * 300) / 25.75;
  for (const [x, y] of [
    [0, 10],
    [300, 10],
    [0, 100],
    [length, 100],
  ]) {
    fireEvent.click(img, { clientX: x, clientY: y });
  }
}

async function goTo(hash: string) {
  act(() => {
    window.history.replaceState(null, "", "/" + hash);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  await screen.findByRole("heading", {
    name: en(hash === "#/measure" ? "measure.heading" : "lookup.heading.advanced"),
  });
}

describe("TT-33 carry a measured width into the lookup", () => {
  it.each(["beginner", "advanced"] as const)(
    "transfers a photo measurement in %s mode and keeps it after opening an animal",
    async (level) => {
      await start(level);
      const before = JSON.stringify({ ...localStorage });
      photo(5);
      click(en("measure.photo.narrow"));
      expect(window.location.hash).toBe("#/lookup");
      expect(screen.getByTestId("carried-measurement")).toHaveTextContent(
        "Carried over from your photo",
      );
      expect(pressed("lookup.q.width", "4 to 6 cm")).toBe("true");

      const animal = document.querySelector<HTMLButtonElement>("[data-lookup-animal]");
      if (!animal) throw new Error("No animal found");
      fireEvent.click(animal);
      click("Back to lookup");
      expect(pressed("lookup.q.width", "4 to 6 cm")).toBe("true");
      expect(screen.getByTestId("carried-measurement")).toHaveTextContent(
        "Carried over from your photo",
      );
      const stored = JSON.stringify({ ...localStorage });
      expect(stored).toBe(before);
      expect(stored).not.toContain("synthetic-photo");
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:synthetic-photo");
    },
  );

  it.each([
    { cm: 4, buckets: ["Under 4 cm", "4 to 6 cm"], chose: "Under 4 cm" },
    { cm: 6, buckets: ["4 to 6 cm", "Over 6 cm"], chose: "Over 6 cm" },
  ])("offers each bucket when the range crosses $cm cm", async ({ cm, buckets, chose }) => {
    await start();
    manual(cm);
    click(en("measure.manual.useWidth"));
    const options = group("lookup.carried.options");
    expect(
      within(options)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(buckets);
    expect(pressed("lookup.q.width", "Not sure")).toBe("true");
    fireEvent.click(within(options).getByRole("button", { name: chose }));
    expect(pressed("lookup.q.width", chose)).toBe("true");
    expect(within(options).getByRole("button", { name: chose })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("keeps other clues and lets the user change or clear a typed measurement", async () => {
    await start("advanced", "#/lookup");
    fireEvent.click(within(group("lookup.q.toes")).getByRole("button", { name: "4" }));
    fireEvent.click(within(group("lookup.q.claws")).getByRole("button", { name: "Yes" }));
    click(en("lookup.measureLink"));

    expect(screen.queryByRole("button", { name: en("measure.manual.useWidth") })).toBeNull();
    manual(7);
    click(en("measure.manual.useWidth"));

    expect(screen.getByTestId("carried-measurement")).toHaveTextContent(
      "Carried over from your typed measurement: about 7 cm",
    );
    expect(pressed("lookup.q.toes", "4")).toBe("true");
    expect(pressed("lookup.q.claws", "Yes")).toBe("true");
    expect(pressed("lookup.q.width", "Over 6 cm")).toBe("true");

    click(en("lookup.carried.change"));
    expect(
      within(group("lookup.q.width")).getByRole("button", { name: "Under 4 cm" }),
    ).toHaveFocus();
    fireEvent.click(within(group("lookup.q.width")).getByRole("button", { name: "Under 4 cm" }));
    expect(pressed("lookup.q.width", "Under 4 cm")).toBe("true");

    click(en("lookup.carried.clear"));
    expect(screen.queryByTestId("carried-measurement")).toBeNull();
    expect(pressed("lookup.q.width", "Under 4 cm")).toBe("false");
    expect(pressed("lookup.q.toes", "4")).toBe("true");
    expect(pressed("lookup.q.claws", "Yes")).toBe("true");
  });

  it("uses the most recent completed measurement with the bottom button", async () => {
    await start("beginner");
    expect(screen.queryByRole("button", { name: en("measure.useInLookup") })).toBeNull();
    photo(2);
    manual(7);
    click(en("measure.useInLookup"));
    expect(screen.getByTestId("carried-measurement")).toHaveTextContent("typed measurement");
    expect(pressed("lookup.q.width", "Over 6 cm")).toBe("true");

    await goTo("#/measure");
    manual(7);
    photo(2);
    click(en("measure.useInLookup"));
    expect(screen.getByTestId("carried-measurement")).toHaveTextContent("from your photo");
    expect(pressed("lookup.q.width", "Under 4 cm")).toBe("true");

    await goTo("#/measure");
    manual(5);
    manual(null);
    expect(screen.queryByRole("button", { name: en("measure.manual.useWidth") })).toBeNull();
    expect(screen.getByRole("button", { name: en("measure.openLookup") })).toBeInTheDocument();
  });

  it("opens the lookup without changing existing clues when there is no measurement", async () => {
    await start("advanced", "#/lookup");
    fireEvent.click(within(group("lookup.q.toes")).getByRole("button", { name: "4" }));
    fireEvent.click(within(group("lookup.q.width")).getByRole("button", { name: "Over 6 cm" }));
    click(en("lookup.measureLink"));
    click("Open the animal lookup");
    await waitFor(() => expect(window.location.hash).toBe("#/lookup"));
    expect(screen.queryByTestId("carried-measurement")).toBeNull();
    expect(pressed("lookup.q.toes", "4")).toBe("true");
    expect(pressed("lookup.q.width", "Over 6 cm")).toBe("true");
  });

  it("shows the beginner width question only after carrying a measurement, in German", async () => {
    const de = createI18n("de").t;
    await start("beginner", "#/measure", "de");
    fireEvent.change(screen.getByLabelText(de("measure.manual.refLen")), {
      target: { value: "200" },
    });
    fireEvent.change(screen.getByLabelText(de("measure.manual.printLen")), {
      target: { value: "155" },
    });
    click(de("measure.manual.useWidth"));
    expect(screen.getByTestId("carried-measurement")).toHaveTextContent(
      "Aus deiner eingegebenen Messung übernommen",
    );
    expect(screen.getByRole("group", { name: de("lookup.q.width") })).toBeInTheDocument();
    click(de("lookup.carried.clear"));
    expect(screen.queryByRole("group", { name: de("lookup.q.width") })).toBeNull();
  });
});
