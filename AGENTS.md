# Project Rules & Custom Instructions for ScribeNode

## 1. Package Management & Lockfile Integrity (CRITICAL)
- **Always Keep `package-lock.json` in Sync**: Whenever `package.json` is modified (adding/updating dependencies, changing versions, or adding `overrides`/`resolutions`), immediately run `npm install --package-lock-only` (or `npm install`) and verify with `npm ci` before concluding the task.
- **Never Leave Lockfile Stale**: CI/CD pipelines use `npm ci`, which will fail if `package-lock.json` does not strictly match `package.json`.
- **Transitive Security Fixes**: Prefer `npm` `overrides` in `package.json` for nested/transitive package vulnerabilities, and immediately refresh `package-lock.json`.
- **Strict Git Working Tree & Artifact Hygiene**: Ensure `.gitignore` strictly ignores temporary AI Studio chat uploads and attachments (`public/assets/`, `*.tempmediaStorage`), internal planning workspaces (`.aistudio/`), runtime persistent uploads and databases (`uploads/*`, preserving `!uploads/.gitkeep` with non-empty comment text so cloud workspace snapshots do not prune 0-byte dotfiles), and foreign lockfiles (`bun.lock`, `bun.lockb`, `yarn.lock`, `pnpm-lock.yaml`). ScribeNode solely uses npm and `package-lock.json`. Never allow ephemeral chat attachments, runtime databases, or alternative lockfiles to pollute the git working tree.

## 2. Environment Variables & Type Safety
- **Boolean Environment Variables**: Environment variables parsed from `.env` or process environment are ALWAYS strings. 
  - Never check strict equality like `process.env.VAR === true`.
  - Always normalize booleans explicitly using string comparison: `const isEnabled = process.env.MY_VAR?.trim().toLowerCase() === "true"`.
  - Strip surrounding quotes if present (e.g., handling both `"true"` and `true`).
- **Default Fallbacks**: Always provide explicit default fallback values when reading optional environment variables.
- **Environment Documentation**: Any new environment variable MUST be documented in `.env.example` and the README configuration section.

## 3. Docker & Deployment Compatibility
- **Single Source of Truth in Docker Compose**: Ensure `docker-compose.yml` uses environment variable pass-through syntax (`- PORT=${PORT:-3000}`) rather than hardcoding static values, allowing `.env` overrides to work seamlessly.
- **Preserve Persistent Volume Directories**: Ensure server storage routines check for existing persisted jobs/uploads in volume mounts (`/app/uploads/jobs.json`) before seeding default/sample data.
- **Stateless Port Binding**: Server entry points must bind to `0.0.0.0` and respect `process.env.PORT` (default `3000`/`4200` per compose setup).

## 4. Dependabot, Hardware Architecture & Supply Chain Maintenance
- **Dependabot Cadence & Immediate Security Alerts**: Configure Dependabot security updates to trigger immediately for high/critical security advisories without delay. Keep routine non-security dependencies scheduled weekly on Mondays (`interval: "weekly"`, `day: "monday"`, `timezone: "America/New_York"`).
- **Logical Update Grouping**: Group routine minor and patch updates together (`minor-and-patch-dependencies`), and isolate major version bumps (`major-dependencies`) using `applies-to: "version-updates"` so security PRs remain unbundled and instant.
- **Ignores & Constraints**: Maintain strict major version ignores on core infrastructure tools (e.g., `typescript`) until explicitly requested for upgrade.
- **Cross-Architecture & Homelab CPU Compatibility Vetting (CRITICAL)**:
  - ScribeNode is designed for self-hosted homelab deployments and CI runners operating across bare-metal Debian/Alpine LXC containers, Proxmox nodes, and enterprise server hardware (such as dual Intel Xeon E5-2660 v2 / Ivy Bridge-EP systems).
  - **Pre-Update Architecture Vetting (MANDATORY ON ALL UPGRADES)**: Before or immediately after updating any dependency—especially bundlers, formatters, test runners, and native compiler/Rust tooling (`vite`, `rolldown`, `vitest`, `oxfmt`, `oxlint`, `esbuild`, `lightningcss`, `@tailwindcss/vite`, `@tailwindcss/oxide`)—actively inspect release notes, changelogs, and (when available) the installed Linux `x64` `.node`/CLI binaries via `objdump -d` for introduced unguarded CPU instruction requirements (`AVX2`, `BMI2` such as `rorx`/`bzhi`/`shlx`/`shrx`, `x86-64-v3`, or aggressive `mimalloc` target optimizations) that would cause hardware faults (`SIGILL` / Illegal instruction exitcode 132) on `x86-64-v2` processors or baseline Debian/Alpine environments.
  - **Controlled Compatibility Holds**: If an upstream package introduces an instruction set incompatibility or breaking native flag, hold the dependency at the known-stable compatible release in `package.json` / `package-lock.json` and configure a targeted temporary Dependabot ignore rule in `.github/dependabot.yml` (preferring specific broken version ignores like `versions: ["0.80.0"]` when possible so subsequent patched releases are surfaced automatically).
  - **Prompt Upstream Re-Adoption & Verification**: Do NOT permanently freeze dependencies or leave them indefinitely obsolete. As soon as upstream packages address, patch, or release fixes for architectural flags (e.g., configuring `no_opt_arch` in `mimalloc`, restoring `x86-64-v2` baselines, or providing WASM fallbacks), immediately verify the binary instructions, test and update the dependencies in Google AI Studio, verify full test suite execution, and remove the temporary Dependabot constraints.

