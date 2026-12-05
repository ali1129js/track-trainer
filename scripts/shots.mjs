import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const root = dirname(fileURLToPath(new URL(".", import.meta.url)));
const shots = join(root, "shots");
const port = 4173;
const origin = `http://127.0.0.1:${port}/track-trainer/`;

const chromeCandidates = [
  "/usr/bin/google-chrome",
  "/opt/google/chrome/chrome",
  "/opt/ungoogled-chromium/chrome",
];

async function waitForServer(url, tries = 40) {
  for (let i = 0; i < tries; i += 1) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // still starting
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not start at ${url}`);
}

function startPreview() {
  const child = spawn(
    "npm",
    ["run", "preview", "--", "--host", "127.0.0.1", "--port", String(port)],
    {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  child.stdout.on("data", (d) => process.stdout.write(d));
  child.stderr.on("data", (d) => process.stderr.write(d));
  return child;
}

async function ready(page) {
  await page.waitForSelector("#main", { timeout: 15_000 });
  await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, {
    timeout: 15_000,
  });
  await page.evaluate(
    () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
  );
  await page.mouse.move(0, 0);
  await page.waitForTimeout(400);
}

async function shot(page, name) {
  const path = join(shots, `${name}.png`);
  await page.screenshot({ path, fullPage: true });
  console.log("wrote", path);
  return path;
}

const require = createRequire(import.meta.url);

async function contactSheet(files) {
  // Use sharp if present, otherwise a tiny canvas via skip — we compose in a follow-up Python step.
  await writeFile(join(shots, "manifest.json"), JSON.stringify(files, null, 2));
}

const child = startPreview();
let exit = 0;
try {
  await waitForServer(origin);
  const executablePath = chromeCandidates.find((p) => {
    try {
      require("node:fs").accessSync(p);
      return true;
    } catch {
      return false;
    }
  });
  if (!executablePath) throw new Error("No Chrome/Chromium binary found");

  const browser = await chromium.launch({
    executablePath,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  await mkdir(shots, { recursive: true });

  const desktop = await browser.newContext({
    viewport: { width: 1280, height: 860 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
    reducedMotion: "no-preference",
  });
  const page = await desktop.newPage();

  // Clear leftover prefs, then pin Advanced so the original shots still walk the full quiz.
  await page.goto(origin, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.clear();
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
  });

  await page.goto(`${origin}#/quiz`, { waitUntil: "networkidle" });
  await ready(page);
  await page.waitForSelector("img", { timeout: 15_000 });
  await shot(page, "01-quiz-question");

  await page.getByRole("button", { name: /Red fox/i }).click();
  await page.waitForSelector('[data-testid="quiz-explain"]');
  await shot(page, "02-quiz-answer");

  await page.goto(`${origin}#/lookup`, { waitUntil: "networkidle" });
  await ready(page);
  await page.getByRole("button", { name: "4", exact: true }).click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await page.getByRole("button", { name: "4 to 6 cm", exact: true }).click();
  await page.getByRole("button", { name: "Straight line", exact: true }).click();
  await page.waitForSelector('[data-testid="lookup-results"]');
  await shot(page, "03-lookup-narrowing");

  await page.goto(`${origin}#/animals/red-fox`, { waitUntil: "networkidle" });
  await ready(page);
  await page.waitForSelector("img");
  await shot(page, "04-animal-card");

  await page.evaluate(() => {
    localStorage.setItem("track-trainer.theme", JSON.stringify("clay"));
    localStorage.setItem("track-trainer.scheme", JSON.stringify("light"));
    localStorage.setItem("track-trainer.motion", JSON.stringify("static"));
  });
  await page.goto(`${origin}?shot=clay-light#/`, { waitUntil: "networkidle" });
  await ready(page);
  await page.selectOption('select[aria-label="Theme"]', "clay");
  await page.getByRole("button", { name: "Light", exact: true }).click();
  await page.evaluate(
    () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
  );
  await page.mouse.move(0, 0);
  await page.waitForTimeout(300);
  await shot(page, "05-clay-light");

  await desktop.close();

  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    colorScheme: "dark",
    reducedMotion: "no-preference",
  });
  const mobile = await phone.newPage();
  await mobile.goto(origin, { waitUntil: "networkidle" });
  await mobile.evaluate(() => {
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
  });
  await mobile.goto(`${origin}#/quiz`, { waitUntil: "networkidle" });
  await ready(mobile);
  await mobile.waitForSelector("img");
  await shot(mobile, "06-phone-390");

  await phone.close();
  await browser.close();

  await contactSheet([
    "01-quiz-question.png",
    "02-quiz-answer.png",
    "03-lookup-narrowing.png",
    "04-animal-card.png",
    "05-clay-light.png",
    "06-phone-390.png",
  ]);
} catch (err) {
  console.error(err);
  exit = 1;
} finally {
  child.kill("SIGTERM");
}
process.exit(exit);
