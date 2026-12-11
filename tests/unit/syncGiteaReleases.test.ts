import { describe, it, expect, vi } from "vitest";
import {
  parseCliArgs,
  parseSemverTag,
  sortReleasesChronologically,
  validateRepoSlug,
  normalizeBaseUrl,
  syncReleasesToGitea,
  escapeMarkdownTableCell,
  formatSyncSummaryMarkdown,
} from "../../scripts/sync-gitea-releases.mjs";

describe("GitHub -> Gitea Release Sync Helper (scripts/sync-gitea-releases.mjs)", () => {
  describe("parseCliArgs & validators", () => {
    it("parses CLI string flags, empty strings, and boolean flags accurately", () => {
      expect(
        parseCliArgs([
          "--upstream-repo",
          "WillPresley/scribenode-podcast-transcription",
          "--only-tag",
          "",
          "--dry-run",
        ])
      ).toEqual({
        "upstream-repo": "WillPresley/scribenode-podcast-transcription",
        "only-tag": "",
        "dry-run": true,
      });
    });

    it("validates repository slugs and base URLs safely", () => {
      expect(validateRepoSlug("will/scribenode-podcast-transcription", "Gitea repo")).toBe(
        "will/scribenode-podcast-transcription"
      );
      expect(() => validateRepoSlug("invalid-slug", "Gitea repo")).toThrow(/Invalid Gitea repo/);
      expect(() => validateRepoSlug("../bad/path", "Gitea repo")).toThrow(/Invalid Gitea repo/);

      expect(normalizeBaseUrl("https://git.example.com///", "Gitea")).toBe(
        "https://git.example.com"
      );
      expect(() => normalizeBaseUrl("ftp://git.example.com", "Gitea")).toThrow(
        /Unsupported protocol/
      );
      expect(() => normalizeBaseUrl("not-a-url", "Gitea")).toThrow(/Invalid Gitea URL/);
    });
  });

  describe("parseSemverTag & sortReleasesChronologically", () => {
    it("sorts backfilled releases strictly oldest -> newest by SemVer", () => {
      expect(parseSemverTag("v1.8.1")).toEqual([1, 8, 1]);
      expect(parseSemverTag("non-semver")).toBeNull();

      const sorted = sortReleasesChronologically([
        { tag_name: "v1.8.1", published_at: "2026-12-11T21:30:00Z" },
        { tag_name: "v1.5.5", published_at: "2026-12-11T21:18:02Z" },
        { tag_name: "v1.1.0", published_at: "2026-12-11T21:18:01Z" },
        { tag_name: "v1.5.1", published_at: "2026-12-11T21:18:03Z" },
        { tag_name: "v1.0.0", published_at: "2026-12-11T21:19:00Z" },
      ]);

      expect(sorted.map((r) => r.tag_name)).toEqual([
        "v1.0.0",
        "v1.1.0",
        "v1.5.1",
        "v1.5.5",
        "v1.8.1",
      ]);
    });
  });

  describe("syncReleasesToGitea", () => {
    const mockJsonResponse = (data: unknown, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" },
      });

    it("supports safe dry-run mode without issuing write requests", async () => {
      const fetchMock = vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.startsWith("https://api.github.com/repos/")) {
          return mockJsonResponse([
            {
              tag_name: "v1.8.1",
              name: 'v1.8.1 "Cole" — Automated Releases',
              body: "Release notes",
              draft: false,
              prerelease: false,
              assets: [
                {
                  name: "SHA256SUMS.txt",
                  browser_download_url: "https://github.com/assets/SHA256SUMS.txt",
                },
              ],
            },
            {
              tag_name: "v1.9.0-draft",
              name: "Draft",
              body: "Ignored",
              draft: true,
              prerelease: false,
              assets: [],
            },
            {
              tag_name: "v1.7.0",
              name: 'v1.7.0 "Cech"',
              body: "Already synced",
              draft: false,
              prerelease: false,
              assets: [],
            },
          ]);
        }
        if (url.includes("/api/v1/repos/will/scribenode/releases")) {
          return mockJsonResponse([{ id: 7, tag_name: "v1.7.0", name: 'v1.7.0 "Cech"' }]);
        }
        throw new Error(`Unexpected URL: ${url}`);
      });

      const silentLogger = { log: vi.fn(), error: vi.fn() };
      const results = await syncReleasesToGitea({
        upstreamRepo: "WillPresley/scribenode-podcast-transcription",
        giteaUrl: "https://git.example.com",
        giteaRepo: "will/scribenode",
        giteaToken: "gt-token",
        dryRun: true,
        includeAssets: true,
        fetchImpl: fetchMock as unknown as typeof fetch,
        logger: silentLogger,
      });

      expect(results).toEqual([
        { tag: "v1.7.0", title: 'v1.7.0 "Cech"', status: "SKIPPED", assetsUploaded: 0 },
        {
          tag: "v1.8.1",
          title: 'v1.8.1 "Cole" — Automated Releases',
          status: "WOULD CREATE",
          assetsUploaded: 0,
        },
      ]);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("creates missing releases chronologically and uploads attached assets in live mode", async () => {
      const calls: Array<{ url: string; method: string; body?: unknown }> = [];

      const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method || "GET";
        calls.push({ url, method, body: init?.body });

        if (url.startsWith("https://api.github.com/repos/")) {
          return mockJsonResponse([
            {
              tag_name: "v1.8.1",
              name: 'v1.8.1 "Cole"',
              body: "### Added\n- Great feature",
              draft: false,
              prerelease: false,
              assets: [
                {
                  name: "docker-compose.yml",
                  content_type: "text/yaml",
                  browser_download_url: "https://github.com/dl/docker-compose.yml",
                },
                {
                  name: "SHA256SUMS.txt",
                  content_type: "text/plain",
                  browser_download_url: "https://github.com/dl/SHA256SUMS.txt",
                },
              ],
            },
            {
              tag_name: "v1.0.0",
              name: 'v1.0.0 "Zola"',
              body: "Initial",
              draft: false,
              prerelease: false,
              assets: [],
            },
          ]);
        }

        if (method === "GET" && url.includes("/api/v1/repos/will/scribenode/releases")) {
          return mockJsonResponse([]);
        }

        if (method === "POST" && url.endsWith("/api/v1/repos/will/scribenode/releases")) {
          const payload = JSON.parse(String(init?.body || "{}"));
          return mockJsonResponse(
            { id: payload.tag_name === "v1.0.0" ? 101 : 102, assets: [] },
            201
          );
        }

        if (url.startsWith("https://github.com/dl/")) {
          return new Response("sample-asset-bytes", { status: 200 });
        }

        if (method === "POST" && url.includes("/releases/102/assets?name=")) {
          return mockJsonResponse({ id: 999 }, 201);
        }

        throw new Error(`Unexpected call: ${method} ${url}`);
      });

      const silentLogger = { log: vi.fn(), error: vi.fn() };
      const results = await syncReleasesToGitea({
        upstreamRepo: "WillPresley/scribenode-podcast-transcription",
        giteaUrl: "https://git.example.com",
        giteaRepo: "will/scribenode",
        giteaToken: "gt-secret",
        dryRun: false,
        includeAssets: true,
        fetchImpl: fetchMock as unknown as typeof fetch,
        logger: silentLogger,
      });

      expect(results).toEqual([
        { tag: "v1.0.0", title: 'v1.0.0 "Zola"', status: "CREATED", assetsUploaded: 0 },
        { tag: "v1.8.1", title: 'v1.8.1 "Cole"', status: "CREATED", assetsUploaded: 2 },
      ]);

      // Verify v1.0.0 was created BEFORE v1.8.1
      const createCalls = calls.filter(
        (c) => c.method === "POST" && c.url.endsWith("/api/v1/repos/will/scribenode/releases")
      );
      expect(createCalls.map((c) => JSON.parse(String(c.body)).tag_name)).toEqual([
        "v1.0.0",
        "v1.8.1",
      ]);

      // Verify both assets were uploaded via FormData
      const uploadCalls = calls.filter((c) => c.url.includes("/releases/102/assets?name="));
      expect(uploadCalls).toHaveLength(2);
      expect(uploadCalls[0].body).toBeInstanceOf(FormData);
    });

    it("patches existing releases and skips already-attached assets when overwriteExisting is true", async () => {
      const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method || "GET";

        if (url.startsWith("https://api.github.com/repos/")) {
          return mockJsonResponse([
            {
              tag_name: "v1.8.1",
              name: 'v1.8.1 "Cole" — Updated',
              body: "Updated body",
              draft: false,
              prerelease: false,
              assets: [
                {
                  name: "docker-compose.yml",
                  browser_download_url: "https://github.com/dl/docker-compose.yml",
                },
                {
                  name: "SHA256SUMS.txt",
                  browser_download_url: "https://github.com/dl/SHA256SUMS.txt",
                },
              ],
            },
          ]);
        }

        if (method === "GET" && url.includes("/api/v1/repos/will/scribenode/releases")) {
          return mockJsonResponse([
            {
              id: 55,
              tag_name: "v1.8.1",
              name: "Old title",
              assets: [{ name: "docker-compose.yml" }],
            },
          ]);
        }

        if (method === "PATCH" && url.endsWith("/api/v1/repos/will/scribenode/releases/55")) {
          return mockJsonResponse({
            id: 55,
            assets: [{ name: "docker-compose.yml" }],
          });
        }

        if (url === "https://github.com/dl/SHA256SUMS.txt") {
          return new Response("sha256-content", { status: 200 });
        }

        if (method === "POST" && url.includes("/releases/55/assets?name=SHA256SUMS.txt")) {
          return mockJsonResponse({ id: 777 }, 201);
        }

        throw new Error(`Unexpected call: ${method} ${url}`);
      });

      const silentLogger = { log: vi.fn(), error: vi.fn() };
      const results = await syncReleasesToGitea({
        upstreamRepo: "WillPresley/scribenode-podcast-transcription",
        giteaUrl: "https://git.example.com",
        giteaRepo: "will/scribenode",
        giteaToken: "gt-secret",
        dryRun: false,
        includeAssets: true,
        overwriteExisting: true,
        fetchImpl: fetchMock as unknown as typeof fetch,
        logger: silentLogger,
      });

      expect(results).toEqual([
        {
          tag: "v1.8.1",
          title: 'v1.8.1 "Cole" — Updated',
          status: "UPDATED",
          assetsUploaded: 1,
        },
      ]);
    });
  });

  describe("formatSyncSummaryMarkdown", () => {
    it("renders a clean Markdown summary table", () => {
      const md = formatSyncSummaryMarkdown(
        [{ tag: "v1.8.1", title: 'v1.8.1 "Cole"', status: "CREATED", assetsUploaded: 3 }],
        {
          dryRun: false,
          upstreamRepo: "WillPresley/scribenode-podcast-transcription",
          giteaRepo: "will/scribenode-podcast-transcription",
        }
      );

      expect(md).toContain("## Gitea Release Mirror Sync (LIVE RUN)");
      expect(md).toContain('| `v1.8.1` | v1.8.1 "Cole" | 3 | CREATED |');
    });

    it("escapes backslashes, pipes, backticks, and newlines in a single pass", () => {
      expect(escapeMarkdownTableCell("foo\\|bar\nbaz|qux")).toBe("foo\\\\\\|bar baz\\|qux");

      const md = formatSyncSummaryMarkdown(
        [
          {
            tag: "v1.8.1`bad",
            title: "Title with \\| pipe\n| injected |",
            status: "CREATED\\|OK",
            assetsUploaded: 1,
          },
        ],
        {
          dryRun: true,
          upstreamRepo: "owner/repo",
          giteaRepo: "owner/repo",
        }
      );

      expect(md).toContain(
        "| `v1.8.1bad` | Title with \\\\\\| pipe \\| injected \\| | 1 | CREATED\\\\\\|OK |"
      );
    });
  });
});
