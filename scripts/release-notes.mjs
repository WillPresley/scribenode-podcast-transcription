#!/usr/bin/env node
/**
 * ScribeNode Native GitHub Release Notes & Asset Checksum Generator
 *
 * Zero-dependency ESM helper used by GitHub Actions workflows
 * (`.github/workflows/deploy.yml` and `.github/workflows/backfill-releases.yml`)
 * to assemble curated GitHub Release titles, Chelsea FC major-version codenames,
 * CHANGELOG.md excerpts, GHCR pull instructions, auto-linked PR/commit histories,
 * and SHA-256 checksums for release assets.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Sequential Chelsea FC legend release codenames (1-per-X.Y release series):
 *   1.0.x -> Zola       | 1.5.x -> Lampard   | 1.10 / 2.0 -> Makelele
 *   1.1.x -> di Matteo  | 1.6.x -> Drogba    | next       -> Hazard
 *   1.2.x -> Wise       | 1.7.x -> Cech      | next       -> Azpi
 *   1.3.x -> Poyet      | 1.8.x -> Cole      | next       -> Kante
 *   1.4.x -> Terry      | 1.9.x -> Essien
 */
export const RELEASE_CODENAMES = [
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
];

/** Backwards-compatible alias for RELEASE_CODENAMES. */
export const MAJOR_RELEASE_CODENAMES = RELEASE_CODENAMES;

/**
 * Normalize a version string by stripping any leading "v".
 * @param {string} version
 * @returns {string}
 */
export function normalizeVersion(version) {
  return String(version || "")
    .trim()
    .replace(/^v/i, "");
}

/**
 * Extract the `major.minor` release series key from a SemVer string (e.g. "1.5.5" -> "1.5").
 * Patch releases share their minor release series codename.
 * @param {string} version
 * @returns {string | null}
 */
export function getReleaseSeriesKey(version) {
  const clean = normalizeVersion(version);
  const match = /^(\d+)\.(\d+)\.\d+/.exec(clean);
  if (!match) return null;
  return `${Number.parseInt(match[1], 10)}.${Number.parseInt(match[2], 10)}`;
}

/**
 * Resolve the Chelsea FC legend codename for a release version.
 *
 * Assigns legends sequentially per unique `major.minor` release series starting
 * from `1.0` ("Zola") -> `1.1` ("di Matteo") -> ... -> `1.8` ("Cole") -> next
 * (`1.9` or `2.0` -> "Essien", etc.). Patch releases (e.g. `1.5.1`, `1.5.5`)
 * inherit their `major.minor` series codename ("Lampard").
 *
 * When `changelogMarkdown` is provided, series order is derived chronologically
 * from `CHANGELOG.md` so jumping across major versions (e.g. `1.9` -> `2.0`)
 * continues cleanly without skipping legends.
 *
 * @param {string} version
 * @param {string} [changelogMarkdown]
 * @returns {string | null}
 */
export function getReleaseCodename(version, changelogMarkdown = "") {
  const seriesKey = getReleaseSeriesKey(version);
  if (!seriesKey) return null;

  if (changelogMarkdown && changelogMarkdown.trim()) {
    const chronologicalSeries = [];
    const seen = new Set();
    const entriesOldestFirst = parseChangelogSections(changelogMarkdown).reverse();
    for (const entry of entriesOldestFirst) {
      const key = getReleaseSeriesKey(entry.version);
      if (key && !seen.has(key)) {
        seen.add(key);
        chronologicalSeries.push(key);
      }
    }

    const idx = chronologicalSeries.indexOf(seriesKey);
    if (idx !== -1) {
      return idx < RELEASE_CODENAMES.length ? RELEASE_CODENAMES[idx] : null;
    }

    // If version is newer than CHANGELOG.md entries, resolve the next sequential legend
    if (chronologicalSeries.length > 0 && chronologicalSeries.length < RELEASE_CODENAMES.length) {
      return RELEASE_CODENAMES[chronologicalSeries.length];
    }
  }

  // Fallback without CHANGELOG.md: direct 1.x minor index (1.0 -> 0 Zola, 1.8 -> 8 Cole)
  const [majorStr, minorStr] = seriesKey.split(".");
  const major = Number.parseInt(majorStr, 10);
  const minor = Number.parseInt(minorStr, 10);
  if (major === 1 && minor >= 0 && minor < RELEASE_CODENAMES.length) {
    return RELEASE_CODENAMES[minor];
  }
  return null;
}

/**
 * Compute OCI / Docker SemVer tags for a release version.
 * Example: "1.8.0" -> { full: "v1.8.0", minor: "1.8", major: "1" }
 * @param {string} version
 * @returns {{ full: string, minor: string, major: string } | null}
 */