## 5. CI/CD, GitHub Actions & Gitea Actions Compatibility
- **GitHub & Gitea Actions Parity (CRITICAL)**: Maintain `.gitea/workflows/ci.yml` in strict parity with the non-GitHub-dependent stages of `.github/workflows/deploy.yml` (specifically: checkout, node setup, clean dependency install via `npm ci`, code formatting verification via `npm run format:check`, linting/type-check via `npm run lint`, full test suite execution via `npm test`, and production build bundling via `npm run build`). Whenever formatting, build, test, or linting pipeline steps are modified or added in `.github/workflows/deploy.yml`, immediately replicate those changes into `.gitea/workflows/ci.yml`.
- **Gitea-Specific Isolation**: Exclude GitHub-exclusive services and publishing from Gitea workflows (e.g. Dependabot, CodeQL, GHCR token publishing). Gitea workflows focus strictly on self-contained validation (lint, test, build).
- **Branch Portability**: Triggers on Gitea workflows must accommodate both `main` and `master` branches (`branches: [ main, master ]`) alongside `workflow_dispatch` to support mirrored private repositories seamlessly.
- **Prefer Native Runner CLI & Standard Actions**: Standard runner actions (`actions/checkout`, `actions/setup-node`) should use supported versions (`@v4`) compatible with both GitHub-hosted runners and Gitea `act_runner` instances. In GitHub Actions workflows running on `ubuntu-latest`, do NOT introduce third-party marketplace actions for basic Docker setup (e.g., avoid `docker/setup-buildx-action` which carries deprecated Node.js runtime warnings). Always use native runner CLI commands (e.g., `run: docker buildx create --use`).

## 6. Test Suite & Coverage Maintenance (Vitest & Supertest)
- **Continuous Test Coverage**: Any new helper utility, API endpoint, formatting rule, or backend storage logic MUST be accompanied by corresponding unit or integration tests in `tests/unit/` or `tests/integration/`.
- **Prevent Regressions**: Ensure existing test suites (`tests/unit/transcript.test.ts`, `tests/unit/audio.test.ts`, `tests/unit/audioDuration.test.ts`, `tests/unit/rss.test.ts`, `tests/unit/config.test.ts`, `tests/unit/transcriptionEngine.test.ts`, `tests/unit/storage.test.ts`, `tests/unit/banner.test.ts`, `tests/unit/ssrf.test.ts`, `tests/integration/api.test.ts`, `tests/integration/packaging.test.ts`) are updated whenever functional contracts or schemas change.
- **Zero-Failure Mandate**: All test suites must execute cleanly (`npm test` / `npm run test:coverage`) with 100% passing tests before completing any task.

