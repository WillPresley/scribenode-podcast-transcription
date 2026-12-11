import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
  SCREENSHOT_VIEWPORTS,
  SCREENSHOT_VIEWS,
  SCREENSHOT_THEMES,
  parseCliArgs,
  getScreenshotFilename,
  getScreenshotMatrix,
  formatFileSizeKb,
  escapeMarkdownTableCell,
  formatScreenshotSummaryMarkdown,
} from "../../scripts/capture-screenshots.mjs";

describe("Automated UI Screenshot Capture Matrix (scripts/capture-screenshots.mjs)", () => {
  it("defines desktop, tablet, and mobile viewports across queue/transcript and light/dark themes", () => {
    expect(SCREENSHOT_VIEWPORTS.map((v) => v.name)).toEqual(["desktop", "tablet", "mobile"]);
    expect(SCREENSHOT_VIEWS).toEqual(["queue", "transcript"]);
    expect(SCREENSHOT_THEMES).toEqual(["light", "dark"]);

    const matrix = getScreenshotMatrix();
    expect(matrix).toHaveLength(12);
    expect(matrix[0].filename).toBe("desktop-queue-light.png");
    expect(matrix[matrix.length - 1].filename).toBe("mobile-transcript-dark.png");
  });

  it("formats canonical filenames, CLI args, and CI summary markdown cleanly", () => {
    expect(getScreenshotFilename({ viewport: "tablet", view: "transcript", theme: "dark" })).toBe(
      "tablet-transcript-dark.png"
    );

    expect(
      parseCliArgs(["--start-server", "--port", "3199", "--out-dir", "docs/images/screenshots"])
    ).toEqual({
      "start-server": true,
      port: "3199",
      "out-dir": "docs/images/screenshots",
    });

    expect(formatFileSizeKb(2048)).toBe("2.0 KB");
    const md = formatScreenshotSummaryMarkdown([
      {
        filename: "desktop-queue-light.png",
        viewport: "Desktop (1440x900)",
        view: "Queue & Upload",
        theme: "light",
        bytes: 153600,
      },
    ]);
    expect(md).toContain("## Automated UI Screenshots Captured");
    expect(md).toContain(
      "| `desktop-queue-light.png` | Desktop (1440x900) | Queue & Upload | light | 150.0 KB |"
    );
    expect(escapeMarkdownTableCell("a\\|b\nc")).toBe("a\\\\\\|b c");
  });

  it("references all 12 expected screenshot paths with matching full-size raw links in README.md", () => {
    const readme = fs.readFileSync(path.join(process.cwd(), "README.md"), "utf-8");
    const matrix = getScreenshotMatrix();

    for (const spec of matrix) {
      expect(readme).toContain(
        `href="docs/images/screenshots/${spec.filename}?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/screenshots/${spec.filename}"`
      );
    }
    expect(readme).not.toContain("<picture>");
  });
});
