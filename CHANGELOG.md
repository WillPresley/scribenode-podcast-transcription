# Changelog

All notable changes to **ScribeNode** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.9.0] - 2026-12-18 — Gemini Helium Flagship, Frontier Carbon & Neon, TypeScript 7 & Responsive Header

### Added
- **Gemini Helium (`gemini-helium`) as `#1` Flagship Model**: Upgraded to `@google/genai@^3.12.0` and promoted `gemini-helium` to the primary default model for audio transcription, multimodal comprehension, and downstream analysis inside an expanded **10-tier automatic failover cascade** (`gemini-helium` → `gemini-4-hydrogen` → `gemini-3.8-flash` → `gemini-3.6-flash` → `gemini-flash-latest` → `gemini-flash-lite-latest` → `gemini-3.1-flash-lite` → `gemini-3.7-flash` → `gemini-3.5-flash` → `gemini-3.5-flash-lite`), with automatic normalization mapping `gemini-4-helium` → `gemini-helium`.
- **Frontier Gemini 4 Carbon & Neon (`FRONTIER_MODELS`)**: Replaced deprecated `gemini-4-argon` with both `gemini-4-carbon` (primary) and `gemini-4-neon` (secondary fallback) for opt-in `deep_synthesis` analysis (`carbon` / `neon` aliases supported in `AUTO_GENERATE_ASSETS`), automatically redirecting legacy `gemini-4-argon` requests to `gemini-4-carbon`.
- **Dedicated Cyan Accent Theme for Gemini 4 Neon (`NEON_THEME_TOKENS`)**: Added a fourth model-aware accent tier (`"neon"`) using electric cyan (`#0891b2`, with `cyan-700` WCAG AA buttons) across Light and Dark modes—visually separating **Neon (Cyan)** from **Carbon (Purple)**, **Dedicated ASR (Orange)**, and standard **Gemini Helium (Blue)** across the header trigger, orchestration modal, cascade list, badges, notice callouts, Insights Hub Deep Synthesis tab, queue rows, mini-icons, and Quick Preview.

### Changed
- **Helium / Gemini 4 Thinking-Level & Prompt-Caching Capabilities**: Added `isGeminiHeliumModel`, `supportsRequestCacheControl`, and `supportsXhighThinking` in `server/transcriptionEngine.ts`; preserved `MINIMAL` thinking on `gemini-helium` (promoting `MINIMAL` → `LOW` on numbered Gemini 4 models), permitted `XHIGH` on `gemini-helium` / `gemini-4-helium` / `gemini-4-hydrogen` / `gemini-4-neon` (clamping `XHIGH` → `HIGH` on `gemini-4-carbon` / `gemini-4-argon` / Gemini 3), and extended `cacheControl` and `candidateCount` safeguards across Helium and Gemini 4.
- **TypeScript 7 & Supply Chain Updates**: Upgraded `typescript` (`~5.9.3` → `^7.1.2`, fixing `TS2769` in `vite.config.ts` via `allowedHosts: true as const`), `@google/genai` (`^3.12.0`), `lucide-react` (`^1.94.0`), `dotenv` (`^18.0.10`), and transitive security overrides (`minimatch@^11.0.15`, `ws@^8.23.3`) with `0` `npm audit` vulnerabilities and verified `x86-64-v2` homelab CPU safety (keeping `oxfmt` pinned at `0.79.0`).
- **Docs, Metadata & Test Suite Alignment**: Synchronized `metadata.json`, `index.html`, `.env.example`, `docker-compose.yml`, `README.md`, architecture diagrams, project guidelines, and the full Vitest unit/integration suite (428 passing tests) for `v1.9.0` **"Essien"**.

### Fixed
- **Header Overflow on Long Transcript Titles**: Fixed a flex-shrinking issue in the top header bar where long filenames pushed **Back to List** / **New Transcription** off-screen on split panes and medium viewports; titles now truncate fluidly with hover tooltips and action buttons switch to compact **List** / **New** labels below `xl`.
- **Stale UI Badges & Hardcoded Theme Classes**: Updated the lingering `Argon` Deep Synthesis tab badge to dynamically display `Carbon` or `Neon`, updated the orchestration modal header badge from `9-Tier Cascade` to `10-Tier Cascade`, and replaced hardcoded `purple-` classes in the Insights Hub and popover callout with semantic theme tokens.

