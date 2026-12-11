import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  MAJOR_RELEASE_CODENAMES,
  buildReleaseBody,
  cleanGeneratedPrNotes,
  extractChangelogSection,
  formatCollapsibleCommitsSection,
  formatDockerPullBlock,
  formatReleaseTitle,
  generateSha256Sums,
  getReleaseCodename,
  normalizeVersion,
  parseChangelogSections,
  parseGitLogLines,
  parseSemverTags,
} from "../../scripts/release-notes.mjs";

describe("Native GitHub Release Notes & Codename Generator (scripts/release-notes.mjs)", () => {
  describe("Major-Version Chelsea FC Codename Registry", () => {
    it("maps major versions v1 through v14 to the exact configured Chelsea FC legend order", () => {
      expect(MAJOR_RELEASE_CODENAMES).toEqual([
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

      expect(getReleaseCodename("1.0.0")).toBe("Zola");
      expect(getReleaseCodename("v1.8.0")).toBe("Zola");
      expect(getReleaseCodename("2.0.0")).toBe("di Matteo");
      expect(getReleaseCodename("3.4.1")).toBe("Wise");
      expect(getReleaseCodename("6.0.0")).toBe("Lampard");
      expect(getReleaseCodename("7.2.0")).toBe("Drogba");
      expect(getReleaseCodename("14.0.0")).toBe("Kante");
    });

    it("returns null for major versions outside the configured roster or malformed strings", () => {
      expect(getReleaseCodename("0.9.0")).toBeNull();
      expect(getReleaseCodename("15.0.0")).toBeNull();
      expect(getReleaseCodename("invalid")).toBeNull();
      expect(getReleaseCodename("")).toBeNull();
    });
  });

  describe("SemVer & Normalization Utilities", () => {
    it("normalizes versions with or without leading v", () => {
      expect(normalizeVersion("v1.8.0")).toBe("1.8.0");
      expect(normalizeVersion("V2.1.0")).toBe("2.1.0");
      expect(normalizeVersion(" 1.7.0 ")).toBe("1.7.0");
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
      const changelogRaw = fs.readFileSync(path.join(process.cwd(), "CHANGELOG.md"), "utf-8");
      const allSections = parseChangelogSections(changelogRaw);
      expect(allSections.length).toBeGreaterThanOrEqual(9);

      const v180 = extractChangelogSection(changelogRaw, "1.8.0");
      expect(v180).not.toBeNull();
      expect(v180?.date).toBe("2026-12-11");
      expect(v180?.title).toContain("Dedicated ASR");
      expect(v180?.body).toContain("### Added");
      expect(v180?.body).not.toMatch(/\n---$/);

      const v100 = extractChangelogSection(changelogRaw, "v1.0.0");
      expect(v100).not.toBeNull();
      expect(v100?.title).toBe("Initial Release");
    });

    it("formats release titles with the Chelsea FC major-version codename", () => {
      expect(formatReleaseTitle("1.8.0", "Dedicated ASR & Smart Caching")).toBe(
        'v1.8.0 "Zola" — Dedicated ASR & Smart Caching'
      );
      expect(formatReleaseTitle("2.0.0", "Next Gen")).toBe('v2.0.0 "di Matteo" — Next Gen');
      expect(formatReleaseTitle("1.8.0")).toBe('v1.8.0 "Zola"');
      expect(formatReleaseTitle("15.0.0", "Future")).toBe("v15.0.0 — Future");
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
      const changelogRaw = fs.readFileSync(path.join(process.cwd(), "CHANGELOG.md"), "utf-8");
      const { title, body, codename } = buildReleaseBody({
        version: "1.8.0",
        changelogMarkdown: changelogRaw,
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

      expect(codename).toBe("Zola");
      expect(title).toMatch(/^v1\.8\.0 "Zola" — /);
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
