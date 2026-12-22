import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "../App";
import { LANG_KEY } from "../i18n/lang";
import { listPrecacheFiles, precacheUrls } from "../../pwa-plugin";

const files: Record<string, string> = {
  "animals.json": readFileSync(resolve("public/animals.json"), "utf8"),
  "animals.de.json": readFileSync(resolve("public/animals.de.json"), "utf8"),
};

function mockFetch(options: { failGerman?: boolean } = {}) {
  const fetchMock = vi.fn(async (url: string) => {
    const name = String(url).split("/").pop() ?? "";
    if (options.failGerman && name === "animals.de.json")
      return new Response("no", { status: 404 });
    const body = files[name];
    return body === undefined ? new Response("no", { status: 404 }) : new Response(body);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function openAdvanced(hash: string) {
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
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.location.hash = "";
});

describe("the app in German", () => {
  it("starts in German with no saved choice and sets <html lang>", async () => {
    mockFetch();
    openAdvanced("#/animals");
    render(<App />);
    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Zwölf Tiere, denen du auf einem Brandenburger Weg begegnen kannst",
      }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("de");
    expect(
      await screen.findByText("Alle zwölf Tiere, vier Namen und die Begründung aus dem Gelände."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Zum Inhalt springen" })).toBeInTheDocument();
    expect(screen.getByText("Rotfuchs")).toBeInTheDocument();
    expect(screen.queryByText("Red fox")).not.toBeInTheDocument();
    // Nothing is saved just by looking at the app.
    expect(localStorage.getItem(LANG_KEY)).toBeNull();
  });

  it("has the language switch next to the theme and motion controls", async () => {
    mockFetch();
    render(<App />);
    const group = await screen.findByRole("group", { name: "Sprache" });
    const de = within(group).getByRole("button", { name: "DE Deutsch" });
    const en = within(group).getByRole("button", { name: "EN English" });
    expect(de).toHaveAttribute("aria-pressed", "true");
    expect(en).toHaveAttribute("aria-pressed", "false");
    expect(de).toHaveAttribute("lang", "de");
    const controls = group.parentElement!;
    expect(within(controls).getByRole("combobox", { name: "Design" })).toBeInTheDocument();
    expect(within(controls).getByRole("button", { name: /Bewegung: aus/ })).toBeInTheDocument();
  });

  it("switches to English, saves the choice and keeps it after a reload", async () => {
    mockFetch();
    openAdvanced("#/animals");
    const user = userEvent.setup();
    const first = render(<App />);
    await screen.findByText(/^Zwölf Tiere/);
    await user.click(screen.getByRole("button", { name: "EN English" }));
    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Twelve animals you may meet on a Brandenburg path",
      }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getByRole("button", { name: "EN English" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("Red fox")).toBeInTheDocument();
    expect(localStorage.getItem(LANG_KEY)).toBe('"en"');

    first.unmount();
    render(<App />);
    expect(await screen.findByText(/^Twelve animals/)).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");

    await user.click(screen.getByRole("button", { name: "DE Deutsch" }));
    expect(await screen.findByText(/^Zwölf Tiere/)).toBeInTheDocument();
    expect(localStorage.getItem(LANG_KEY)).toBe('"de"');
    expect(JSON.parse(localStorage.getItem("track-trainer.prefs") ?? "{}").level).toBe("advanced");
  });

  it("shows the UI in German but the English content when animals.de.json cannot load", async () => {
    mockFetch({ failGerman: true });
    openAdvanced("#/animals");
    render(<App />);
    expect(await screen.findByText(/^Zwölf Tiere/)).toBeInTheDocument();
    expect(screen.getByText("Red fox")).toBeInTheDocument();
  });

  it("renders a German quiz question with German feedback", async () => {
    mockFetch();
    openAdvanced("#/quiz");
    const user = userEvent.setup();
    render(<App />);
    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: /Du bleibst auf einem Sandweg stehen/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Fortgeschritten: Quiz 1 von 12")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Rotfuchs" }));
    const explain = await screen.findByTestId("quiz-explain");
    expect(explain).toHaveTextContent("Ja.");
    expect(explain).toHaveTextContent("Das war: Rotfuchs (Vulpes vulpes).");
    expect(explain).toHaveTextContent("Krallenspuren meist sichtbar");
    expect(screen.getByRole("button", { name: "Nächster Abdruck" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Karte öffnen: Rotfuchs" })).toBeInTheDocument();
  });

  it("renders the German Beginner quiz intro and hint", async () => {
    mockFetch();
    window.location.hash = "#/quiz";
    const user = userEvent.setup();
    render(<App />);
    expect(await screen.findByText("Bevor du loslegst: drei Blicke")).toBeInTheDocument();
    expect(screen.getByText("Sieh dir die Form an")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Quiz starten" }));
    await user.click(screen.getByTestId("quiz-hint-button"));
    expect(screen.getByTestId("quiz-hint")).toHaveTextContent("Krallenspuren: ja oder nein");
  });

  it("renders the German lookup with German reasons", async () => {
    mockFetch();
    openAdvanced("#/lookup");
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("Geh in die Hocke und nimm den Abdruck auseinander.");
    expect(screen.getByRole("heading", { name: "Alle 12 Tiere" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "2" }));
    const results = screen.getByTestId("lookup-results");
    expect(within(results).getByRole("heading", { level: 2 })).toHaveTextContent(
      /Tiere passen noch/,
    );
    expect(results).toHaveTextContent(
      "Du hast 2 Zehen- oder Hufabdrücke gezählt. Das passt zu dem Reh.",
    );
    expect(within(results).getByText(/Ausgeschlossen \(/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Vierergruppen" })).toBeInTheDocument();
  });

  it("renders the German measure screen", async () => {
    mockFetch();
    openAdvanced("#/measure");
    render(<App />);
    expect(
      await screen.findByRole("heading", { name: "Wie breit ist er wirklich?" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Dein Foto bleibt auf diesem Gerät. Es wird weder hochgeladen noch gespeichert.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Lineal auf dem Bildschirm" })).toBeInTheDocument();
    expect(
      screen.getAllByRole("option", { name: "2-Euro-Münze (25,75 mm)" })[0],
    ).toBeInTheDocument();
    expect(screen.getAllByTestId("measure-result")[0]).toHaveTextContent(
      "Es gibt noch keinen Maßstab.",
    );
    await userEvent.type(
      screen.getAllByLabelText("Länge der Münze oder Karte auf dem Foto")[0]!,
      "50",
    );
    await userEvent.type(screen.getByLabelText("Breite des Abdrucks auf dem Foto"), "100");
    expect(screen.getAllByTestId("measure-result")[0]).toHaveTextContent(/Etwa \d+,\d cm breit/);
    expect(screen.getByRole("img", { name: /^Lineal, \d+ Zentimeter lang$/ })).toBeInTheDocument();
  });

  it("renders a German animal card with trail diagram, photo credit and footer", async () => {
    mockFetch();
    openAdvanced("#/animals/red-fox");
    render(<App />);
    expect(await screen.findByRole("heading", { level: 2, name: "Rotfuchs" })).toBeInTheDocument();
    expect(screen.getByText("Merkmale im Gelände")).toBeInTheDocument();
    expect(screen.getByText(/Typisch: gerade Linie\./)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Spurbild: gerade Linie" })).toBeInTheDocument();
    expect(screen.getAllByText(/^Foto:/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Verkleinert und in WebP und AVIF umgewandelt\./)).toBeInTheDocument();
    expect(screen.getByText(/Die Feldnotizen sind zum Lernen/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Skizze des Abdrucks: Rotfuchs" })).toBeInTheDocument();
    expect(screen.getByText(/Skizze eines typischen Abdrucks: Rotfuchs\./)).toBeInTheDocument();
  });

  it("shows the German beginner card without English words", async () => {
    mockFetch();
    window.location.hash = "#/animals/roe-deer";
    render(<App />);
    expect(await screen.findByRole("heading", { level: 2, name: "Reh" })).toBeInTheDocument();
    expect(screen.getByText("Meist zwei Hufabdrücke.")).toBeInTheDocument();
    expect(screen.getByText("Das sind Hufe, keine Pfote.")).toBeInTheDocument();
    expect(screen.getByText("Leicht zu verwechseln")).toBeInTheDocument();
  });

  it("shows the German home page", async () => {
    mockFetch();
    render(<App />);
    expect(
      await screen.findByText(
        "Du bleibst stehen. Neben deinem Stiefel liegt ein Abdruck im Schlamm.",
      ),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Tierkarten/ })).toBeInTheDocument(),
    );
    expect(
      screen.getByText("Ein Foto, zwei oder drei Namen und ein Tipp, wenn du einen möchtest."),
    ).toBeInTheDocument();
  });
});

describe("offline cache", () => {
  it("lists both JSON files, so the German content works offline too", () => {
    const urls = precacheUrls(listPrecacheFiles(resolve("public")), "/track-trainer/");
    expect(urls).toContain("/track-trainer/animals.json");
    expect(urls).toContain("/track-trainer/animals.de.json");
  });
});
