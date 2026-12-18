import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  RELEASE_CODENAMES,
  buildReleaseBody,
  cleanGeneratedPrNotes,
  escapeHtmlText,
  extractChangelogSection,
  formatCollapsibleCommitsSection,
  formatDockerPullBlock,
  formatReleaseTitle,
  generateSha256Sums,
  getReleaseCodename,
  getReleaseSeriesKey,
  normalizeVersion,
  parseArgs,
  parseChangelogSections,
  parseGitLogLines,
  parseSemverTags,
} from "../../scripts/release-notes.mjs";

describe("Native GitHub Release Notes & Codename Generator (scripts/release-notes.mjs)", () => {
  const rootChangelog = fs.readFileSync(path.join(process.cwd(), "CHANGELOG.md"), "utf-8");

  describe("Sequential Chelsea FC Codename Registry", () => {
    it("maps release series chronologically starting from v1.0 = Zola through v1.9 = Essien (with patches sharing their X.Y legend)", () => {
      expect(RELEASE_CODENAMES).toEqual([
        "Zola",
        "di Matteo",
        "Wise",
        "Poyet",
        "Terry",
        "Lampard",
        "Drogba",
        "Cech",
        "Cole",
        "Essien",
        "Makelele",
        "Hazard",
        "Azpi",
        "Kante",
      ]);

      expect(getReleaseSeriesKey("1.5.5")).toBe("1.5");
      expect(getReleaseCodename("1.0.0", rootChangelog)).toBe("Zola");
      expect(getReleaseCodename("1.1.0", rootChangelog)).toBe("di Matteo");
      expect(getReleaseCodename("1.2.0", rootChangelog)).toBe("Wise");
      expect(getReleaseCodename("1.3.0", rootChangelog)).toBe("Poyet");
      expect(getReleaseCodename("1.4.0", rootChangelog)).toBe("Terry");
      expect(getReleaseCodename("1.5.0", rootChangelog)).toBe("Lampard");
      expect(getReleaseCodename("1.5.1", rootChangelog)).toBe("Lampard");
      expect(getReleaseCodename("1.5.5", rootChangelog)).toBe("Lampard");
      expect(getReleaseCodename("1.6.0", rootChangelog)).toBe("Drogba");
      expect(getReleaseCodename("1.7.0", rootChangelog)).toBe("Cech");
      expect(getReleaseCodename("v1.8.0", rootChangelog)).toBe("Cole");
      expect(getReleaseCodename("v1.9.0", rootChangelog)).toBe("Essien");
      expect(getReleaseCodename("v1.9.2", rootChangelog)).toBe("Essien");
    });

    it("advances seamlessly across future 1.10.x or 2.0.x jumps without skipping legends", () => {
      const futureChangelog = `## [2.1.0] - 2027-03-01 — Next Minor\n- Minor update\n\n## [2.0.0] - 2027-02-01 — Next Major\n- Major update\n\n${rootChangelog}`;

      expect(getReleaseCodename("1.9.0", futureChangelog)).toBe("Essien");
      expect(getReleaseCodename("2.0.0", futureChangelog)).toBe("Makelele");
      expect(getReleaseCodename("2.1.0", futureChangelog)).toBe("Hazard");
    });

    it("returns null for malformed version strings or versions beyond the configured roster", () => {
      expect(getReleaseCodename("invalid")).toBeNull();
      expect(getReleaseCodename("")).toBeNull();
      expect(getReleaseCodename("1.99.0")).toBeNull();
    });
  });

  describe("SemVer, CLI Arg Parsing & Normalization Utilities", () => {
    it("normalizes versions with or without leading v", () => {
      expect(normalizeVersion("v1.8.0")).toBe("1.8.0");
      expect(normalizeVersion("V2.1.0")).toBe("2.1.0");
      expect(normalizeVersion(" 1.7.0 ")).toBe("1.7.0");
    });

    it("preserves empty string CLI flag values instead of coercing them to boolean true", () => {
      const parsed = parseArgs([
        "--version",
        "1.8.0",
        "--previous-tag",
        "",
        "--current-tag",
        "v1.8.0",
        "--no-docker",
      ]);

      expect(parsed.version).toBe("1.8.0");
      expect(parsed["previous-tag"]).toBe("");
      expect(parsed["current-tag"]).toBe("v1.8.0");
      expect(parsed["no-docker"]).toBe(true);
    });

    it("computes OCI / Docker SemVer tags accurately", () => {
      expect(parseSemverTags("1.8.0")).toEqual({
        full: "v1.8.0",
        minor: "1.8",
        major: "1",
      });
      expect(parseSemverTags("v2.3.4")).toEqual({
        full: "v2.3.4",
        minor: "2.3",
        major: "2",
      });
      expect(parseSemverTags("not-a-semver")).toBeNull();
    });
  });

  describe("CHANGELOG.md Parsing & Release Title Formatting", () => {
    it("extracts real root CHANGELOG.md entries cleanly for v1.8.0, v1.7.0, and v1.0.0", () => {
      const allSections = parseChangelogSections(rootChangelog);
      expect(allSections.length).toBeGreaterThanOrEqual(9);

      const v180 = extractChangelogSection(rootChangelog, "1.8.0");
      expect(v180).not.toBeNull();
      expect(v180?.date).toBe("2026-12-11");
      expect(v180?.title).toContain("Dedicated ASR");
      expect(v180?.body).toContain("### Added");
      expect(v180?.body).not.toMatch(/\n---$/);

      const v100 = extractChangelogSection(rootChangelog, "v1.0.0");
      expect(v100).not.toBeNull();
      expect(v100?.title).toBe("Initial Release");
    });

    it("formats release titles with the sequential Chelsea FC legend codename", () => {
      expect(formatReleaseTitle("1.0.0", "Initial Release", rootChangelog)).toBe(
        'v1.0.0 "Zola" — Initial Release'
      );
      expect(formatReleaseTitle("1.7.0", "Gemini 4 Hydrogen Flagship", rootChangelog)).toBe(
        'v1.7.0 "Cech" — Gemini 4 Hydrogen Flagship'
      );
      expect(formatReleaseTitle("1.8.0", "Dedicated ASR & Smart Caching", rootChangelog)).toBe(
        'v1.8.0 "Cole" — Dedicated ASR & Smart Caching'
      );
      expect(formatReleaseTitle("1.8.0", "", rootChangelog)).toBe('v1.8.0 "Cole"');
      expect(formatReleaseTitle("1.99.0", "Future")).toBe("v1.99.0 — Future");
    });
  });

  describe("GHCR Block, PR Notes, Collapsible Commits & Full Body Assembly", () => {
    it("formats GHCR pull snippet with lowercased repository and SemVer tags", () => {
      const block = formatDockerPullBlock("OwnerName/ScribeNode", "1.8.0");
      expect(block).toContain("docker pull ghcr.io/ownername/scribenode:v1.8.0");
      expect(block).toContain("ghcr.io/ownername/scribenode:1.8");
      expect(block).toContain("docker-compose.yml");
      expect(block).toContain("SHA256SUMS.txt");
    });

    it("parses tab-delimited git log lines and builds a collapsible commit section with compare URL", () => {
      const rawLog = [
        "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\taaaaaaa\tfeat: add <ASR> orange theme\tAlice",
        "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb\tbbbbbbb\tfix: preserve uploads/.gitkeep\tBob",
      ].join("\n");

      const commits = parseGitLogLines(rawLog);
      expect(commits).toHaveLength(2);
      expect(commits[0].shortSha).toBe("aaaaaaa");

      const section = formatCollapsibleCommitsSection({
        commits,
        repo: "acme/scribenode",
        previousTag: "v1.7.0",
        currentTag: "v1.8.0",
      });

      expect(section).toContain("<details>");
      expect(section).toContain("<summary><strong>Commits since v1.7.0 (2)</strong></summary>");
      expect(section).toContain(
        "[`aaaaaaa`](https://github.com/acme/scribenode/commit/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa)"
      );
      expect(section).toContain("&lt;ASR&gt;");
      expect(section).toContain(
        "**Full Changelog**: https://github.com/acme/scribenode/compare/v1.7.0...v1.8.0"
      );
    });

    it("escapes ampersands, angle brackets, and newlines in commit subjects and authors in a single pass", () => {
      expect(escapeHtmlText("A & B <script>x</script>\nline2")).toBe(
        "A &amp; B &lt;script&gt;x&lt;/script&gt; line2"
      );

      const section = formatCollapsibleCommitsSection({
        commits: [
          {
            sha: "cccccccccccccccccccccccccccccccccccccccc",
            shortSha: "ccccccc",
            subject: "fix: escape &lt;img&gt; <tag> & pipes",
            author: "Dev <bot&ops>",
          },
        ],
        repo: "acme/scribenode",
        previousTag: "v1.8.0",
        currentTag: "v1.8.1",
      });

      expect(section).toContain("&amp;lt;img&amp;gt; &lt;tag&gt; &amp; pipes");
      expect(section).toContain("— Dev &lt;bot&amp;ops&gt;");
    });

    it("never renders 'Commits since true' when previousTag is empty or invalid", () => {
      const commits = [
        {
          sha: "1111111111111111111111111111111111111111",
          shortSha: "1111111",
          subject: "feat: initial commit",
          author: "Maintainer",
        },
      ];

      for (const badPrev of ["", "true", undefined]) {
        const section = formatCollapsibleCommitsSection({
          commits,
          repo: "acme/scribenode",
          previousTag: badPrev,
          currentTag: "v1.0.0",
        });
        expect(section).toContain("<summary><strong>Included Commits (1)</strong></summary>");
        expect(section).not.toContain("Commits since true");
        expect(section).not.toContain("**Full Changelog**");
      }
    });

    it("cleans duplicate Full Changelog and empty headers from GitHub generate-notes output", () => {
      expect(
        cleanGeneratedPrNotes(
          "## What's Changed\n\n**Full Changelog**: https://github.com/a/b/compare/v1.7.0...v1.8.0"
        )
      ).toBe("");

      const kept = cleanGeneratedPrNotes(
        "## What's Changed\n* Add ASR by @dev in https://github.com/a/b/pull/42\n\n**Full Changelog**: https://github.com/a/b/compare/v1.7.0...v1.8.0"
      );
      expect(kept).toContain("## What's Changed");
      expect(kept).toContain("pull/42");
      expect(kept).not.toContain("**Full Changelog**");
    });

    it("assembles curated CHANGELOG body + GHCR block + PR notes + collapsible commits cleanly", () => {
      const { title, body, codename } = buildReleaseBody({
        version: "1.8.0",
        changelogMarkdown: rootChangelog,
        repo: "acme/scribenode",
        previousTag: "v1.7.0",
        currentTag: "v1.8.0",
        commits: [
          {
            sha: "1111111111111111111111111111111111111111",
            shortSha: "1111111",
            subject: "feat: bump to v1.8.0",
            author: "Maintainer",
          },
        ],
        prNotes: "## What's Changed\n* Bump deps by @dependabot in #99",
        includeDockerBlock: true,
      });

      expect(codename).toBe("Cole");
      expect(title).toMatch(/^v1\.8\.0 "Cole" — /);
      expect(body).toContain("### Added");
      expect(body).toContain("docker pull ghcr.io/acme/scribenode:v1.8.0");
      expect(body).toContain("Bump deps by @dependabot in #99");
      expect(body).toContain("<details>");
      expect(body).toContain("https://github.com/acme/scribenode/compare/v1.7.0...v1.8.0");
    });
  });

  describe("SHA-256 Asset Checksum Generator", () => {
    it("generates standard sha256sum lines for Option A release assets", () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "scribenode-sha-"));
      try {
        const f1 = path.join(tmpDir, "docker-compose.yml");
        const f2 = path.join(tmpDir, ".env.example");
        fs.writeFileSync(f1, "services:\n  app:\n", "utf-8");
        fs.writeFileSync(f2, "PORT=3000\n", "utf-8");

        const sums = generateSha256Sums([f1, f2, path.join(tmpDir, "missing.txt")]);
        const lines = sums.trim().split("\n");
        expect(lines).toHaveLength(2);
        expect(lines[0]).toMatch(/^[a-f0-9]{64}  docker-compose\.yml$/);
        expect(lines[1]).toMatch(/^[a-f0-9]{64}  \.env\.example$/);
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  });
});
