// TT-07 browser e2e: axe, horizontal overflow, keyboard reach, visible focus and reduced motion.
// Runs in CI as the `e2e` job in .github/workflows/ci.yml (the runner's Google Chrome), and locally with:  npm run e2e
// `npm run e2e` builds first and serves dist/ with `vite preview` (or set APP_URL to a running copy).
// Chrome: CHROME (default /usr/bin/google-chrome). Screenshots: OUT. Fails on any serious or critical axe violation,
// any horizontal overflow, a control the keyboard cannot reach or operate, a focus stop without a
// visible outline, or motion that is on by default or not forced off by prefers-reduced-motion.
// Covers DE and EN, Gloss light and Gloss dark, 1280, 390 and 360 px, Beginner and Advanced.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const PORT = Number(process.env.PORT ?? 4193);
const BASE = process.env.APP_URL ?? `http://127.0.0.1:${PORT}/track-trainer/`;
const OUT = process.env.OUT ?? "/workspace/projects/tt07-shots";
const LANGS = ["de", "en"];
const SCHEMES = ["light", "dark"];
const WIDTHS = [1280, 390, 360];
mkdirSync(OUT, { recursive: true });

const T = {
  de: {
    start: "Quiz starten",
    next: /^(Nächster Abdruck|Ergebnis ansehen)$/,
    cards: "Tierkarten",
    hint: "Tipp",
    levelGroup: "Stufe",
    langGroup: "Sprache",
    schemeGroup: "Farbschema",
    theme: "Design",
    schemeDark: "Dunkel",
    motion: /^Bewegung:/,
  },
  en: {
    start: "Start the quiz",
    next: /^(Next print|See your score)$/,
    cards: "Animal cards",
    hint: "Hint",
    levelGroup: "Level",
    langGroup: "Language",
    schemeGroup: "Colour scheme",
    theme: "Theme",
    schemeDark: "Dark",
    motion: /^Motion:/,
  },
};

const serverAlreadyUp = await fetch(BASE).then(
  (r) => r.ok,
  () => false,
);
let server;
if (!process.env.APP_URL && serverAlreadyUp) {
  console.error(`Port ${PORT} is already in use. Stop that server or set PORT to a free port.`);
  process.exit(2);
}
if (!process.env.APP_URL) {
  // detached: the server gets its own process group, so stopServer() can end npx and vite together.
  server = spawn(
    "npx",
    ["vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
    {
      stdio: "ignore",
      detached: true,
    },
  );
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(BASE)).ok) break;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
}

function stopServer() {
  if (!server?.pid) return;
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {
    /* already gone */
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});
const problems = [];
const notes = [];
let checks = 0;
let keyboardChecks = 0;

async function ready(page) {
  await page.waitForSelector("#main", { timeout: 15_000 });
  await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, {
    timeout: 15_000,
  });
}

/** Serious and critical axe violations fail; the rest are listed as notes. */
async function check(page, label) {
  checks += 1;
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  if (overflow > 0) problems.push(`${label}: horizontal overflow ${overflow}px`);
  await page.evaluate(axeSource);
  const result = await page.evaluate(() =>
    window.axe.run(document, {
      runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
    }),
  );
  const bad = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  for (const v of bad) {
    const targets = v.nodes
      .slice(0, 3)
      .map((n) => n.target.join(" "))
      .join(" | ");
    problems.push(`${label}: axe ${v.id} (${v.impact}) x${v.nodes.length}: ${targets}`);
  }
  for (const v of result.violations.filter((v) => !bad.includes(v)))
    notes.push(`${label}: minor axe ${v.id} (${v.impact}) x${v.nodes.length}`);
  for (const v of result.incomplete.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  ))
    notes.push(`${label}: axe needs review ${v.id} x${v.nodes.length}`);
  console.log(`${label.padEnd(44)} overflow ${overflow}px, serious/critical ${bad.length}`);
}

async function newPage({ lang, scheme, width, level, reducedMotion = "no-preference" }) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion });
  await ctx.addInitScript(
    ({ lang, scheme, level }) => {
      localStorage.setItem("track-trainer.lang", JSON.stringify(lang));
      localStorage.setItem(
        "track-trainer.prefs",
        JSON.stringify({ version: 1, theme: "gloss", scheme, motion: "static", level }),
      );
    },
    { lang, scheme, level },
  );
  const page = await ctx.newPage();
  return { ctx, page };
}