---

## [1.8.1] - 2026-12-11 — Automated Releases, Historical Backfill & Gitea CI Parity

### Added
- **Automated GitHub Releases & SemVer GHCR Tagging**: Extended `.github/workflows/deploy.yml` with native `gh` CLI release publishing (`scripts/release-notes.mjs`), sequential per-`X.Y` Chelsea FC legend codenames (`1.8.x` **"Cole"**), curated `CHANGELOG.md` release bodies, collapsible linked commit logs, `Full Changelog` compare links, SemVer GHCR tags (`:vX.Y.Z`, `:X.Y`, `:X`, `:latest`), and homelab starter assets (`docker-compose.yml`, `.env.example`, `SHA256SUMS.txt`).
- **Chronological Historical Release Backfill Workflow**: Added `.github/workflows/backfill-releases.yml` with `dry_run` previews, commit-history matching, pre-pushed lightweight git tags (`--verify-tag`), authentic historical asset checksums, and optional `BACKFILL_RELEASE_TOKEN` fallback support.
- **Matching Non-Publishing Gitea Actions CI Parity**: Expanded `.gitea/workflows/ci.yml` for self-hosted Gitea `act_runner` instances with a non-publishing `verify-release-readiness` stage (running `scripts/release-notes.mjs --no-docker` + `sha256sum -c` validation with zero pushes or external APIs) and an opt-in `verify-container-build` (`workflow_dispatch`) local Docker build check with automatic cleanup.

### Changed
- **First Published `1.8.x` "Cole" Release**: Supersedes the pre-backfill `v1.8.0` tag locked under GitHub Immutable Releases and ships the complete `1.8.x` feature set—opt-in `gemini-transcribe-1` Dedicated ASR, pre-transcription Auto-Generated Insights (`AUTO_GENERATE_ASSETS`), Gemini 4 `cacheControl` cost hygiene, and Light/Dark Purple (Frontier) & Orange (Dedicated ASR) model-aware UI accents.

---

## [1.8.0] - 2026-12-11 — Dedicated ASR, Smart Prompt Caching, Auto-Generated Insights & Model-Aware Accents

### Added
- **Opt-In Dedicated ASR Engine (`gemini-transcribe-1`)**: Added Google's dedicated speech-to-text model (`gemini-transcribe-1`) as an opt-in selector in Model Orchestration supporting up to 8-hour audio, word-level timestamps, noisy/accented speech, and 1,000-term glossary biasing via `audioTranscriptionConfig` (omitting developer `systemInstruction`), paired with an in-app trade-off callout noting its `<15m` native diarization cap and 2nd-pass LLM Markdown formatting.
- **Pre-Transcription Auto-Generated Insights (`AUTO_GENERATE_ASSETS`)**: Added pre-transcription toggles (`AutoAssetsSelector`) and environment/Docker Compose controls (`AUTO_GENERATE_ASSETS`, defaulting to `summary,key_takeaways`) executing sequentially ("prime-then-run") right after transcription completes—persisting the completed transcript immediately (`status: "generating_assets"`), isolating asset errors as non-fatal, and keeping the `All (4)` preset scoped strictly to the 4 standard `gemini-4-hydrogen` assets while keeping paid Frontier (`deep_synthesis` / `gemini-4-argon`) explicit per-session opt-in.
- **Model-Aware Accent Theming Across Light & Dark Modes**: Introduced `MODEL_ACCENT_THEMES`, `FRONTIER_THEME_TOKENS`, and `DEDICATED_ASR_THEME_TOKENS` (`src/utils/uiTokens.ts`) so the model selector, orchestration modal, active workflow controls, progress rings, queue items, Quick Preview, and per-transcript review workspace dynamically adapt to **Purple** for Frontier (`gemini-4-argon`) and warm **Orange** for Dedicated ASR (`gemini-transcribe-1`) across Light and Dark themes while keeping ScribeNode's core app branding blue.