export function parseSemverTags(version) {
  const clean = normalizeVersion(version);
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/.exec(clean);
  if (!match) return null;
  const [, major, minor] = match;
  return {
    full: `v${clean}`,
    minor: `${major}.${minor}`,
    major,
  };
}

/**
 * Parse all release entries from a Keep-a-Changelog formatted CHANGELOG.md file.
 * @param {string} markdown
 * @returns {Array<{ version: string, date: string, title: string, body: string }>}
 */
export function parseChangelogSections(markdown) {
  if (!markdown || !markdown.trim()) return [];
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const releases = [];
  let current = null;

  for (const line of lines) {
    const headingMatch =
      /^##\s+\[([^\]]+)\](?:\s*-\s*(\d{4}-\d{2}-\d{2}))?(?:\s*[—-]\s*(.+))?$/.exec(line.trim());
    if (headingMatch) {
      if (current) {
        current.body = current.bodyLines
          .join("\n")
          .replace(/(?:\n---\s*)+$/g, "")
          .trim();
        releases.push({
          version: current.version,
          date: current.date,
          title: current.title,
          body: current.body,
        });
      }
      current = {
        version: normalizeVersion(headingMatch[1]),
        date: (headingMatch[2] || "").trim(),
        title: (headingMatch[3] || "").trim(),
        bodyLines: [],
      };
      continue;
    }

    if (current) {
      current.bodyLines.push(line);
    }
  }

  if (current) {
    current.body = current.bodyLines
      .join("\n")
      .replace(/(?:\n---\s*)+$/g, "")
      .trim();
    releases.push({
      version: current.version,
      date: current.date,
      title: current.title,
      body: current.body,
    });
  }

  return releases;
}

/**
 * Extract a specific version's changelog section from CHANGELOG.md.
 * @param {string} markdown
 * @param {string} version
 * @returns {{ version: string, date: string, title: string, body: string } | null}
 */
export function extractChangelogSection(markdown, version) {
  const target = normalizeVersion(version);
  return parseChangelogSections(markdown).find((entry) => entry.version === target) || null;
}

/**
 * Format the GitHub Release title including the Chelsea FC legend codename.
 * Example: `v1.8.0 "Cole" — Dedicated ASR, Smart Prompt Caching & Model-Aware Accents`
 * @param {string} version
 * @param {string} [subtitle]
 * @param {string} [changelogMarkdown]
 * @returns {string}
 */
export function formatReleaseTitle(version, subtitle = "", changelogMarkdown = "") {
  const clean = normalizeVersion(version);
  const codename = getReleaseCodename(clean, changelogMarkdown);
  const base = codename ? `v${clean} "${codename}"` : `v${clean}`;
  const trimmedSubtitle = String(subtitle || "").trim();
  return trimmedSubtitle ? `${base} — ${trimmedSubtitle}` : base;
}

/**
 * Build the GHCR container pull and homelab quick-start markdown block.
 * @param {string} repo - GitHub repository in `owner/name` format
 * @param {string} version
 * @returns {string}
 */
export function formatDockerPullBlock(repo, version) {
  const clean = normalizeVersion(version);
  const tags = parseSemverTags(clean);
  const repoLower = String(repo || "")
    .trim()
    .toLowerCase();
  if (!repoLower || !tags) return "";

  return [
    "### Container Image (GHCR) & Homelab Assets",
    "",
    "```bash",
    `docker pull ghcr.io/${repoLower}:${tags.full}`,
    `# Also tagged: ghcr.io/${repoLower}:${tags.minor} and ghcr.io/${repoLower}:latest`,
    "```",
    "",
    "Download the attached `docker-compose.yml` and `.env.example` assets (verified via `SHA256SUMS.txt`) to deploy or update your self-hosted stack.",
  ].join("\n");
}

/**
 * Parse delimited git log output (`%H\t%h\t%s\t%an`) into structured commit objects.
 * @param {string} rawLog
 * @returns {Array<{ sha: string, shortSha: string, subject: string, author: string }>}
 */
export function parseGitLogLines(rawLog) {
  if (!rawLog || !rawLog.trim()) return [];
  return rawLog
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [sha = "", shortSha = "", subject = "", author = ""] = line.split("\t");
      return {
        sha: sha.trim(),
        shortSha: shortSha.trim() || sha.trim().slice(0, 7),
        subject: subject.trim(),
        author: author.trim(),
      };
    })
    .filter((entry) => entry.sha && entry.subject);
}

const HTML_ESCAPE_MAP = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
};

