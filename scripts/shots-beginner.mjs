import { chromium } from "playwright-core";
import { mkdir, copyFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { accessSync } from "node:fs";

const root = dirname(fileURLToPath(new URL(".", import.meta.url)));
const shots = join(root, "shots");
const docsShots = join(root, "docs", "shots");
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
  const docsPath = join(docsShots, `${name}.png`);
  await copyFile(path, docsPath);
  console.log("wrote", path);
  console.log("wrote", docsPath);
  return path;
}

const child = startPreview();
let exit = 0;
try {
  await waitForServer(origin);
  const require = createRequire(import.meta.url);
  const executablePath = chromeCandidates.find((p) => {
    try {
      accessSync(p);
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
  await mkdir(docsShots, { recursive: true });

  const desktop = await browser.newContext({
    viewport: { width: 1280, height: 860 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
    reducedMotion: "no-preference",
  });
  const page = await desktop.newPage();

  await page.goto(origin, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());

  await page.goto(`${origin}#/quiz`, { waitUntil: "networkidle" });
  await ready(page);
  await page.waitForSelector('[data-testid="quiz-intro"]');
  await shot(page, "08-beginner-intro");

  await page.getByRole("button", { name: "Start the quiz" }).click();
  await page.waitForSelector("img", { timeout: 15_000 });
  await ready(page);
  await shot(page, "09-beginner-question");

  await page.getByRole("button", { name: "Hint", exact: true }).click();
  await page.waitForSelector('[data-testid="quiz-hint"]');
  await ready(page);
  await shot(page, "10-beginner-question-hint");

  await page.getByRole("button", { name: /Domestic dog/i }).click();
  await page.waitForSelector('[data-testid="quiz-explain"]');
  await ready(page);
  await shot(page, "11-beginner-answer");

  await page.goto(`${origin}#/`, { waitUntil: "networkidle" });
  await ready(page);
  await shot(page, "12-level-switch");

  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.goto(`${origin}#/quiz`, { waitUntil: "networkidle" });
  await ready(page);
  await page.waitForSelector("img", { timeout: 15_000 });
  // Advanced has no intro and four choices.
  const advancedReady = await page.evaluate(() => {
    const intro = document.querySelector('[data-testid="quiz-intro"]');
    const choices = document.querySelectorAll(".choice");
    const hint = document.querySelector('[data-testid="quiz-hint-button"]');
    return !intro && choices.length === 4 && !hint;
  });
  if (!advancedReady)
    throw new Error("Advanced quiz did not look unchanged (4 choices, no intro, no hint)");
  await shot(page, "13-advanced-quiz-gloss-dark");

  await desktop.close();
  await browser.close();
} catch (err) {
  console.error(err);
  exit = 1;
} finally {
  child.kill("SIGTERM");
}
process.exit(exit);
