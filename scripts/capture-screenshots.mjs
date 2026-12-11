#!/usr/bin/env node
/**
 * ScribeNode — Automated Headless Browser Screenshot Capture (Playwright)
 *
 * Captures crisp, deterministic screenshots of ScribeNode across:
 *   - 3 responsive viewports: desktop (1440x900), tablet (834x1194), mobile (390x844)
 *   - 2 core views: queue (Upload & Queue) and transcript (Single Transcript Review)
 *   - 2 themes: light and dark
 *
 * Designed to run ephemerally in CI (`.github/workflows/update-screenshots.yml`)
 * or locally without adding Playwright to `package.json` dependencies.
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SCREENSHOT_VIEWPORTS = [
  {
    name: "desktop",
    label: "Desktop (1440x900)",
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  },
  {
    name: "tablet",
    label: "Tablet (834x1194)",
    width: 834,
    height: 1194,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
  {
    name: "mobile",
    label: "Mobile (390x844)",
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
];

export const SCREENSHOT_VIEWS = ["queue", "transcript"];
export const SCREENSHOT_THEMES = ["light", "dark"];
export const DEFAULT_OUTPUT_DIR = path.join("docs", "images", "screenshots");

/**
 * Parse CLI arguments cleanly without turning empty string values into booleans.
 * @param {string[]} argv
 * @returns {Record<string, string | boolean>}
 */
export function parseCliArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) {
      args[key] = true;
    } else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

/**
 * Build canonical screenshot filename for a viewport/view/theme combination.
 * Example: `desktop-queue-dark.png`
 * @param {{ viewport: string, view: string, theme: string }} spec
 * @returns {string}
 */
export function getScreenshotFilename({ viewport, view, theme }) {
  return `${viewport}-${view}-${theme}.png`;
}

/**
 * Return the full ordered matrix of all 12 expected screenshot specs.
 */
export function getScreenshotMatrix() {
  const matrix = [];
  for (const viewport of SCREENSHOT_VIEWPORTS) {
    for (const view of SCREENSHOT_VIEWS) {
      for (const theme of SCREENSHOT_THEMES) {
        matrix.push({
          viewport,
          view,
          theme,
          filename: getScreenshotFilename({ viewport: viewport.name, view, theme }),
        });
      }
    }
  }
  return matrix;
}

/**
 * Load Playwright from an ephemeral install directory (`--playwright-dir`) or local node_modules.
 * @param {string} [playwrightDir]
 */
function loadPlaywright(playwrightDir = "") {
  if (playwrightDir) {
    const resolvedDir = path.resolve(playwrightDir);
    const dirRequire = createRequire(path.join(resolvedDir, "package.json"));
    return dirRequire("playwright");
  }
  const localRequire = createRequire(import.meta.url);
  return localRequire("playwright");
}

/**
 * Poll `/health` until the ScribeNode server responds with HTTP 200.
 * @param {string} baseUrl
 * @param {number} [timeoutMs]
 */
async function waitForServerReady(baseUrl, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  const healthUrl = `${baseUrl.replace(/\/+$/, "")}/health`;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(healthUrl);
      if (res.ok) return;
    } catch {
      // Server still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
  throw new Error(`Timed out waiting for ScribeNode server at ${healthUrl}`);
}

/**
 * Spawn the built production ScribeNode server (`dist/server.cjs`) with sample episodes enabled.
 * @param {number} port
 */
function startScribeNodeServer(port) {
  const serverEntry = path.resolve("dist", "server.cjs");
  if (!fs.existsSync(serverEntry)) {
    throw new Error(`Missing ${serverEntry}. Run "npm run build" before capturing screenshots.`);
  }

  const child = spawn(process.execPath, [serverEntry], {
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(port),
      DISABLE_DEFAULT_ITEMS: "false",
      BASIC_AUTH_ENABLED: "false",
      GEMINI_API_KEY: process.env.GEMINI_API_KEY || "screenshot-preview-placeholder",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  child.stdout?.on("data", (chunk) => {
    const text = String(chunk).trim();
    if (text) console.log(`[server] ${text}`);
  });
  child.stderr?.on("data", (chunk) => {
    const text = String(chunk).trim();
    if (text) console.error(`[server:err] ${text}`);
  });

  return child;
}

/**
 * Reset page and primary scrollable container positions to the top before capturing.
 * @param {import("playwright").Page} page
 */
async function resetScrollPositions(page) {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    for (const el of document.querySelectorAll("main, [class*='overflow-y-auto']")) {
      el.scrollTop = 0;
    }
  });
}

/**
 * Navigate from the Queue view into the seeded sample transcript review view across all viewports.
 * @param {import("playwright").Page} page
 */
async function openSampleTranscript(page) {
  const visibleReviewBtn = page.locator("button:visible", { hasText: /^\s*Review\s*$/ }).first();
  if ((await visibleReviewBtn.count()) > 0) {
    await visibleReviewBtn.scrollIntoViewIfNeeded();
    await visibleReviewBtn.click();
  } else {
    const menuBtn = page.locator('button[aria-label="Open navigation menu"]:visible').first();
    if ((await menuBtn.count()) > 0) {
      await menuBtn.click();
    }
    const sampleBtn = page
      .locator("text=Interview_Sarah_Drabner_Final.mp3 >> visible=true")
      .first();
    await sampleBtn.waitFor({ state: "visible", timeout: 15000 });
    await sampleBtn.click();
  }

  await page.locator("text=SPEAKER A >> visible=true").first().waitFor({
    state: "visible",
    timeout: 15000,
  });
}