/**
 * Escape HTML-significant characters in a single pass so commit metadata
 * renders safely inside Markdown `<details>` lists without raw HTML injection.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtmlText(value) {
  return String(value ?? "")
    .replace(/[\r\n]+/g, " ")
    .replace(/[&<>]/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

/**
 * Format a collapsible commit list with clickable GitHub commit links and compare URL.
 * @param {{ commits: Array<{ sha: string, shortSha: string, subject: string, author: string }>, repo: string, previousTag?: string, currentTag: string }} params
 * @returns {string}
 */
export function formatCollapsibleCommitsSection({ commits, repo, previousTag, currentTag }) {
  const normalizedRepo = typeof repo === "string" ? repo.trim() : "";
  const safePrevTag =
    typeof previousTag === "string" && previousTag.trim() && previousTag.trim() !== "true"
      ? previousTag.trim()
      : "";
  const safeCurrentTag = typeof currentTag === "string" ? currentTag.trim() : "";
  const blocks = [];

  if (Array.isArray(commits) && commits.length > 0 && normalizedRepo) {
    const label = safePrevTag
      ? `Commits since ${safePrevTag} (${commits.length})`
      : `Included Commits (${commits.length})`;
    const items = commits.map((commit) => {
      const safeSubject = escapeHtmlText(commit.subject);
      const safeAuthor = commit.author ? escapeHtmlText(commit.author) : "";
      const authorSuffix = safeAuthor ? ` — ${safeAuthor}` : "";
      return `- [\`${commit.shortSha}\`](https://github.com/${normalizedRepo}/commit/${commit.sha}) ${safeSubject}${authorSuffix}`;
    });

    blocks.push(
      [
        "<details>",
        `<summary><strong>${label}</strong></summary>`,
        "",
        ...items,
        "",
        "</details>",
      ].join("\n")
    );
  }

  if (safePrevTag && safeCurrentTag && normalizedRepo) {
    blocks.push(
      `**Full Changelog**: https://github.com/${normalizedRepo}/compare/${safePrevTag}...${safeCurrentTag}`
    );
  }

  return blocks.join("\n\n");
}

/**
 * Strip duplicate Full Changelog lines from GitHub's auto-generated PR notes when
 * we emit our own canonical compare URL at the bottom.
 * @param {string} prNotes
 * @returns {string}
 */