## 7. Verification & Quality Assurance Checklist Before Finishing (CRITICAL)
- **Zero Unformatted Code Gate (AI Studio & Antigravity)**: Because GitHub Actions and Gitea Actions both enforce `npm run format:check` (Oxfmt configured via `.oxfmtrc.json`), ALWAYS run `npm run format` and verify `npm run format:check` exits 0 after any source code edit—never leave unformatted code that would fail CI.
Before declaring any coding task complete, execute the following verification loop:
1. `npm run format` (format modified source files with Oxfmt, including Tailwind class sorting)
2. `npm run format:check` (confirm 100% clean formatting compliance matching CI)
3. `npm run lint` (TypeScript type check / syntax checks)
4. `npm test` (verify all unit and integration test assertions pass)
5. `npm install --package-lock-only` (if `package.json` was touched)
6. `npm ci --dry-run` / `npm ci` (verify clean install compatibility)
7. `compile_applet` / `npm run build` (verify production build bundling)
8. Verify dependency architecture and CPU instruction compatibility across baseline Debian/Alpine and homelab runner targets (`x86-64-v2` / no mandatory AVX2 or unguarded BMI2).

## 8. Release Management & Version Snapshotting
- **Comprehensive Change Review**: Whenever a new numbered or named release is requested (e.g., `v1.2.0`), perform a thorough check of all changes, improvements, refactors, and bug fixes introduced since the previous release.
- **Major Highlights & Release Notes**: Clearly articulate and summarize the most critical and major updates in the release summary.
- **UI Footer & Release Notes Sync**: Update the frontend UI Footer version badge, the mobile navigation drawer release notes button (`vX.X.X Release Notes`), and the 'About & Release Notes' modal (version tag, core model, and "What's New in vX.X.X" change bullets) to match the newly released version. Keep the release notes button isolated to mobile drawer navigation and the global UI footer, keeping the desktop fixed sidebar clean and un-duplicated.
- **Server Startup Banner & Dynamic Versioning**: Ensure the backend server startup banner dynamically reads the current release version from `package.json` (`getAppVersion()`) or is updated to reflect the new release version.
- **Package & Documentation Alignment**: Update `package.json`, `README.md` (version badges, architecture table, pipeline overview), and sync `package-lock.json`.
- **Automated GitHub Releases & Release Codename Registry**: `.github/workflows/deploy.yml` automatically publishes live GitHub Releases on `main` whenever `package.json` moves to an untagged SemVer version (via native `gh release create` + `scripts/release-notes.mjs`, attaching `docker-compose.yml`, `.env.example`, and `SHA256SUMS.txt` alongside SemVer GHCR tags `:vX.Y.Z`, `:X.Y`, `:X`, and combining curated `CHANGELOG.md` notes, PR links, and collapsible commit lists). Each `X.Y` release series advances sequentially through the Chelsea FC legend codename registry in `scripts/release-notes.mjs` (`1.0.x` = *Zola*, `1.1.x` = *di Matteo*, `1.2.x` = *Wise*, `1.3.x` = *Poyet*, `1.4.x` = *Terry*, `1.5.x` = *Lampard*, `1.6.x` = *Drogba*, `1.7.x` = *Cech*, `1.8.x` = *Cole*, followed by *Essien*, *Makelele*, *Hazard*, *Azpi*, *Kante* for future `1.9.x` / `1.10.x` / `2.0.x` series). Optional draft staging (`draft_release`) and historical chronological backfill (`.github/workflows/backfill-releases.yml`, defaulting to `dry_run: true`) are supported via manual `workflow_dispatch`.

## 9. AI Model Hierarchy, Routing & Cross-Project Synchronization (CRITICAL)
- **Strict Model Registry & Topology**:
  - **Primary Audio Transcription & Multimodal Reasoning Model**: `gemini-4-hydrogen` (high-fidelity audio comprehension with unified 1M context window, native speaker diarization, clean-verbatim parsing, and rich Markdown formatting; available on Free Tier).
  - **Primary Downstream & Extended Analysis Model**: `gemini-4-hydrogen` (executive summaries, structured chapters, key takeaways, and social assets; `gemini-4-argon` opt-in for paid frontier `deep_synthesis`).
  - **Full Multi-Tier Fallback Cascade**: `gemini-4-hydrogen` ➡️ `gemini-3.8-flash` ➡️ `gemini-3.6-flash` ➡️ `gemini-flash-latest` ➡️ `gemini-flash-lite-latest` ➡️ `gemini-3.1-flash-lite` ➡️ `gemini-3.7-flash` ➡️ `gemini-3.5-flash` ➡️ `gemini-3.5-flash-lite`.
