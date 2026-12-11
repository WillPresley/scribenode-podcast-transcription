#!/usr/bin/env node
/**
 * ScribeNode — GitHub -> Self-Hosted Gitea Release Mirror Helper
 *
 * Zero-dependency ESM script designed to run inside Gitea Actions (`act_runner`)
 * or manually from a homelab host. Fetches published releases (oldest -> newest)
 * from the upstream GitHub repository and mirrors missing releases + attached
 * assets into the target Gitea repository via Gitea's REST API v1.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_SLUG_REGEX = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const USER_AGENT = "ScribeNode-Gitea-Release-Sync";

/**
 * Parse CLI arguments without converting empty string values into booleans.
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
 * Parse a SemVer tag (e.g. `v1.8.1` or `1.5.5`) into numeric tuple for stable sorting.
 * Returns null for non-SemVer tags.
 * @param {string} tag
 * @returns {[number, number, number] | null}
 */
export function parseSemverTag(tag) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(tag || "").trim());
  if (!match) return null;
  return [
    Number.parseInt(match[1], 10),
    Number.parseInt(match[2], 10),
    Number.parseInt(match[3], 10),
  ];
}

/**
 * Sort releases chronologically oldest -> newest so Gitea's release timeline matches GitHub.
 * Prefers SemVer order when both tags are SemVer (accurate even for backfilled releases created
 * seconds apart), falling back to `published_at` / `created_at` timestamps.
 * @param {Array<{ tag_name?: string, published_at?: string, created_at?: string }>} releases
 */
export function sortReleasesChronologically(releases) {
  return [...releases].sort((a, b) => {
    const semA = parseSemverTag(a.tag_name);
    const semB = parseSemverTag(b.tag_name);
    if (semA && semB) {
      for (let i = 0; i < 3; i += 1) {
        if (semA[i] !== semB[i]) return semA[i] - semB[i];
      }
    }
    const timeA = Date.parse(a.published_at || a.created_at || "") || 0;
    const timeB = Date.parse(b.published_at || b.created_at || "") || 0;
    if (timeA !== timeB) return timeA - timeB;
    return String(a.tag_name || "").localeCompare(String(b.tag_name || ""));
  });
}

/**
 * Validate a `owner/repo` repository slug.
 * @param {string} slug
 * @param {string} label
 * @returns {string}
 */
export function validateRepoSlug(slug, label) {
  const clean = String(slug || "").trim();
  if (!REPO_SLUG_REGEX.test(clean)) {
    throw new Error(`Invalid ${label} "${clean}". Expected format: owner/repo.`);
  }
  return clean;
}

/**
 * Normalize a base URL by removing trailing slashes and validating http(s) protocol.
 * @param {string} rawUrl
 * @param {string} label
 * @returns {string}
 */
