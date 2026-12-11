import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

describe("Build, Packaging & Release Configuration Verification", () => {
  const rootDir = process.cwd();

  it("validates package.json scripts and configuration", () => {
    const pkgPath = path.join(rootDir, "package.json");
    expect(fs.existsSync(pkgPath)).toBe(true);

    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    expect(pkg.name).toBe("scribenode");
    expect(pkg.engines?.node).toBe(">=24.0.0");
    expect(pkg.scripts.build).toBeDefined();
    expect(pkg.scripts.start).toBe("node dist/server.cjs");
    expect(pkg.scripts.lint).toBe("tsc --noEmit");
    expect(pkg.scripts.format).toBe("oxfmt");
    expect(pkg.scripts["format:check"]).toBe("oxfmt --check");
    expect(pkg.scripts.test).toBe("vitest run");
    expect(pkg.scripts["test:coverage"]).toBe("vitest run --coverage");
    expect(pkg.dependencies.express).toBeDefined();
    expect(pkg.dependencies["@google/genai"]).toBeDefined();
    expect(pkg.devDependencies["vite-plugin-pwa"]).toBeDefined();
    expect(pkg.devDependencies.oxfmt).toBeDefined();
    expect(pkg.overrides?.qs).toBe("^6.17.2");
    expect(pkg.overrides?.nanoid).toBeDefined();
    expect(pkg.overrides?.["body-parser"]).toBe("^2.4.0");
    expect(pkg.overrides?.["fast-uri"]).toBe("^4.2.4");
    expect(pkg.overrides?.["ip-address"]).toBe("^10.7.7");
    expect(pkg.overrides?.["serialize-javascript"]).toBe("^7.1.5");
    expect(pkg.overrides?.glob).toBe("^14.0.7");
    expect(pkg.overrides?.minimatch).toBe("^11.0.12");
    expect(pkg.overrides?.terser).toBe("^5.51.4");
    expect(pkg.overrides?.ws).toBe("^8.23.2");
    expect(pkg.overrides?.deepmerge).toBe("4.1.2");
  });

  it("validates Dockerfile configuration and port exposure", () => {
    const dockerfilePath = path.join(rootDir, "Dockerfile");
    expect(fs.existsSync(dockerfilePath)).toBe(true);

    const dockerfile = fs.readFileSync(dockerfilePath, "utf-8");
    expect(dockerfile).toContain("FROM node:26-alpine");
    expect(dockerfile).toContain("EXPOSE 3000");
    expect(dockerfile).toContain("npm run build");
    expect(dockerfile).toContain('CMD ["node", "dist/server.cjs"]');
  });

  it("validates docker-compose.yml environment passthrough syntax and volume mounts", () => {
    const composePath = path.join(rootDir, "docker-compose.yml");
    expect(fs.existsSync(composePath)).toBe(true);

    const compose = fs.readFileSync(composePath, "utf-8");
    expect(compose).toContain("PORT=${PORT:-3000}");
    expect(compose).toContain("GEMINI_ANALYSIS_CACHE_WRITES=${GEMINI_ANALYSIS_CACHE_WRITES:-true}");
    expect(compose).toContain(
      "AUTO_GENERATE_ASSETS=${AUTO_GENERATE_ASSETS:-summary,key_takeaways}"
    );
    expect(compose).toContain("uploads:/app/uploads");
  });

  it("validates GitHub Actions workflow includes lint, test, build, SemVer GHCR tags, and native GitHub Releases", () => {
    const workflowPath = path.join(rootDir, ".github/workflows/deploy.yml");
    expect(fs.existsSync(workflowPath)).toBe(true);

    const workflow = fs.readFileSync(workflowPath, "utf-8");
    expect(workflow).toContain("git config --global init.defaultBranch main");
    expect(workflow).toContain("git config --global advice.detachedHead false");
    expect(workflow).toContain("git init -b main");
    expect(workflow).toContain('git fetch --depth 1 origin "${{ github.sha }}"');
    expect(workflow).toContain("git checkout --quiet FETCH_HEAD");
    expect(workflow).toContain("nvm install 26 --default");
    expect(workflow).toContain("npm ci");
    expect(workflow).toContain("npm run format:check");
    expect(workflow).toContain("npm run lint");
    expect(workflow).toContain("npm test");
    expect(workflow).toContain("npm run build");
    expect(workflow).toContain("workflow_dispatch:");
    expect(workflow).toContain("publish_container:");
    expect(workflow).toContain("publish_release:");
    expect(workflow).toContain("draft_release:");
    expect(workflow).toContain("Authenticate to GitHub Container Registry");
    expect(workflow).toContain("docker buildx create --use");
    expect(workflow).toContain('--tag "${IMAGE}:v${APP_VERSION}"');
    expect(workflow).toContain("publish-release:");
    expect(workflow).toContain("contents: write");
    expect(workflow).toContain("node scripts/release-notes.mjs");
    expect(workflow).toContain("gh release create");
    expect(workflow).toContain("SHA256SUMS.txt");
    expect(workflow).toContain("update-screenshots:");
    expect(workflow).toContain("needs.publish-release.outputs.released == 'true'");
    expect(workflow).toContain("uses: ./.github/workflows/update-screenshots.yml");
  });

  it("validates historical GitHub Release backfill workflow defaults to safe dry_run mode", () => {
    const backfillPath = path.join(rootDir, ".github/workflows/backfill-releases.yml");
    expect(fs.existsSync(backfillPath)).toBe(true);
    expect(fs.existsSync(path.join(rootDir, "scripts/release-notes.mjs"))).toBe(true);

    const backfill = fs.readFileSync(backfillPath, "utf-8");
    expect(backfill).toContain("workflow_dispatch:");
    expect(backfill).toContain("dry_run:");
    expect(backfill).toContain("default: true");
    expect(backfill).toContain("include_patches:");
    expect(backfill).toContain("version_commit_overrides:");
    expect(backfill).toContain("BACKFILL_RELEASE_TOKEN || secrets.GITHUB_TOKEN");
    expect(backfill).toContain("refs/tags/");
    expect(backfill).toContain("--verify-tag");
    expect(backfill).toContain("node --input-type=module");
    expect(backfill).toContain("./scripts/release-notes.mjs");
    expect(backfill).toContain("SHA256SUMS.txt");
  });

  it("validates automated README screenshot workflow installs Playwright ephemerally, supports workflow_call chaining, and links full-size PNGs in README", () => {
    const workflowPath = path.join(rootDir, ".github/workflows/update-screenshots.yml");
    expect(fs.existsSync(workflowPath)).toBe(true);
    expect(fs.existsSync(path.join(rootDir, "scripts/capture-screenshots.mjs"))).toBe(true);

    const workflow = fs.readFileSync(workflowPath, "utf-8");
    expect(workflow).toContain("workflow_dispatch:");
    expect(workflow).toContain("workflow_call:");
    expect(workflow).toContain("types: [ published ]");
    expect(workflow).toContain("group: update-screenshots");
    expect(workflow).toContain("contents: write");
    expect(workflow).toContain('playwright" install chromium --with-deps');
    expect(workflow).toContain("node scripts/capture-screenshots.mjs");
    expect(workflow).toContain("docs/images/screenshots");
    expect(workflow).toContain("[skip ci]");

    // Verify README links every screenshot directly to its matching full-size raw PNG
    const readme = fs.readFileSync(path.join(rootDir, "README.md"), "utf-8");
    const expectedFiles = [
      "desktop-queue-light.png",
      "desktop-queue-dark.png",
      "desktop-transcript-light.png",
      "desktop-transcript-dark.png",
      "tablet-queue-light.png",
      "tablet-queue-dark.png",
      "tablet-transcript-light.png",
      "tablet-transcript-dark.png",
      "mobile-queue-light.png",
      "mobile-queue-dark.png",
      "mobile-transcript-light.png",
      "mobile-transcript-dark.png",
    ];
    for (const file of expectedFiles) {
      expect(readme).toContain(
        `href="docs/images/screenshots/${file}?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/screenshots/${file}"`
      );
    }

    // Verify every top-of-README jump link points to an existing section heading slug
    const headingSlugs = new Set(
      readme
        .split(/\r?\n/)
        .filter((line) => line.startsWith("## "))
        .map((line) =>
          line
            .slice(3)
            .trim()
            .toLowerCase()
            .replace(/[^\p{L}\p{M}\p{Nd}\p{Nl}\p{Pc}\- ]/gu, "")
            .replace(/ /g, "-")
        )
    );
    const jumpLinks = Array.from(readme.matchAll(/<a href="#([a-z0-9-]+)">/g), (m) => m[1]);
    expect(jumpLinks.length).toBeGreaterThanOrEqual(10);
    for (const slug of jumpLinks) {
      expect(headingSlugs.has(slug)).toBe(true);
    }

    // Keep playwright out of package.json so homelab/Gitea runners and Docker builds stay lean
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf-8"));
    expect(pkg.dependencies?.playwright).toBeUndefined();
    expect(pkg.devDependencies?.playwright).toBeUndefined();
  });

  it("validates Gitea Actions workflow includes format, lint, test, build, and non-publishing release/container checks without GitHub-specific dependencies", () => {
    const giteaWorkflowPath = path.join(rootDir, ".gitea/workflows/ci.yml");
    expect(fs.existsSync(giteaWorkflowPath)).toBe(true);

    const workflow = fs.readFileSync(giteaWorkflowPath, "utf-8");
    expect(workflow).toContain("actions/checkout@v4");
    expect(workflow).toContain("actions/setup-node@v4");
    expect(workflow).toContain("actions/cache@v4");
    expect(workflow).toContain("npm ci --no-fund");
    expect(workflow).toContain("npm run format:check");
    expect(workflow).toContain("npm run lint");
    expect(workflow).toContain("npm test");
    expect(workflow).toContain("npm run build");
    expect(workflow).toContain("workflow_dispatch:");
    expect(workflow).toContain("verify-release-readiness:");
    expect(workflow).toContain("node scripts/release-notes.mjs");
    expect(workflow).toContain("--no-docker");
    expect(workflow).toContain("sha256sum -c SHA256SUMS.txt");
    expect(workflow).toContain("verify-container-build:");
    expect(workflow).toContain("verify_container");
    // Ensure no GitHub-exclusive or publishing steps are included
    expect(workflow).not.toContain("ghcr.io");
    expect(workflow).not.toContain("publish-container");
    expect(workflow).not.toContain("publish-release");
    expect(workflow).not.toContain("gh release create");
    expect(workflow).not.toContain("--push");
    expect(workflow).not.toContain("Dependabot");
  });

  it("validates Gitea release mirror workflow triggers on v* tags and manual dispatch with safe dry_run default", () => {
    const syncWorkflowPath = path.join(rootDir, ".gitea/workflows/sync-releases.yml");
    expect(fs.existsSync(syncWorkflowPath)).toBe(true);
    expect(fs.existsSync(path.join(rootDir, "scripts/sync-gitea-releases.mjs"))).toBe(true);

    const workflow = fs.readFileSync(syncWorkflowPath, "utf-8");
    expect(workflow).toContain("tags:");
    expect(workflow).toContain("'v*'");
    expect(workflow).toContain("workflow_dispatch:");
    expect(workflow).toContain("dry_run:");
    expect(workflow).toContain("default: true");
    expect(workflow).toContain("include_assets:");
    expect(workflow).toContain("overwrite_existing:");
    expect(workflow).toContain("GITEA_RELEASE_TOKEN || secrets.GITHUB_TOKEN");
    expect(workflow).toContain("node scripts/sync-gitea-releases.mjs");
    expect(workflow).not.toContain("ghcr.io");
    expect(workflow).not.toContain("gh release create");
  });

  it("validates server.ts loads dotenv/config and configures Vite middleware with allowedHosts and 0.0.0.0 binding", () => {
    const serverPath = path.join(rootDir, "server.ts");
    expect(fs.existsSync(serverPath)).toBe(true);

    const serverContent = fs.readFileSync(serverPath, "utf-8");
    expect(serverContent).toMatch(/import\s+['"]dotenv\/config['"];?/);
    expect(serverContent).toMatch(
      /import\s+\{\s*rateLimit\s*\}\s+from\s+['"]express-rate-limit['"]/
    );
    expect(serverContent).toMatch(/host:\s*['"]0\.0\.0\.0['"]/);
    expect(serverContent).toContain("allowedHosts: true");
    expect(serverContent).toContain("vite.transformIndexHtml");

    const appContent = fs.readFileSync(path.join(rootDir, "server/app.ts"), "utf-8");
    expect(appContent).toMatch(/import\s+\{\s*rateLimit\s*\}\s+from\s+['"]express-rate-limit['"]/);
  });

  it("validates metadata.json application settings and capabilities", () => {
    const metaPath = path.join(rootDir, "metadata.json");
    expect(fs.existsSync(metaPath)).toBe(true);

    const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
    expect(meta.name).toBeDefined();
    expect(meta.name.length).toBeGreaterThan(0);
    expect(meta.majorCapabilities).toContain("MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API");
  });

  it("validates .env.example contains core environment variables", () => {
    const envExamplePath = path.join(rootDir, ".env.example");
    expect(fs.existsSync(envExamplePath)).toBe(true);

    const envExample = fs.readFileSync(envExamplePath, "utf-8");
    expect(envExample).toContain("GEMINI_API_KEY");
    expect(envExample).toContain("PORT");
    expect(envExample).toContain("GEMINI_ANALYSIS_CACHE_WRITES");
    expect(envExample).toContain("AUTO_GENERATE_ASSETS");
  });

  it("validates PWA icons, manifest configuration, and offline support assets", () => {
    const publicDir = path.join(rootDir, "public");
    expect(fs.existsSync(path.join(publicDir, "pwa-192x192.png"))).toBe(true);
    expect(fs.existsSync(path.join(publicDir, "pwa-512x512.png"))).toBe(true);
    expect(fs.existsSync(path.join(publicDir, "pwa-maskable-512x512.png"))).toBe(true);
    expect(fs.existsSync(path.join(publicDir, "apple-touch-icon.png"))).toBe(true);
    expect(fs.existsSync(path.join(publicDir, "pwa-icon.svg"))).toBe(true);

    const viteConfig = fs.readFileSync(path.join(rootDir, "vite.config.ts"), "utf-8");
    expect(viteConfig).toContain("VitePWA");
    expect(viteConfig).toMatch(/display:\s*['"]standalone['"]/);

    const indexHtml = fs.readFileSync(path.join(rootDir, "index.html"), "utf-8");
    expect(indexHtml).toContain('name="theme-color"');
    expect(indexHtml).toContain("apple-touch-icon");
  });

  it("validates .oxfmtrc.json Oxfmt configuration and Tailwind sorting setup", () => {
    const oxfmtPath = path.join(rootDir, ".oxfmtrc.json");
    expect(fs.existsSync(oxfmtPath)).toBe(true);

    const oxfmtConfig = JSON.parse(fs.readFileSync(oxfmtPath, "utf-8"));
    expect(oxfmtConfig.sortTailwindcss).toBeDefined();
    expect(oxfmtConfig.sortPackageJson).toBe(false);
    expect(oxfmtConfig.ignorePatterns).toContain("package-lock.json");
    expect(oxfmtConfig.ignorePatterns).toContain("dist/**");
  });

  it("validates .gitignore ignores temporary AI Studio artifacts and sensitive files", () => {
    const gitignorePath = path.join(rootDir, ".gitignore");
    expect(fs.existsSync(gitignorePath)).toBe(true);

    const gitignore = fs.readFileSync(gitignorePath, "utf-8");
    expect(gitignore).toContain(".aistudio/");
    expect(gitignore).toContain("public/assets/");
    expect(gitignore).toContain(".env*");
    expect(gitignore).toContain("node_modules/");
    expect(gitignore).toContain("dist/");
    expect(gitignore).toContain("bun.lock");
    expect(gitignore).toContain("uploads/*");
    expect(gitignore).toContain("!uploads/.gitkeep");
    const gitkeepPath = path.join(rootDir, "uploads/.gitkeep");
    expect(fs.existsSync(gitkeepPath)).toBe(true);
    expect(fs.readFileSync(gitkeepPath, "utf-8").trim().length).toBeGreaterThan(0);
  });

  it("validates CHANGELOG.md exists and documents current release back to 1.0.0", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf-8"));
    const changelogPath = path.join(rootDir, "CHANGELOG.md");
    expect(fs.existsSync(changelogPath)).toBe(true);

    const changelog = fs.readFileSync(changelogPath, "utf-8");
    expect(changelog).toContain(`[${pkg.version}]`);
    expect(changelog).toContain("[1.0.0]");
  });

  it("guards against incomplete Markdown/HTML string escaping across scripts, server, and src", () => {
    const scanDirs = ["scripts", "server", "src"];
    const files: string[] = [path.join(rootDir, "server.ts")];

    const collect = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          collect(fullPath);
        } else if (/\.(?:[cm]?js|tsx?)$/.test(entry.name)) {
          files.push(fullPath);
        }
      }
    };

    for (const rel of scanDirs) {
      const fullDir = path.join(rootDir, rel);
      if (fs.existsSync(fullDir)) collect(fullDir);
    }

    const violations: string[] = [];
    for (const filePath of files) {
      const content = fs.readFileSync(filePath, "utf-8");
      const relPath = path.relative(rootDir, filePath);
      if (/\.replace\(\/\\\|\/g,\s*["']\\\\\|["']\)/.test(content)) {
        violations.push(`${relPath}: escapes '|' without escaping '\\\\' in a single pass`);
      }
      if (
        /\.replace\(\/<\/g,\s*["']&lt;["']\)\.replace\(\/>\/g,\s*["']&gt;["']\)/.test(content) &&
        !/&amp;/.test(content)
      ) {
        violations.push(`${relPath}: escapes '<' and '>' without escaping '&'`);
      }
    }

    expect(violations).toEqual([]);
  });
});