- **Live GenAI Package Verification & Zero-Ghost-Model Policy**:
  - Every model included in default arrays or fallback cascades MUST be verified against the active `@google/genai` SDK and Google Generative Language API via `ai.models.list()`. Ghost or unversioned/deprecated IDs are strictly prohibited; always use verified active IDs.
  - **Gemini 2.5 Flash Deprecation (December 1, 2026)**: `gemini-2.5-flash` and `gemini-2.5-flash-lite` are deprecated and permanently replaced by `gemini-3.5-flash-lite`. ScribeNode's `normalizeModelId` automatically redirects any legacy or user references to `gemini-3.5-flash-lite`, and `sanitizeGenerationConfig` enforces Gemini 3.5 Flash-Lite's strict API constraints (stripping `candidateCount > 1`, eliminating deprecated sampling parameters `temperature`/`top_p`/`top_k`, and adopting `thinking_level`).
  - The backend provides clean interrogation routines via `queryAvailableGenAIModels(aiClient)` and `GET /api/models/available` so model availability, capabilities (`generateContent`), and cascade configuration can be inspected and verified at runtime without trial-and-error failures.
- **@google/genai Modern Architecture & Best Practices**:
  - **Mandatory `@google/genai` Upgrade Capability & Feature Audit (CRITICAL)**: Whenever `@google/genai` is upgraded (even for minor or patch bumps), actively inspect the release notes AND the installed TypeScript definitions (`node_modules/@google/genai/dist/genai.d.ts`)—not only for breaking changes or deprecations, but specifically for new/improved capabilities ScribeNode can leverage (e.g., `GenerateContentConfig` fields such as `abortSignal`, `automaticContinuation`, `cacheControl`, `thinkingConfig`; `AudioTranscriptionConfig` fields; `FinishReason`, `ThinkingLevel`, and `Model` enums; and new client APIs). Report any worthwhile adoption opportunities or improvements directly to the user alongside the upgrade summary.
  - **Shared Client Singleton & Telemetry**: Always initialize `new GoogleGenAI` with `apiVersion: getGoogleGenAIApiVersion(env)` (defaulting to `"v1beta"`) and `httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }` on the server. Never instantiate ad-hoc client instances missing telemetry headers or credentials. Client-side browser code must NEVER import `@google/genai` or handle `GEMINI_API_KEY`.
  - **@google/genai v3.0.0 Architecture & API Versioning**: In `@google/genai` v3.0.0, the default Developer API version transitioned to `v1`. ScribeNode explicitly configures `apiVersion: "v1beta"` by default (configurable via `GOOGLE_GENAI_API_VERSION`) to ensure dynamic model alias routing (`gemini-flash-latest`, `gemini-flash-lite-latest`) remains fully operational alongside GA foundation models without 404 errors.
  - **FinishReason.MALFORMED_RESPONSE & Error Categorization**: Handle `FinishReason.MALFORMED_RESPONSE` alongside empty/blank responses within `categorizeModelError` to trigger immediate automated failover cascade.
  - **Strict Deprecated API Ban**: Strictly prohibit deprecated legacy APIs (`GoogleGenerativeAI`, `generationConfig`, `GoogleGenAIError`, `GenerateContentResult`, `GenerateContentRequest`, `SchemaType`). Always use `GoogleGenAI`, `GenerateContentResponse`, `GenerateContentParameters`, and the `Type` enum. Access extracted text via the `.text` property (never call `.text()`).
  - **Token Management & Thinking Models**: In Gemini 4 & Gemini 3 series (`gemini-4-hydrogen`, `gemini-3.8-flash`), do NOT use hard `maxOutputTokens` limits to shape output length because reasoning/thinking tokens count toward `maxOutputTokens`, which risks truncating the actual response prematurely. Always enforce output length, paragraphing, and structural depth inside `systemInstruction`.
  - **Mode-Specific Configuration Hygiene**:
    - Dedicated speech models (`gemini-transcribe-1`, opt-in via `DEDICATED_SPEECH_MODELS` and superseding legacy `gemini-3.5-transcribe`): Never include in default `DEFAULT_TRANSCRIPTION_MODELS` or `DEFAULT_ANALYSIS_MODELS`. Never send developer `systemInstruction` (avoids HTTP 400 parameter errors); pass `audioTranscriptionConfig` instead, automatically disable native `diarization` when audio duration exceeds 15 minutes (`MAX_TRANSCRIBE_DIARIZATION_DURATION_SECONDS`), cap `customVocabulary` at 1,000 terms, and run the downstream LLM structuring pass (`refineTranscriptWithLLM`) to preserve full Markdown & speaker naming.
    - General reasoning & multimodal models (`gemini-4-hydrogen`, `gemini-3.8-flash` through `gemini-flash-latest`): Strictly strip `audioTranscriptionConfig` and `audioTimestamp` parameters; inject developer `systemInstruction` and prompt directives directly.
  - **Zero-Deprecated-Sampling-Parameters Policy (CRITICAL)**:
    - Never send `temperature`, `top_p`, `top_k`, `topP`, or `topK` in request configurations. Since Gemini 3.6 Flash, custom sampling values have had no effect, and Gemini 4 / upcoming Gemini models reject requests with `400 INVALID_ARGUMENT` if sampling parameters are supplied. All request configs must omit these fields so models utilize optimal defaults, and `sanitizeGenerationConfig` enforces this dynamically before API submission.
  - **Thinking Budget Deprecation & Migration to `thinking_level`**:
    - Strictly prohibit `thinking_budget` or `thinkingBudget` (which returns `400 INVALID_ARGUMENT` in Gemini 4 and upcoming models). Use `thinkingConfig: { thinkingLevel: ... }` or omit it entirely to use the model's adaptive default reasoning (`HIGH` on `gemini-4-hydrogen`). Note that `gemini-4-hydrogen` supports `LOW`, `MEDIUM`, `HIGH`, and `XHIGH` (`MINIMAL` is rejected with HTTP 400 and automatically promoted to `LOW` by `sanitizeGenerationConfig` alongside `gemini-4-argon`).
  - **Gemini 4 Prompt Caching & Cost Hygiene (`cacheControl`)**:
    - Because Gemini 4 automatic prefix caching charges `1.25x` on cache writes (with a 5-minute TTL and `0.05x` cached reads), single-turn unique-input workloads (**audio transcription**, **ASR structuring/refinement**, and **`deep_synthesis`**) MUST set `cacheControl: { mode: RequestCacheControlMode.OFF }` (`GEMINI_CACHE_WRITES_OFF`) on Gemini 4 models so they pay the `1.0x` base rate while still permitting free cached-read lookups.
    - The 4 shared `gemini-4-hydrogen` analysis tabs (`summary`, `key_takeaways`, `chapters`, `social_media`) share an identical `systemInstruction` + `Podcast Transcript` prefix and keep automatic prefix caching enabled by default (configurable via `GEMINI_ANALYSIS_CACHE_WRITES`, defaulting to `"true"`).
    - **Sequential "Prime-Then-Run" Auto-Generated Assets (`AUTO_GENERATE_ASSETS`)**: Automatic post-transcription asset generation (defaulting to `summary,key_takeaways`, customizable via `AUTO_GENERATE_ASSETS` and pre-transcription UI toggles) MUST execute **sequentially**—standard `gemini-4-hydrogen` tabs first (so Call 1 warms the 5-minute cache and subsequent calls hit `0.05x`), followed by `deep_synthesis` last. Both the UI `All (4)` preset and `AUTO_GENERATE_ASSETS="all"` MUST select only the 4 standard `gemini-4-hydrogen` tabs (excluding paid Frontier `deep_synthesis`, which stays explicit per-session opt-in). Model-aware UI accents across workflow controls and per-transcript views are driven by `MODEL_ACCENT_THEMES` (`FRONTIER_THEME_TOKENS` purple for Frontier/Argon, `DEDICATED_ASR_THEME_TOKENS` orange for `gemini-transcribe-1`, standard blue for Hydrogen/Flash) across light and dark themes while keeping ScribeNode app branding blue. Persist the completed transcript immediately (`status: "generating_assets"`) and isolate asset errors as non-fatal so the transcript is never lost or marked failed.
    - `sanitizeGenerationConfig` MUST gate `cacheControl` strictly to Gemini 4 models (`gemini-4-*`) and strip it on Gemini 3, alias, and dedicated ASR fallback models to prevent HTTP `400 INVALID_ARGUMENT` errors.
  - **Continuation Tokens & Large Output Streaming**: Keep engine logic compatible with modern streaming patterns (`generateContentStream` and v2.26.0 `continuation_token`) for resumed or long-running content generation.
  - **Interactions API Awareness**: The Google AI Studio Interactions API is now in GA and recommended for agent and Omni workloads (`ai.interactions.create()`). While `generateContent` remains fully supported for standard foundation models, ensure architecture stays clean and modular for future endpoint routing.