async function gotoHash(page, hash) {
  await page.goto(`${BASE}${hash}`, { waitUntil: "networkidle" });
  await ready(page);
}

/** Describes the focused element: name, visible focus outline, and whether it is on screen. */
const describeActive = () => {
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return null;
  const cs = getComputedStyle(el);
  const group =
    el.closest("[role=group]")?.getAttribute("aria-label") ??
    el.closest("fieldset")?.querySelector("legend")?.textContent?.trim() ??
    "";
  const r = el.getBoundingClientRect();
  return {
    tag: el.tagName.toLowerCase(),
    id: el.id,
    name: (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " "),
    group,
    isChoice: el.classList.contains("choice"),
    isMiniCard: el.classList.contains("mini-card"),
    outlineWidth: cs.outlineStyle === "none" ? 0 : parseFloat(cs.outlineWidth),
    outlineColor: cs.outlineColor,
    inView: r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight,
  };
};

/** Tabs through every focus stop on the page and checks each one shows a focus outline. */
async function tabThrough(page, label) {
  await page.evaluate(
    () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
  );
  const stops = [];
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    const a = await page.evaluate(describeActive);
    if (!a) break;
    stops.push(a);
  }
  if (stops.length < 5) problems.push(`${label}: only ${stops.length} keyboard focus stops`);
  for (const a of stops) {
    keyboardChecks += 1;
    if (a.outlineWidth < 2)
      problems.push(`${label}: no visible focus outline on ${a.tag} "${a.name.slice(0, 40)}"`);
    if (!a.inView)
      problems.push(
        `${label}: focused ${a.tag} "${a.name.slice(0, 40)}" is not scrolled into view`,
      );
  }
  return stops;
}

async function tabTo(page, predicate, max = 40) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    const a = await page.evaluate(describeActive);
    if (a && predicate(a)) return a;
  }
  return null;
}