export function normalizeBaseUrl(rawUrl, label) {
  const clean = String(rawUrl || "")
    .trim()
    .replace(/\/+$/, "");
  let parsed;
  try {
    parsed = new URL(clean);
  } catch {
    throw new Error(`Invalid ${label} URL "${clean}".`);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol for ${label}: ${parsed.protocol}`);
  }
  return clean;
}

/**
 * Build request headers for the GitHub REST API.
 * @param {string} [githubToken]
 */
function buildGithubHeaders(githubToken = "") {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": USER_AGENT,
  };
  if (githubToken) {
    headers.Authorization = `Bearer ${githubToken}`;
  }
  return headers;
}

/**
 * Build request headers for the Gitea REST API v1.
 * @param {string} giteaToken
 * @param {boolean} [jsonContent]
 */
function buildGiteaHeaders(giteaToken, jsonContent = false) {
  const headers = {
    Accept: "application/json",
    "User-Agent": USER_AGENT,
  };
  if (giteaToken) {
    headers.Authorization = `token ${giteaToken}`;
  }
  if (jsonContent) {
    headers["Content-Type"] = "application/json";
  }
  return headers;
}

/**
 * Fetch all published (non-draft) releases from the upstream GitHub repository.
 * @param {{
 *   upstreamRepo: string,
 *   githubApiUrl?: string,
 *   githubToken?: string,
 *   fetchImpl?: typeof fetch,
 * }} options
 */
export async function fetchGithubReleases({
  upstreamRepo,
  githubApiUrl = "https://api.github.com",
  githubToken = "",
  fetchImpl = fetch,
}) {
  const repo = validateRepoSlug(upstreamRepo, "upstream GitHub repo");
  const apiBase = normalizeBaseUrl(githubApiUrl, "GitHub API");
  const releases = [];

  for (let page = 1; page <= 20; page += 1) {
    const url = `${apiBase}/repos/${repo}/releases?per_page=100&page=${page}`;
    const res = await fetchImpl(url, { headers: buildGithubHeaders(githubToken) });
    if (!res.ok) {
      const bodyText = await res.text().catch(() => "");
      throw new Error(`GitHub API error (${res.status}) fetching ${url}: ${bodyText}`);
    }
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    releases.push(...batch.filter((rel) => rel && !rel.draft && rel.tag_name));
    if (batch.length < 100) break;
  }

  return sortReleasesChronologically(releases);
}

/**
 * Fetch all existing releases from the target Gitea repository, indexed by `tag_name`.
 * @param {{
 *   giteaUrl: string,
 *   giteaRepo: string,
 *   giteaToken: string,
 *   fetchImpl?: typeof fetch,
 * }} options
 */
export async function fetchGiteaReleases({ giteaUrl, giteaRepo, giteaToken, fetchImpl = fetch }) {
  const base = normalizeBaseUrl(giteaUrl, "Gitea server");
  const repo = validateRepoSlug(giteaRepo, "Gitea repo");
  const byTag = new Map();

  for (let page = 1; page <= 20; page += 1) {
    const url = `${base}/api/v1/repos/${repo}/releases?limit=50&page=${page}`;
    const res = await fetchImpl(url, { headers: buildGiteaHeaders(giteaToken) });
    if (!res.ok) {
      const bodyText = await res.text().catch(() => "");
      throw new Error(`Gitea API error (${res.status}) fetching ${url}: ${bodyText}`);
    }
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    for (const rel of batch) {
      if (rel?.tag_name) {
        byTag.set(rel.tag_name, rel);
      }
    }
    if (batch.length < 50) break;
  }

  return byTag;
}

/**
 * Mirror releases and attached assets from GitHub into Gitea.
 * @param {{
 *   upstreamRepo: string,
 *   giteaUrl: string,
 *   giteaRepo: string,
 *   giteaToken: string,
 *   githubToken?: string,
 *   githubApiUrl?: string,
 *   dryRun?: boolean,
 *   includeAssets?: boolean,
 *   overwriteExisting?: boolean,
 *   onlyTag?: string,
 *   fetchImpl?: typeof fetch,
 *   logger?: Pick<Console, "log" | "error">,
 * }} options
 */
export async function syncReleasesToGitea({
  upstreamRepo,
  giteaUrl,
  giteaRepo,
  giteaToken,
  githubToken = "",
  githubApiUrl = "https://api.github.com",
  dryRun = true,
  includeAssets = true,
  overwriteExisting = false,
  onlyTag = "",
  fetchImpl = fetch,
  logger = console,
}) {
  const base = normalizeBaseUrl(giteaUrl, "Gitea server");
  const repo = validateRepoSlug(giteaRepo, "Gitea repo");
  const upstream = validateRepoSlug(upstreamRepo, "upstream GitHub repo");

  if (!dryRun && !giteaToken) {
    throw new Error(
      "Missing Gitea API token. Provide GITEA_RELEASE_TOKEN (or GITEA_TOKEN) for live release sync."
    );
  }

  let githubReleases = await fetchGithubReleases({
    upstreamRepo: upstream,
    githubApiUrl,
    githubToken,
    fetchImpl,
  });

  const targetTagFilter = String(onlyTag || "").trim();
  if (targetTagFilter) {
    githubReleases = githubReleases.filter((rel) => rel.tag_name === targetTagFilter);
  }

  const existingByTag = await fetchGiteaReleases({
    giteaUrl: base,
    giteaRepo: repo,
    giteaToken,
    fetchImpl,
  });

  const results = [];

  for (const ghRel of githubReleases) {
    const tag = ghRel.tag_name;
    const title = ghRel.name || tag;
    const body = ghRel.body || "";
    const prerelease = Boolean(ghRel.prerelease);
    const ghAssets = Array.isArray(ghRel.assets) ? ghRel.assets : [];
    const existing = existingByTag.get(tag);

    if (existing && !overwriteExisting) {
      logger.log(`[SKIP] ${tag}: Release already exists in Gitea (id=${existing.id}).`);
      results.push({ tag, title, status: "SKIPPED", assetsUploaded: 0 });
      continue;
    }

    if (dryRun) {
      const action = existing ? "WOULD UPDATE" : "WOULD CREATE";
      const assetNote = includeAssets ? `${ghAssets.length} asset(s)` : "assets skipped";
      logger.log(`[DRY RUN] ${action} ${tag} -> "${title}" (${assetNote})`);
      results.push({ tag, title, status: action, assetsUploaded: 0 });
      continue;
    }

    let giteaRelease = existing;
    if (!existing) {
      const createUrl = `${base}/api/v1/repos/${repo}/releases`;
      const createRes = await fetchImpl(createUrl, {
        method: "POST",
        headers: buildGiteaHeaders(giteaToken, true),
        body: JSON.stringify({
          tag_name: tag,
          name: title,
          body,
          draft: false,
          prerelease,
        }),
      });
      if (!createRes.ok) {
        const errText = await createRes.text().catch(() => "");
        throw new Error(
          `Failed to create Gitea release ${tag} (HTTP ${createRes.status}): ${errText}`
        );
      }
      giteaRelease = await createRes.json();
    } else {
      const patchUrl = `${base}/api/v1/repos/${repo}/releases/${existing.id}`;
      const patchRes = await fetchImpl(patchUrl, {
        method: "PATCH",
        headers: buildGiteaHeaders(giteaToken, true),
        body: JSON.stringify({
          name: title,
          body,
          draft: false,
          prerelease,
        }),
      });
      if (!patchRes.ok) {
        const errText = await patchRes.text().catch(() => "");
        throw new Error(
          `Failed to update Gitea release ${tag} (HTTP ${patchRes.status}): ${errText}`
        );
      }
      giteaRelease = await patchRes.json();
    }

    let assetsUploaded = 0;
    if (includeAssets && ghAssets.length > 0 && giteaRelease?.id) {
      const existingAssetNames = new Set(
        (Array.isArray(giteaRelease.assets) ? giteaRelease.assets : [])
          .map((a) => a?.name)
          .filter(Boolean)
      );

      for (const asset of ghAssets) {
        if (!asset?.name || !asset?.browser_download_url) continue;
        if (existingAssetNames.has(asset.name)) continue;

        const dlRes = await fetchImpl(asset.browser_download_url, {
          headers: { "User-Agent": USER_AGENT },
        });
        if (!dlRes.ok) {
          throw new Error(
            `Failed to download GitHub asset ${asset.name} for ${tag} (HTTP ${dlRes.status}).`
          );
        }
        const arrayBuf = await dlRes.arrayBuffer();
        const form = new FormData();
        form.append(
          "attachment",
          new Blob([arrayBuf], { type: asset.content_type || "application/octet-stream" }),
          asset.name
        );

        const uploadUrl = `${base}/api/v1/repos/${repo}/releases/${giteaRelease.id}/assets?name=${encodeURIComponent(asset.name)}`;
        const uploadRes = await fetchImpl(uploadUrl, {
          method: "POST",
          headers: buildGiteaHeaders(giteaToken, false),
          body: form,
        });
        if (!uploadRes.ok) {
          const errText = await uploadRes.text().catch(() => "");
          throw new Error(
            `Failed to upload asset ${asset.name} to Gitea release ${tag} (HTTP ${uploadRes.status}): ${errText}`
          );
        }
        assetsUploaded += 1;
      }
    }

    const status = existing ? "UPDATED" : "CREATED";
    logger.log(`[${status}] ${tag} -> "${title}" (${assetsUploaded} asset(s) uploaded)`);
    results.push({ tag, title, status, assetsUploaded });
  }

  return results;
}

/**
 * Escape a value for safe inclusion inside a single Markdown table cell.
 * Escapes backslashes and pipes in a single pass and collapses newlines so
 * untrusted release metadata cannot break out of table columns or rows.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeMarkdownTableCell(value) {
  return String(value ?? "")
    .replace(/[\r\n]+/g, " ")
    .replace(/[\\|]/g, (ch) => (ch === "\\" ? "\\\\" : "\\|"));
}

/**
 * Format a clean Markdown table for `$GITHUB_STEP_SUMMARY`.
 * @param {Array<{ tag: string, title: string, status: string, assetsUploaded: number }>} results
 * @param {{ dryRun: boolean, upstreamRepo: string, giteaRepo: string }} meta
 * @returns {string}
 */
export function formatSyncSummaryMarkdown(results, { dryRun, upstreamRepo, giteaRepo }) {
  const safeUpstream = String(upstreamRepo || "").replace(/[`\r\n]/g, "");
  const safeGitea = String(giteaRepo || "").replace(/[`\r\n]/g, "");
  const rows = [
    `## Gitea Release Mirror Sync (${dryRun ? "DRY RUN" : "LIVE RUN"})`,
    "",
    `- **Upstream (GitHub)**: \`${safeUpstream}\``,
    `- **Target (Gitea)**: \`${safeGitea}\``,
    "",
    "| Tag | Release Title | Assets Uploaded | Status |",
    "| :--- | :--- | :---: | :--- |",
  ];

  if (results.length === 0) {
    rows.push("| — | _No matching upstream releases found_ | 0 | NO-OP |");
  } else {
    for (const row of results) {
      const safeTag = escapeMarkdownTableCell(String(row.tag || "").replace(/`/g, ""));
      const safeTitle = escapeMarkdownTableCell(row.title);
      const safeStatus = escapeMarkdownTableCell(row.status);
      rows.push(`| \`${safeTag}\` | ${safeTitle} | ${row.assetsUploaded} | ${safeStatus} |`);
    }
  }

  return `${rows.join("\n")}\n`;
}

async function runCli() {
  const args = parseCliArgs(process.argv.slice(2));
  const getString = (flag, envKey, fallback = "") => {
    if (typeof args[flag] === "string") return args[flag];
    if (envKey && process.env[envKey]) return process.env[envKey];
    return fallback;
  };
  const getBool = (flag, envKey, fallback) => {
    if (args[flag] !== undefined) {
      return args[flag] === true || String(args[flag]).toLowerCase() === "true";
    }
    if (envKey && process.env[envKey] !== undefined && process.env[envKey] !== "") {
      return String(process.env[envKey]).trim().toLowerCase() === "true";
    }
    return fallback;
  };

  const upstreamRepo = getString(
    "upstream-repo",
    "UPSTREAM_REPO",
    "WillPresley/scribenode-podcast-transcription"
  );
  const giteaUrl = getString("gitea-url", "GITEA_SERVER_URL");
  const giteaRepo = getString("gitea-repo", "GITEA_REPOSITORY");
  const giteaToken = getString("gitea-token", "GITEA_TOKEN");
  const githubToken = getString("github-token", "GITHUB_READ_TOKEN");
  const onlyTag = getString("only-tag", "ONLY_TAG");
  const dryRun = getBool("dry-run", "DRY_RUN", true);
  const includeAssets = getBool("include-assets", "INCLUDE_ASSETS", true);
  const overwriteExisting = getBool("overwrite-existing", "OVERWRITE_EXISTING", false);
  const summaryPath = process.env.GITHUB_STEP_SUMMARY || "";

  try {
    const results = await syncReleasesToGitea({
      upstreamRepo,
      giteaUrl,
      giteaRepo,
      giteaToken,
      githubToken,
      dryRun,
      includeAssets,
      overwriteExisting,
      onlyTag,
    });

    if (summaryPath) {
      fs.appendFileSync(
        summaryPath,
        formatSyncSummaryMarkdown(results, { dryRun, upstreamRepo, giteaRepo }),
        "utf-8"
      );
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[ERROR] ${msg}`);
    if (/401|403|forbidden|unauthorized/i.test(msg)) {
      console.error(
        "Hint: If Gitea restricts the built-in Actions token on pull-mirror repos, create a Gitea Personal Access Token " +
          "(Settings -> Applications -> Generate Token with write:repository) and add it as an Actions secret named GITEA_RELEASE_TOKEN."
      );
    }
    process.exit(1);
  }
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  runCli();
}