- **Dynamic Parameter & Prompt Adaptation**:
  - Multimodal audio transcription directly passes developer system instructions (`BASE_TRANSCRIPTION_STANDARDS` / `getSystemInstruction()`) alongside prompt directives (`buildTranscriptionPrompt`), ensuring publication-grade output layout and speaker detection in a single pass.
- **Human-Readable Error Categorization**:
  - All raw API errors (503/UNAVAILABLE, 429/RESOURCE_EXHAUSTED, 400/INVALID_ARGUMENT, 403/PERMISSION_DENIED, 504/DEADLINE_EXCEEDED) must be translated into human-friendly diagnostic messages and short badges (`categorizeModelError`) across backend logging and frontend UI monitors.
- **Cross-Project Consistency**:
  - Whenever model definitions, defaults, fallback sequences, duration limits, or error categories change, update ALL components simultaneously:
    1. Backend engine & server routes (`server/transcriptionEngine.ts`, `server.ts`)
    2. Frontend UI diagnostics, monitors, and release notes (`src/App.tsx`)
    3. Unit & integration test suites (`tests/unit/transcriptionEngine.test.ts`, `tests/integration/api.test.ts`)
    4. Documentation & Visual Architecture Assets (`README.md`, `docs/images/architecture-pipeline.svg`, `public/architecture-pipeline.svg`, `AGENTS.md`, `GEMINI.md`)