async function keyboard(lang, scheme, width) {
  const tag = `${lang}-gloss-${scheme}-${width} keyboard`;
  const t = T[lang];
  const { ctx, page } = await newPage({ lang, scheme, width, level: "advanced" });
  const rootData = (key) => page.evaluate((k) => document.documentElement.dataset[k], key);

  // Header controls, reached with Tab only.
  await gotoHash(page, "#/");
  const stops = await tabThrough(page, `${tag} home`);
  const has = (fn) => stops.some(fn);
  if (!has((a) => a.tag === "select")) problems.push(`${tag}: theme picker not reached by Tab`);
  if (!has((a) => a.group === t.schemeGroup))
    problems.push(`${tag}: scheme switch not reached by Tab`);
  if (!has((a) => t.motion.test(a.name))) problems.push(`${tag}: motion toggle not reached by Tab`);
  if (stops[0]?.tag !== "a") problems.push(`${tag}: first Tab stop is not the skip link`);

  // Theme picker: arrow keys change the theme.
  await page.evaluate(
    () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
  );
  if (await tabTo(page, (a) => a.tag === "select")) {
    const before = await rootData("theme");
    await page.keyboard.press("ArrowDown");
    const after = await rootData("theme");
    if (after === before) problems.push(`${tag}: ArrowDown on the theme picker did not change it`);
    await page.keyboard.press("ArrowUp");
    keyboardChecks += 1;
  } else problems.push(`${tag}: theme picker not reached by Tab`);

  // Scheme switch: the other scheme can be chosen with the keyboard.
  await page.evaluate(
    () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
  );
  const other = scheme === "dark" ? (lang === "de" ? "Hell" : "Light") : t.schemeDark;
  if (await tabTo(page, (a) => a.group === t.schemeGroup && a.name === other)) {
    await page.keyboard.press("Enter");
    const now = await rootData("scheme");
    if (now === scheme) problems.push(`${tag}: Enter on the scheme switch did not change it`);
    keyboardChecks += 1;
  } else problems.push(`${tag}: scheme option "${other}" not reached by Tab`);

  // Motion toggle: Space switches it on.
  await page.evaluate(
    () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
  );
  if (await tabTo(page, (a) => t.motion.test(a.name))) {
    await page.keyboard.press("Space");
    if ((await rootData("motion")) !== "animated")
      problems.push(`${tag}: Space on the motion toggle did not switch it on`);
    keyboardChecks += 1;
  } else problems.push(`${tag}: motion toggle not reached by Tab`);

  // Quiz choices: answer with Enter, focus moves to the explanation; Next moves it to the heading.
  await gotoHash(page, "#/quiz");
  await tabThrough(page, `${tag} quiz`);
  await page.evaluate(
    () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
  );
  if (await tabTo(page, (a) => a.isChoice)) {
    await page.keyboard.press("Enter");
    await page.getByTestId("quiz-explain").waitFor();
    const focused = await page.evaluate(
      () => document.activeElement?.getAttribute("data-testid") === "quiz-explain",
    );
    if (!focused) problems.push(`${tag}: after answering, focus did not move to the explanation`);
    await page.keyboard.press("Tab");
    const nextStop = await page.evaluate(describeActive);
    if (!nextStop || !t.next.test(nextStop.name))
      problems.push(`${tag}: Tab from the explanation did not reach "Next print"`);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(150);
    const onHeading = await page.evaluate(() => document.activeElement?.id === "quiz-heading");
    if (!onHeading)
      problems.push(`${tag}: after "Next print", focus is not on the question heading`);
    keyboardChecks += 3;
  } else problems.push(`${tag}: quiz choices not reached by Tab`);

  // Lookup clues: Space selects a clue.
  await gotoHash(page, "#/lookup");
  const lookupStops = await tabThrough(page, `${tag} lookup`);
  const clue = lookupStops.find(
    (a) =>
      a.tag === "button" &&
      a.group &&
      !["", t.levelGroup, t.langGroup, t.schemeGroup].includes(a.group),
  );
  if (!clue) problems.push(`${tag}: lookup clues not reached by Tab`);
  else {
    await page.evaluate(
      () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
    );
    await tabTo(page, (a) => a.group === clue.group && a.name === clue.name);
    await page.keyboard.press("Space");
    const pressed = await page.evaluate(() => document.activeElement?.getAttribute("aria-pressed"));
    if (pressed !== "true") problems.push(`${tag}: Space did not select the lookup clue`);
    keyboardChecks += 1;
  }

  // Card links: Enter on an animal card in the list opens it.
  await gotoHash(page, "#/animals");
  await tabThrough(page, `${tag} animal-list`);
  await page.evaluate(
    () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
  );
  if (await tabTo(page, (a) => a.isMiniCard)) {
    await page.keyboard.press("Enter");
    await page.waitForTimeout(200);
    const hash = await page.evaluate(() => location.hash);
    if (!hash.startsWith("#/animals/"))
      problems.push(`${tag}: Enter on a card link did not open it`);
    keyboardChecks += 1;
  } else problems.push(`${tag}: card links not reached by Tab`);
  await gotoHash(page, "#/animals/red-fox");
  await tabThrough(page, `${tag} card`);
  await ctx.close();
}

/** Motion is static on a fresh visit, and prefers-reduced-motion forces static. */
async function motionDefaults() {
  for (const [reducedMotion, saved, expected] of [
    ["no-preference", null, "static"],
    ["no-preference", "animated", "animated"],
    ["reduce", null, "static"],
    ["reduce", "animated", "static"],
  ]) {
    const ctx = await browser.newContext({ reducedMotion });
    if (saved) {
      await ctx.addInitScript((motion) => {
        localStorage.setItem(
          "track-trainer.prefs",
          JSON.stringify({ version: 1, theme: "gloss", scheme: "dark", motion, level: "beginner" }),
        );
      }, saved);
    }
    const page = await ctx.newPage();
    await gotoHash(page, "#/");
    const motion = await page.evaluate(() => document.documentElement.dataset.motion);
    const locked = await page.locator("button.toggle").isDisabled();
    const label = `motion: system=${reducedMotion} saved=${saved ?? "none"}`;
    keyboardChecks += 1;
    if (motion !== expected) problems.push(`${label}: data-motion=${motion}, expected ${expected}`);
    if (reducedMotion === "reduce" && !locked)
      problems.push(`${label}: motion toggle is not locked`);
    console.log(`${label.padEnd(44)} data-motion=${motion}`);
    await ctx.close();
  }
}