/**
 * Format byte size cleanly for CI step summary tables.
 * @param {number} bytes
 * @returns {string}
 */
export function formatFileSizeKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

/**
 * Escape a value for safe inclusion inside a single Markdown table cell.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeMarkdownTableCell(value) {
  return String(value ?? "")
    .replace(/[\r\n]+/g, " ")
    .replace(/[\\|]/g, (ch) => (ch === "\\" ? "\\\\" : "\\|"));
}

/**
 * Render a Markdown summary table of all captured screenshots.
 * @param {Array<{ filename: string, viewport: string, view: string, theme: string, bytes: number }>} items
 */
export function formatScreenshotSummaryMarkdown(items) {
  const rows = [
    "## Automated UI Screenshots Captured",
    "",
    "| File | Viewport | View | Theme | Size |",
    "| :--- | :--- | :--- | :--- | ---: |",
  ];
  for (const item of items) {
    const safeFilename = escapeMarkdownTableCell(String(item.filename || "").replace(/`/g, ""));
    const safeViewport = escapeMarkdownTableCell(item.viewport);
    const safeView = escapeMarkdownTableCell(item.view);
    const safeTheme = escapeMarkdownTableCell(item.theme);
    rows.push(
      `| \`${safeFilename}\` | ${safeViewport} | ${safeView} | ${safeTheme} | ${formatFileSizeKb(item.bytes)} |`
    );
  }
  return `${rows.join("\n")}\n`;
}

async function runCli() {
  const args = parseCliArgs(process.argv.slice(2));
  const outDir = path.resolve(
    typeof args["out-dir"] === "string" ? args["out-dir"] : DEFAULT_OUTPUT_DIR
  );
  const playwrightDir = typeof args["playwright-dir"] === "string" ? args["playwright-dir"] : "";
  const port = Number.parseInt(typeof args.port === "string" ? args.port : "3199", 10);
  const shouldStartServer = Boolean(args["start-server"]);
  const baseUrl =
    typeof args["base-url"] === "string" ? args["base-url"] : `http://127.0.0.1:${port}`;
  const summaryPath = process.env.GITHUB_STEP_SUMMARY || "";

  fs.mkdirSync(outDir, { recursive: true });

  const { chromium } = loadPlaywright(playwrightDir);
  let serverProc = null;
  let browser = null;

  try {
    if (shouldStartServer) {
      serverProc = startScribeNodeServer(port);
    }
    await waitForServerReady(baseUrl);

    browser = await chromium.launch({ headless: true });
    const captured = [];

    for (const viewport of SCREENSHOT_VIEWPORTS) {
      for (const theme of SCREENSHOT_THEMES) {
        const context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          deviceScaleFactor: viewport.deviceScaleFactor,
          isMobile: viewport.isMobile,
          hasTouch: viewport.hasTouch,
          colorScheme: theme,
          reducedMotion: "reduce",
        });

        await context.addInitScript((selectedTheme) => {
          window.localStorage.setItem("scribenode_theme", selectedTheme);
        }, theme);

        const page = await context.newPage();

        try {
          await page.goto(baseUrl, { waitUntil: "networkidle", timeout: 30000 });
          await page.evaluate(() => document.fonts.ready);
          await page
            .locator("text=Interview_Sarah_Drabner_Final.mp3 >> visible=true")
            .first()
            .waitFor({ state: "visible", timeout: 15000 });

          // 1. Capture Upload & Transcript Queue view
          await resetScrollPositions(page);
          await page.waitForTimeout(300);
          const queueFile = getScreenshotFilename({
            viewport: viewport.name,
            view: "queue",
            theme,
          });
          const queuePath = path.join(outDir, queueFile);
          await page.screenshot({ path: queuePath, fullPage: false });
          const queueBytes = fs.statSync(queuePath).size;
          console.log(`[CAPTURED] ${queueFile} (${formatFileSizeKb(queueBytes)})`);
          captured.push({
            filename: queueFile,
            viewport: viewport.label,
            view: "Queue & Upload",
            theme,
            bytes: queueBytes,
          });

          // 2. Capture Single Transcript Review view
          await openSampleTranscript(page);
          await resetScrollPositions(page);
          await page.waitForTimeout(350);
          const transcriptFile = getScreenshotFilename({
            viewport: viewport.name,
            view: "transcript",
            theme,
          });
          const transcriptPath = path.join(outDir, transcriptFile);
          await page.screenshot({ path: transcriptPath, fullPage: false });
          const transcriptBytes = fs.statSync(transcriptPath).size;
          console.log(`[CAPTURED] ${transcriptFile} (${formatFileSizeKb(transcriptBytes)})`);
          captured.push({
            filename: transcriptFile,
            viewport: viewport.label,
            view: "Single Transcript",
            theme,
            bytes: transcriptBytes,
          });
        } finally {
          await context.close();
        }
      }
    }

    if (summaryPath) {
      fs.appendFileSync(summaryPath, formatScreenshotSummaryMarkdown(captured), "utf-8");
    }
    console.log(`Captured ${captured.length} screenshots into ${outDir}`);
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    if (serverProc) {
      serverProc.kill("SIGTERM");
    }
  }
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  runCli().catch((err) => {
    console.error("[ERROR] Screenshot capture failed:", err);
    process.exit(1);
  });
}