## 10. CodeQL Security, SSRF Prevention & ReDoS Immunity (CRITICAL)
- **Static Analysis & CodeQL Hygiene**:
  - All user-supplied network inputs (e.g., RSS feeds, remote audio URLs) must pass strictly through `server/ssrf.ts` (`validateUrlForSsrf`, `sanitizeAndResolveSafeUrl`, and `safeFetch`).
  - Never bypass DNS pre-flight verification or RFC 1918/RFC 3927/cloud metadata (169.254.169.254) CIDR checks.
  - Outbound requests must enforce manual per-hop redirect resolution (`redirect: "manual"`), validating every subsequent hop URL against SSRF rules before following.
- **Zero-Backtracking / ReDoS-Immune Parsers**:
  - Strictly avoid regular expressions with nested quantifiers (e.g. `(a+)*` or `([a-z0-9-]*[a-z0-9]+)?*`) which trigger CodeQL `js/polynomial-redos` / `js/inefficient-regular-expression` alerts.
  - Use deterministic, linear O(n) scanning algorithms or atomic label splitting (such as `isValidDnsLabelSequence`) for grammar, hostname, or format validation.
- **CodeQL Query Filtering & Data Extensions**:
  - Keep `.github/codeql/codeql-config.yml` and `.github/codeql/extensions/ssrf-barrier.yml` maintained so that repository-level CodeQL scans accurately identify custom sanitizers and compensate for false-positive static taint flows.

## 11. Progressive Web App (PWA) Standards & Offline Resilience
- **Vite PWA Architecture**:
  - Maintain `vite-plugin-pwa` in `vite.config.ts` configured with `registerType: 'autoUpdate'`, standalone web app manifest (`ScribeNode`), and branded icon sets (`public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/pwa-maskable-512x512.png`, `public/apple-touch-icon.png`, `public/pwa-icon.svg`).
  - **API Exclusions & Network Fallbacks**: The service worker Workbox configuration MUST exclude `/api/*` and `/health*` routes (`navigateFallbackDenylist: [/^\/api\//, /^\/health/]`, `handler: 'NetworkOnly'`) so backend Gemini API proxying, audio streams, and health probes are never cached or intercepted.
- **Offline User Experience & Responsive Presentation**:
  - The application shell and precached assets allow instant launch and standalone window framing (`display: standalone`).
  - When offline (`navigator.onLine === false`), the UI communicates offline mode gracefully via `PwaBanner` / `usePwa` while preserving access to review, search, and export existing cached or saved transcripts.
  - **Responsive Install Trigger Placement**: On desktop/large screens (`lg:` and up), present the prominent top banner (`hidden lg:flex`) while keeping the desktop fixed sidebar and top header clean and un-duplicated. On smaller/mobile screens, hide the top banner to conserve screen real estate and route install access through the mobile navigation drawer (`Install App`) alongside native browser toasts/prompts.
- **Test Integrity**:
  - Maintain `tests/unit/pwa.test.ts` and packaging assertions in `tests/integration/packaging.test.ts` verifying manifest configurations, icon headers, and meta tags.