async function screens(lang, scheme, width, level) {
  const tag = `${lang}-gloss-${scheme}-${width}-${level}`;
  const { ctx, page } = await newPage({ lang, scheme, width, level });
  page.on("pageerror", (e) => problems.push(`${tag}: pageerror ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`${tag}: console ${m.text()}`);
  });
  const t = T[lang];

  await gotoHash(page, "#/");
  const root = await page.evaluate(() => ({
    ...document.documentElement.dataset,
    lang: document.documentElement.lang,
  }));
  if (root.theme !== "gloss") problems.push(`${tag}: theme is ${root.theme}`);
  if (root.scheme !== scheme) problems.push(`${tag}: scheme is ${root.scheme}`);
  if (root.lang !== lang) problems.push(`${tag}: lang is ${root.lang}`);
  if (root.motion !== "static") problems.push(`${tag}: motion is not static by default`);
  await check(page, `${tag} home`);

  // Quiz: beginner shows an intro first; advanced starts on the question.
  await gotoHash(page, "#/quiz");
  if (level === "beginner") {
    await check(page, `${tag} quiz-intro`);
    await page.getByRole("button", { name: t.start }).click();
  }
  await check(page, `${tag} quiz-question`);
  const hint = page.getByTestId("quiz-hint-button");
  if (await hint.count()) {
    await hint.click();
    await check(page, `${tag} quiz-hint`);
  }
  await page.locator("fieldset.choices button.choice").first().click();
  await page.getByTestId("quiz-explain").waitFor();
  await check(page, `${tag} quiz-explanation`);
  // Walk to the end for the result screen.
  for (let i = 0; i < 20; i++) {
    const next = page.getByRole("button", { name: t.next });
    if (!(await next.count())) break;
    await next.first().click();
    const choice = page.locator("fieldset.choices button.choice").first();
    if (await choice.count()) await choice.click();
  }
  await check(page, `${tag} quiz-result`);

  await gotoHash(page, "#/lookup");
  await check(page, `${tag} lookup`);
  const trailHelp = page.locator("details.trail-help summary");
  if (await trailHelp.count()) {
    await trailHelp.click();
    await check(page, `${tag} lookup-trail-help`);
  }
  // Pick a clue so the "ruled out" details appears.
  await page.locator("fieldset").first().locator("button.segment").first().click();
  const excluded = page.locator("details.excluded summary");
  if (await excluded.count()) {
    await excluded.click();
    await check(page, `${tag} lookup-filtered`);
  }

  await gotoHash(page, "#/animals");
  await check(page, `${tag} animal-list`);
  const ids = level === "beginner" ? ["domestic-dog"] : ["red-fox", "birds", "eurasian-otter"];
  for (const id of ids) {
    await gotoHash(page, `#/animals/${id}`);
    await check(page, `${tag} card-${id}`);
  }
  if (level === "advanced") {
    await gotoHash(page, "#/measure");
    await check(page, `${tag} measure`);
  }
  await ctx.close();
}

try {
  await motionDefaults();
  for (const lang of LANGS)
    for (const scheme of SCHEMES) for (const width of WIDTHS) await keyboard(lang, scheme, width);
  for (const lang of LANGS)
    for (const scheme of SCHEMES)
      for (const width of WIDTHS)
        for (const level of ["beginner", "advanced"]) await screens(lang, scheme, width, level);
} catch (e) {
  problems.push(`run failed: ${e.stack ?? e.message}`);
} finally {
  await browser.close();
  stopServer();
}
if (problems.length) {
  console.error(`\nE2E: ${problems.length} problem(s)\n` + problems.join("\n"));
  process.exit(1);
}
console.log(`\nE2E: clean, ${checks} axe/overflow checks, ${keyboardChecks} keyboard checks.`);