### Changed
- **Gemini 4 Prompt Caching Cost Hygiene (`cacheControl`)**: Ahead of Gemini 4's January 12, 2027 paid cache-write pricing (`1.25x` write / `0.05x` read, 5-minute TTL), configured single-turn unique-input workloads (audio transcription, ASR formatting/refinement, and `deep_synthesis`) to send `cacheControl: { mode: "OFF" }` and stay at the `1.0x` base input rate, while preserving automatic 5-minute prefix caching across the 4 shared `gemini-4-hydrogen` analysis tabs (configurable via `GEMINI_ANALYSIS_CACHE_WRITES=true`) and stripping `cacheControl` on Gemini 3, alias, and ASR fallback models inside `sanitizeGenerationConfig`.
- **Dependency & Supply Chain Hardening**: Upgraded `@google/genai` (`^3.9.0`), `express` (`^5.3.0`), `express-rate-limit` (`^8.7.6`), `lucide-react` (`^1.90.0`), `motion` (`^15.0.2`), `react` / `react-dom` (`^19.3.1`), `vite` (`^8.4.2`), `tailwindcss` / `@tailwindcss/vite` (`^4.3.5`), `esbuild` (`^0.28.2`), and transitive security overrides (`body-parser`, `deepmerge`, `fast-uri`, `glob`, `ip-address`, `minimatch`, `qs`, `serialize-javascript`, `terser`, `ws`), while verifying `x86-64-v2` homelab CPU compatibility across native binaries.

### Fixed
- **Persistent `uploads/.gitkeep` Preservation**: Converted `uploads/.gitkeep` into a non-empty documented placeholder and added automated packaging test verification (`tests/integration/packaging.test.ts`) so empty-file cleanup routines never prune the tracked directory marker.

---

## [1.7.0] - 2026-11-13 — Gemini 4 Hydrogen Flagship & Homelab CI Hardening

### Added
- **Gemini 4 Hydrogen (`gemini-4-hydrogen`) as `#1` Flagship Model**: Promoted Gemini 4 Hydrogen to the primary default model for audio transcription, multimodal comprehension, and downstream analysis, positioning `gemini-3.8-flash` at `#2` inside a 9-tier automatic failover cascade (`gemini-4-hydrogen` → `gemini-3.8-flash` → `gemini-3.6-flash` → `gemini-flash-latest` → `gemini-flash-lite-latest` → `gemini-3.1-flash-lite` → `gemini-3.7-flash` → `gemini-3.5-flash` → `gemini-3.5-flash-lite`).
- **Unified Project Changelog & In-App History**: Added `CHANGELOG.md` spanning `v1.0.0` through `v1.7.0` and integrated it directly into the About & Release Notes modal with an expandable full-history viewer.

### Changed
- **Google GenAI SDK v3.6.1 Adoption & `ThinkingLevel.XHIGH` Deep Synthesis**: Upgraded `@google/genai` (`3.0.0` → `3.6.1`), `express-rate-limit` (`8.7.5`, prototype-pollution hardening), `lucide-react` (`1.77.0+`), and `motion`. Enabled `ThinkingLevel.XHIGH` for `deep_synthesis` analysis on `gemini-4-hydrogen` (preserving `XHIGH` on `gemini-4-hydrogen`/`gemini-4-neon` while automatically clamping `XHIGH` → `HIGH` on `gemini-4-argon`, `gemini-4-carbon`, and Gemini 3 fallback models inside `sanitizeGenerationConfig`), and expanded typed `FinishReason` categorization (`MISSING_THOUGHT_SIGNATURE`, `MALFORMED_RESPONSE`, `CONTINUATION`).
- **Gemini 4 Thinking-Level & Parameter Safeguards**: Extended `sanitizeGenerationConfig` across the entire Gemini 4 family (`gemini-4-hydrogen`, `gemini-4-neon`, `gemini-4-argon`, `gemini-4-carbon`) to promote `minimal`/`MINIMAL` thinking levels to `low`/`LOW`, strip `candidateCount`, and omit deprecated sampling parameters (`temperature`, `topP`, `topK`) and `thinkingBudget`.
- **Cross-Project Model & Telemetry Alignment**: Synchronized UI diagnostics, frontier fallback notices, architecture pipeline diagrams, metadata descriptions, and server User-Agent headers (`server/rss.ts`, `server/remote.ts`) to dynamically use `getAppVersion()`.
- **GitHub & Gitea Actions CI Modernization**: Switched `.github/workflows/deploy.yml` to native `git` checkout, native NVM Node.js 26 setup, and native `docker buildx create --use` CLI; streamlined `.gitea/workflows/ci.yml` for reliable `act_runner` execution across `main`/`master` without stalling external npm cache calls.