export function cleanGeneratedPrNotes(prNotes) {
  if (!prNotes || !prNotes.trim()) return "";
  const lines = prNotes
    .replace(/\r\n/g, "\n")
    .split("\n")
    .filter((line) => !/^\*\*Full Changelog\*\*:/i.test(line.trim()));

  const cleaned = lines.join("\n").trim();
  // Drop empty "## What's Changed" headers if there were no merged PR bullets
  const withoutHeaderOnly = cleaned.replace(/^##\s+What's Changed\s*$/i, "").trim();
  return withoutHeaderOnly;
}

/**
 * Assemble the complete GitHub Release body markdown.
 * @param {{
 *   version: string,
 *   changelogMarkdown?: string,
 *   repo?: string,
 *   previousTag?: string,
 *   currentTag?: string,
 *   commits?: Array<{ sha: string, shortSha: string, subject: string, author: string }>,
 *   prNotes?: string,
 *   includeDockerBlock?: boolean,
 * }} options
 * @returns {{ title: string, body: string, codename: string | null, changelogEntry: { version: string, date: string, title: string, body: string } | null }}
 */
export function buildReleaseBody({
  version,
  changelogMarkdown = "",
  repo = "",
  previousTag = "",
  currentTag = "",
  commits = [],
  prNotes = "",
  includeDockerBlock = true,
}) {
  const clean = normalizeVersion(version);
  const resolvedTag = currentTag || `v${clean}`;
  const codename = getReleaseCodename(clean, changelogMarkdown);
  const changelogEntry = extractChangelogSection(changelogMarkdown, clean);
  const title = formatReleaseTitle(clean, changelogEntry?.title || "", changelogMarkdown);

  const sections = [];

  if (changelogEntry?.body) {
    sections.push(changelogEntry.body);
  } else {
    sections.push(`Release **${resolvedTag}**${codename ? ` ("${codename}")` : ""} of ScribeNode.`);
  }

  if (includeDockerBlock && repo) {
    const dockerBlock = formatDockerPullBlock(repo, clean);
    if (dockerBlock) {
      sections.push("---\n\n" + dockerBlock);
    }
  }

  const cleanedPrNotes = cleanGeneratedPrNotes(prNotes);
  const commitsSection = formatCollapsibleCommitsSection({
    commits,
    repo,
    previousTag,
    currentTag: resolvedTag,
  });

  if (cleanedPrNotes || commitsSection) {
    const traceParts = [];
    if (cleanedPrNotes) {
      traceParts.push(cleanedPrNotes);
    }
    if (commitsSection) {
      traceParts.push(commitsSection);
    }
    sections.push("---\n\n" + traceParts.join("\n\n"));
  }

  return {
    title,
    body: sections.join("\n\n").trim() + "\n",
    codename,
    changelogEntry,
  };
}

/**
 * Compute standard `sha256sum` formatted lines for a list of files.
 * @param {string[]} filePaths
 * @returns {string}
 */
export function generateSha256Sums(filePaths) {
  const lines = [];
  for (const filePath of filePaths) {
    if (!fs.existsSync(filePath)) continue;
    const hash = crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
    lines.push(`${hash}  ${path.basename(filePath)}`);
  }
  return lines.length > 0 ? `${lines.join("\n")}\n` : "";
}

/**
 * CLI Entry Point
 *
 * Supported flags:
 *   --version <X.Y.Z>
 *   --repo <owner/repo>
 *   --changelog <path>          (default: CHANGELOG.md)
 *   --previous-tag <vX.Y.Z>
 *   --current-tag <vX.Y.Z>
 *   --commits-file <path>       (tab-separated git log lines: %H\t%h\t%s\t%an)
 *   --pr-notes-file <path>      (optional GitHub generate-notes body)
 *   --no-docker                 (omit GHCR pull snippet)
 *   --out-title <path>          (write release title to file)
 *   --out-body <path>           (write release body markdown to file)
 *   --sha256-files <f1,f2,...>  (comma-separated files to hash)
 *   --out-sha256 <path>         (write SHA256SUMS.txt)
 *   --list-versions             (print JSON array of changelog versions oldest -> newest)
 *   --include-patches           (with --list-versions, include patch releases like 1.5.1)
 */
/**
 * Parse CLI arguments without turning empty string values (e.g. `--previous-tag ""`) into `true`.
 * @param {string[]} argv
 * @returns {Record<string, string | boolean>}
 */
export function parseArgs(argv) {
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

function runCli() {
  const args = parseArgs(process.argv.slice(2));
  const getStringArg = (name, fallback = "") =>
    typeof args[name] === "string" ? args[name] : fallback;

  const changelogPath = getStringArg("changelog", "CHANGELOG.md");
  const changelogMarkdown = fs.existsSync(changelogPath)
    ? fs.readFileSync(changelogPath, "utf-8")
    : "";

  if (args["list-versions"]) {
    const includePatches = Boolean(args["include-patches"]);
    const entries = parseChangelogSections(changelogMarkdown)
      .filter((entry) => {
        if (includePatches) return true;
        return /^\d+\.\d+\.0$/.test(entry.version);
      })
      .reverse();
    process.stdout.write(JSON.stringify(entries.map((e) => e.version)) + "\n");
    return;
  }

  const shaFilesArg = getStringArg("sha256-files");
  const outShaArg = getStringArg("out-sha256");
  if (shaFilesArg && outShaArg) {
    const files = shaFilesArg
      .split(",")
      .map((f) => f.trim())
      .filter(Boolean);
    const sums = generateSha256Sums(files);
    fs.writeFileSync(outShaArg, sums, "utf-8");
    if (!getStringArg("version")) return;
  }

  const version = getStringArg("version");
  if (!version) {
    process.stderr.write("Error: --version <X.Y.Z> is required.\n");
    process.exit(1);
  }

  const commitsFile = getStringArg("commits-file");
  const prNotesFile = getStringArg("pr-notes-file");
  const commitsRaw =
    commitsFile && fs.existsSync(commitsFile) ? fs.readFileSync(commitsFile, "utf-8") : "";
  const prNotes =
    prNotesFile && fs.existsSync(prNotesFile) ? fs.readFileSync(prNotesFile, "utf-8") : "";

  const result = buildReleaseBody({
    version,
    changelogMarkdown,
    repo: getStringArg("repo"),
    previousTag: getStringArg("previous-tag"),
    currentTag: getStringArg("current-tag") || `v${normalizeVersion(version)}`,
    commits: parseGitLogLines(commitsRaw),
    prNotes,
    includeDockerBlock: !args["no-docker"],
  });

  const outTitle = getStringArg("out-title");
  const outBody = getStringArg("out-body");
  if (outTitle) {
    fs.writeFileSync(outTitle, result.title, "utf-8");
  }
  if (outBody) {
    fs.writeFileSync(outBody, result.body, "utf-8");
  } else {
    process.stdout.write(`${result.title}\n\n${result.body}`);
  }
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  runCli();
}