- **Oxfmt Code Formatting & CI Parity**: Adopted `oxfmt` (`0.79.0`) with canonical Tailwind CSS v4 class sorting (`.oxfmtrc.json`), `npm run format` / `npm run format:check` scripts, and matching formatting gates in both GitHub Actions and Gitea Actions workflows.

### Fixed
- **Homelab & Proxmox LXC CPU Compatibility (`SIGILL` Prevention & Upstream Re-Adoption)**: Verified upstream Rolldown PR `#11617` (`rolldown@1.3.4`) at the machine-code level and upgraded cleanly to Vite `8.4.0`, Vitest `5.1.2`, and Rolldown `1.3.4` (removing the temporary Vite/Vitest/Rolldown Dependabot holds). Audited `oxfmt` binaries via `objdump` and pinned `oxfmt@0.79.0` (zero BMI2 instructions) with a targeted Dependabot hold on `0.80.0` (Oxc `#30164` `mimalloc` `rorx`/`bzhi` regression) to protect `x86-64-v2` Intel Xeon E5-2660 v2 and Alpine/Proxmox LXC runners.

---

## [1.6.0] - 2026-11-01 — Tri-Theme UI, Atomic Storage & Docker Hardening

### Added
- **Full Tri-Theme Architecture (Light, Dark & System OS Adaptive)**: Added a dedicated `ThemeToggle` component supporting crisp Light mode, deep slate Dark mode, and automatic OS `prefers-color-scheme` synchronization with live `<meta name="theme-color">` updates.
- **Modularized Component Decomposition**: Extracted dialogs and controls into clean standalone components (`AboutReleaseNotesModal`, `ModelDiagnosticsPopover`, `SpeakerRenameModal`, `BackupRestoreModal`, `ThemeToggle`, `GlossaryInput`, `AudioPlayer`).

### Changed
- **Production Container Hardening**: Updated `server.ts` to dynamically import Vite dev middleware only in non-production environments, decoupling slim production containers (`npm ci --only=production`) from devDependencies.
- **Supply Chain & SDK Modernization**: Upgraded to `@google/genai` v3.0.0 (`v1beta` default routing), Tailwind CSS v4, unified Node.js 24/26 CI parity, and expanded Vitest coverage.

### Fixed
- **Atomic Disk Persistence & Path Traversal Immunity**: Replaced direct overwrites in `server/storage.ts` with atomic `.tmp` serialization and `fs.renameSync`, consolidated write I/O debouncing, and enforced `isPathWithinUploads()` boundary validation across audio streaming and deletion routes.

---

## [1.5.5] - 2026-10-15 — Progressive Web App (PWA) & Offline Resilience

### Added
- **Progressive Web App (PWA) Support**: Integrated `vite-plugin-pwa` with standalone window framing, branded PNG/SVG icon sets, Workbox precaching, `/api/*` & `/health*` network-only exclusions, and `PwaBanner` offline detection for reviewing and exporting cached transcripts offline.

### Changed
- **Model Registry & Gemini 2.5 Deprecation Routing**: Added automatic normalization mapping legacy `gemini-2.5-flash` / `gemini-2.5-flash-lite` references to `gemini-3.5-flash-lite` and verified active cascade aliases.

---

## [1.5.1] - 2026-10-05 — RSS Pagination, Duration Fallbacks & Banner Polish

### Added
- **RSS Feed Pagination & Archive Search**: Enhanced `RssFeedPicker` with 50/100 episode pagination and full-archive search filtering.
- **Audio Duration Fallback Probing**: Added `server/audioDuration.ts` and enclosure byte-size estimation (`~MM:SS (est.)`) when `itunes:duration` metadata is absent.
- **70-Column Startup Banner**: Standardized `server/banner.ts` terminal output with smart path ellipsis truncation and dynamic `package.json` versioning.

### Changed
- **Automated Supply Chain Monitoring**: Configured `.github/dependabot.yml` with grouped weekly updates and immediate security advisories.

---

## [1.5.0] - 2026-09-20 — Gemini 3.8 Flash, RSS Ingestion & Vocabulary Glossary

### Added
- **Podcast RSS Feed & Remote URL Ingestion**: Added live RSS feed parsing (`server/rss.ts`) and remote audio downloading (`server/remote.ts`).
- **Enterprise SSRF & ReDoS Security Guards**: Implemented `server/ssrf.ts` with pre-flight DNS inspection (blocking RFC 1918, RFC 3927, loopback, and cloud metadata `169.254.169.254`), manual per-hop redirect validation, and linear $O(n)$ DNS/input parsers.
- **Custom Vocabulary & Transcript Editing**: Added domain glossary prompt injection (`GlossaryInput`), in-place Markdown editing (`TranscriptEditor`), and one-click global speaker renaming (`SpeakerRenameModal`).

### Changed
- **Gemini 3.8 Flash Promotion**: Elevated `gemini-3.8-flash` to primary model status within a multi-tier automatic failover sequence.

---

## [1.4.0] - 2026-09-01 — Homelab Backup & Adaptive Mobile Workspace

### Added
- **Homelab Full Backup & Disaster Recovery**: Added `server/backup.ts` and `BackupRestoreModal` for one-click `.zip` workspace snapshots (transcripts, notes, chapters, and raw audio) with Merge and Clean Replace restore strategies.
- **Adaptive Mobile Workspace**: Added responsive mobile navigation drawer, segmented workspace tabs, and touch-friendly audio controls.

---

## [1.3.0] - 2026-08-15 — Live Model Orchestration & Downstream Intelligence

### Added
- **Model Orchestration & Friendly Diagnostics**: Added `ModelDiagnosticsPopover` for real-time per-model health tracking, human-readable 503/429/400/403/504 error categorization, manual model prioritization, and instant cascade reset.
- **Downstream AI Content Pipelines**: Added automated generation of executive summaries, timestamped chapters, key takeaways, social sharing drafts, and opt-in frontier `deep_synthesis`.

---

## [1.2.0] - 2026-08-01 — Multi-Format Exports, Audio Sync & Test Suite

### Added
- **Multi-Format Exports & Live Search**: Added Markdown (`.md`), Plain Text (`.txt`), SRT subtitle, and WebVTT (`.vtt`) exports alongside full-text transcript search and interactive audio timestamp scrubbing.
- **Automated Testing Foundation**: Introduced Vitest and Supertest unit and integration test suites covering transcript formatting, audio math, configuration parsing, and API routes.

---

## [1.1.0] - 2026-07-15 — Docker Self-Hosting, Persistence & Security

### Added
- **Docker & GHCR Packaging**: Added multi-stage Alpine `Dockerfile`, `docker-compose.yml` with persistent `scribenode_uploads` volume, and automated GitHub Container Registry builds.
- **Persistent Storage & Access Controls**: Implemented disk-backed job persistence (`server/storage.ts`), configurable upload limits (`MAX_UPLOAD_SIZE_MB`), `DISABLE_DEFAULT_ITEMS`, and opt-in HTTP Basic Authentication (`BASIC_AUTH_ENABLED`).

---

## [1.0.0] - 2026-07-01 — Initial Release

### Added
- **Core AI Speech & Transcript Engine**: Initial full-stack Express + React release featuring multipart audio uploads (MP3, WAV, M4A, OGG, FLAC), Gemini multimodal clean-verbatim transcription, speaker diarization, macro timestamps, and preseeded sample workspace items.
