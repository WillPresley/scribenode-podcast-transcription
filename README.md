# <img src="public/logos/scribenode-logo-color.svg" alt="ScribeNode Logo" width="38" height="38" valign="middle" /> ScribeNode — AI Speech & Transcript Engine

[![Version](https://img.shields.io/badge/version-1.9.0-blue.svg)](CHANGELOG.md)
[![Node](https://img.shields.io/badge/node-v24_LTS_%7C_v26-brightgreen.svg)](package.json)
[![Docker](https://img.shields.io/badge/docker-v1.9.0-blue.svg)](Dockerfile)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

**ScribeNode** is a full-stack, high-throughput AI audio transcription and speech intelligence web application. Powered by Google's specialized Gemini Helium, Gemini 4 & Gemini 3 Flash AI model suite (`gemini-helium`, `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.6-flash`, and `gemini-3.5-flash`), ScribeNode transforms raw podcast recordings, meeting audio, interviews, and voice notes into polished clean-verbatim transcripts, structured chapters, executive summaries, and actionable key takeaways.

> **Note on Development**: This project was built using AI-assisted pair programming ("vibecoded") and then manually audited, refined, and tested for code quality, type safety, and container security.

<p align="center">
  <a href="#key-features">Key Features</a> •
  <a href="#screenshots">Screenshots</a> •
  <a href="#tech-stack">Tech Stack</a> •
  <a href="#pipeline--architecture">Architecture</a> •
  <a href="#environment-configuration-env">Configuration</a> •
  <a href="#homelab--self-hosting-with-docker-compose">Docker &amp; Homelab</a> •
  <a href="#container-registry-ghcr--image-distribution">GHCR</a> •
  <a href="#local-development-setup">Local Dev</a> •
  <a href="#testing--quality-assurance-suite">Testing</a> •
  <a href="#github-actions-cicd-pipeline--automated-releases">GitHub CI/CD</a> •
  <a href="#gitea-actions-cicd-pipeline-self-hosted--mirrored">Gitea CI/CD</a> •
  <a href="#changelog--release-history">Changelog</a>
</p>

---

## Key Features

- 🎧 **Broad Format & Configurable Uploads**: Transcribe MP3, WAV, M4A, OGG, and FLAC audio files with configurable file size limits (`MAX_UPLOAD_SIZE_MB`, defaults to 100MB).
- 📻 **Podcast RSS Feed & Remote URL Ingestion**: Directly transcribe episodes from public podcast RSS feeds or direct audio URLs with live feed inspection and episode selection.
- 📖 **Custom Vocabulary & Technical Glossary**: Inject domain-specific terminology, brand names, acronyms, and proper nouns into transcription prompts to maximize recognition accuracy.
- ✏️ **Inline Quick Edit & Global Speaker Renaming**: In-place transcript editing via markdown editor and one-click global speaker alias replacement across entire transcripts.
- 🎙️ **High-Fidelity Audio Transcription**: Multimodal transcription with `gemini-helium` featuring a unified 1M-token context window, conversational reasoning, speaker diarization, and clean-verbatim parsing.
- 🔄 **Intelligent Multi-Tier Failover Cascade**: Seamless automatic failover across `gemini-helium` ➡️ `gemini-4-hydrogen` ➡️ `gemini-3.8-flash` ➡️ `gemini-3.6-flash` ➡️ `gemini-flash-latest` ➡️ `gemini-flash-lite-latest` ➡️ `gemini-3.1-flash-lite` ➡️ `gemini-3.7-flash` ➡️ `gemini-3.5-flash` ➡️ `gemini-3.5-flash-lite`.
- 🩺 **Per-Model Diagnostics & Error Translation**: Live Model Orchestration inspector translating raw 503/429/400/403 errors into human-friendly explanations with one-click recovery.
- 📱 **Adaptive Mobile Workspace**: Full responsive mobile navigation drawer, segmented workspace tabs, and touch-friendly controls with zero desktop layout regression.
- ⚡ **Clean Verbatim Transcription**: Specialized prompting removes speech disfluencies, filler words (*uh*, *um*, *like*), stutters, and false starts while preserving technical domain terms.
- 👥 **Speaker Diarization & Name Detection**: Contextually identifies speaker names and formats dialogue seamlessly with bold speaker labels and timestamps.
- 📌 **Automated Chaptering & Intelligence**: Generates timestamped chapters, high-level summaries, key bulleted takeaways, and actionable next steps powered by `gemini-helium`.
- 🔍 **Interactive Live Viewer & Audio Sync**: Live transcript filtering, full-text search, jump-to-timestamp playback, and text-selection inspection.
- 📥 **Export & Sharing Options**: Download transcripts and intelligence assets in Markdown (`.md`) or Plain Text (`.txt`), with instant copy-to-clipboard support.
- 🛡️ **Enterprise SSRF Protection & Zero-ReDoS Parsers**: Hardened remote RSS/media ingestion featuring pre-flight DNS record inspection (RFC 1918, RFC 3927, loopback, and cloud metadata 169.254.169.254 blocking), strict manual redirect verification, POSIX traversal sanitization, and linear $O(n)$ ReDoS-immune validation.
- 📦 **Homelab Full Backup & Disaster Recovery**: One-click system snapshot management. Export complete workspaces—including transcripts, notes, chapter markers, and raw audio files—into dated, compressed `.zip` archives. Restore seamlessly via browser upload or directly from persistent container storage with "Merge" or "Clean Replace" recovery strategies.
- 📲 **Progressive Web App (PWA) & Offline Reading**: Installable on macOS, Windows, Linux, Android, and iOS in standalone window mode with branded app icons, auto-updating service worker precaching, offline banner detection, and instant offline transcript access.
- 🔒 **Private Homelab & Basic Auth Ready**: Native support for HTTP Basic Authentication and Docker containerization for secure private self-hosting.

---

## Screenshots

### Desktop (`1440×900`)

| Upload & Queue (Light) | Upload & Queue (Dark) |
| :---: | :---: |
| <a href="docs/images/screenshots/desktop-queue-light.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/screenshots/desktop-queue-light.png" alt="ScribeNode Desktop Upload & Queue (Light)" width="100%"></a> | <a href="docs/images/screenshots/desktop-queue-dark.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/screenshots/desktop-queue-dark.png" alt="ScribeNode Desktop Upload & Queue (Dark)" width="100%"></a> |

| Single Transcript Review (Light) | Single Transcript Review (Dark) |
| :---: | :---: |
| <a href="docs/images/screenshots/desktop-transcript-light.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/screenshots/desktop-transcript-light.png" alt="ScribeNode Desktop Transcript Review (Light)" width="100%"></a> | <a href="docs/images/screenshots/desktop-transcript-dark.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/screenshots/desktop-transcript-dark.png" alt="ScribeNode Desktop Transcript Review (Dark)" width="100%"></a> |

### Tablet (`834×1194`) & Mobile (`390×844`)

| Tablet — Queue (Dark) | Tablet — Transcript (Dark) | Mobile — Queue (Dark) | Mobile — Transcript (Dark) |
| :---: | :---: | :---: | :---: |
| <a href="docs/images/screenshots/tablet-queue-dark.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/screenshots/tablet-queue-dark.png" alt="ScribeNode Tablet Upload & Queue (Dark)" width="220"></a> | <a href="docs/images/screenshots/tablet-transcript-dark.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/screenshots/tablet-transcript-dark.png" alt="ScribeNode Tablet Transcript Review (Dark)" width="220"></a> | <a href="docs/images/screenshots/mobile-queue-dark.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/screenshots/mobile-queue-dark.png" alt="ScribeNode Mobile Upload & Queue (Dark)" width="160"></a> | <a href="docs/images/screenshots/mobile-transcript-dark.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/screenshots/mobile-transcript-dark.png" alt="ScribeNode Mobile Transcript Review (Dark)" width="160"></a> |

<details>
<summary><strong>View Tablet &amp; Mobile in Light Mode</strong></summary>

| Tablet — Queue (Light) | Tablet — Transcript (Light) | Mobile — Queue (Light) | Mobile — Transcript (Light) |
| :---: | :---: | :---: | :---: |
| <a href="docs/images/screenshots/tablet-queue-light.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/screenshots/tablet-queue-light.png" alt="ScribeNode Tablet Upload & Queue (Light)" width="220"></a> | <a href="docs/images/screenshots/tablet-transcript-light.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/screenshots/tablet-transcript-light.png" alt="ScribeNode Tablet Transcript Review (Light)" width="220"></a> | <a href="docs/images/screenshots/mobile-queue-light.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/screenshots/mobile-queue-light.png" alt="ScribeNode Mobile Upload & Queue (Light)" width="160"></a> | <a href="docs/images/screenshots/mobile-transcript-light.png?raw=true" target="_blank" rel="noopener noreferrer"><img src="docs/images/screenshots/mobile-transcript-light.png" alt="ScribeNode Mobile Transcript Review (Light)" width="160"></a> |

</details>

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, Lucide React Icons, Motion v12 |
| **PWA & Offline** | Vite Plugin PWA, Workbox Service Worker, Standalone Web App Manifest |
| **Backend** | Node.js (v24 LTS & v26), Express 5, Multer File Upload |
| **AI Audio Engine** | Google Gen AI SDK (`@google/genai`), Gemini Helium (`gemini-helium`), Gemini 4 Hydrogen, Gemini 3.8 Flash |
| **AI Reasoning & Analysis** | Google Gemini Helium (`gemini-helium`), Gemini 4 Hydrogen (`gemini-4-hydrogen`), Gemini 3.8 Flash, Gemini 3.6 Flash / Flash Lite |
| **Bundler & Build** | ESBuild (Node CJS bundling), Vite 8 |
| **Container & CI/CD** | Docker (`node:26-alpine`), Docker Compose, GitHub Actions (Node 24 / 26), GHCR |

---

## Pipeline & Architecture

<p align="center">
  <img src="docs/images/architecture-pipeline.svg" alt="ScribeNode Pipeline & Architecture" width="100%" />
</p>

1. **Upload & Ingestion**: Audio files are uploaded to the Express backend via streaming multipart forms with configurable payload limits (`MAX_UPLOAD_SIZE_MB`).
2. **Multimodal Audio Comprehension**: The engine routes directly to **`gemini-helium`**, combining acoustic processing with contextual reasoning across its unified 1M context window to recognize domain vocabulary, infer human speaker names, and generate structured clean-verbatim transcripts in a single pass.
3. **Resilient Multi-Tier Fallback Cascade**: If the primary model encounters temporary capacity constraints (503), quota limits (429), or parameter incompatibilities, the engine automatically fails over through:
   `gemini-helium` ➡️ `gemini-4-hydrogen` ➡️ `gemini-3.8-flash` ➡️ `gemini-3.6-flash` ➡️ `gemini-flash-latest` ➡️ `gemini-flash-lite-latest` ➡️ `gemini-3.1-flash-lite` ➡️ `gemini-3.7-flash` ➡️ `gemini-3.5-flash` ➡️ `gemini-3.5-flash-lite`
   *(Note: ScribeNode automatically normalizes `gemini-4-helium` ➡️ `gemini-helium`, deprecated `gemini-4-argon` ➡️ `gemini-4-carbon`, and legacy `gemini-2.5-flash` / `gemini-2.5-flash-lite` ➡️ `gemini-3.5-flash-lite`).*
4. **Interactive Model Selection, Model-Aware Accents & Instant Reset**: Users can specifically choose any model from the dropdown to prioritize it first—including opt-in frontier reasoning (`gemini-4-carbon` and `gemini-4-neon`, paid tier) or Google's dedicated ASR model (`gemini-transcribe-1`, supporting up to 8h audio, word-level timestamps, noisy/accented speech, and 1,000-term glossary biasing, with an in-app trade-off notice for its <15m native diarization cap and 2nd-pass LLM formatting)—automatically re-ordering the fallback cascade with instant one-click reset to the standard `gemini-helium` hierarchy. Workflow controls, live progress indicators, and per-transcript review views dynamically shift to **Purple** for Frontier Carbon (`gemini-4-carbon`), **Cyan** for Frontier Neon (`gemini-4-neon`), and **Orange** for Dedicated ASR (`gemini-transcribe-1`) across both Light and Dark themes while keeping ScribeNode's core app branding blue.
5. **Console & Container Startup Visibility**: ScribeNode displays the active primary model, port binding, and the complete fallback chain in the pretty console and Docker startup banner upon boot.
6. **Developer System Instructions**: Full system instructions (`BASE_TRANSCRIPTION_STANDARDS` / `getSystemInstruction()`) guide model outputs to strict, publication-ready Markdown.
7. **Auto-Generated Downstream Intelligence & Smart Prompt Caching**: Pre-transcription toggles (also configurable via `AUTO_GENERATE_ASSETS`, defaulting to `summary,key_takeaways`) automatically generate selected assets sequentially (**"prime-then-run"**) immediately after transcription finishes—with transcript-first visibility and non-fatal asset error isolation. The quick **`All (4)`** preset (and `AUTO_GENERATE_ASSETS="all"`) selects only the 4 standard `gemini-helium` assets, keeping paid Frontier (`deep_synthesis` / `gemini-4-carbon` & `gemini-4-neon`, color-coded purple across light & dark themes) strictly explicit opt-in. Single-turn requests (audio transcription, ASR formatting, and `deep_synthesis`) automatically disable paid cache writes (`cacheControl: { mode: "OFF" }`) to stay at the 1.0x base input rate, while the 4 shared `gemini-helium` analysis tabs retain automatic 5-minute prefix caching by default (saving 35%–65% across 2–4 tabs, configurable via `GEMINI_ANALYSIS_CACHE_WRITES`).
8. **Live Orchestration & Friendly Diagnostics**: The UI tracks individual model health in real time, translating raw API errors into clear diagnostic messages (*"Model demand too high, try again later"*, *"Rate limit reached"*, *"Configuration parameters adapted"*) with instant one-click recovery.
9. **State Persistence**: Processing jobs, transcripts, chapters, and audio files are persisted to `/app/uploads/jobs.json` within the mounted volume (`scribenode_uploads`), preserving all transcript data across container restarts and rebuilds.

---

## Environment Configuration (`.env`)

To run ScribeNode, configuration values can be provided via a `.env` file or directly passed as environment variables in Docker Compose / container settings.

### 🔑 Google Gemini API Key & Cloud Setup Guide

ScribeNode connects to Google's specialized Gemini Helium, Gemini 4 & Gemini 3 Flash AI model suite (`gemini-helium`, `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash`, etc.) using the official `@google/genai` SDK. For ScribeNode to function properly, your Google Cloud project MUST have the **Generative Language API** (`generativelanguage.googleapis.com`) enabled.

#### Option A: Google AI Studio (Fastest & Recommended)
1. Navigate to the [Google AI Studio API Key Portal](https://aistudio.google.com/app/apikey).
2. Click **Create API key**.
3. Select **Create API key in new project** (or pick an existing Google Cloud project).
4. Copy your newly created API key (`AIzaSy...`).
> **Note**: Keys created directly through Google AI Studio have the **Generative Language API** automatically enabled by default!

#### Option B: Google Cloud Console (Custom GCP Projects & Manual Setup)
If you manage your own Google Cloud organization or wish to create/restrict credentials inside Google Cloud Console:
1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Select or create your Google Cloud Project.
3. Open the **API Library** or go directly to the [Generative Language API Library Page](https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com).
4. Click **ENABLE** to activate the **Generative Language API** (`generativelanguage.googleapis.com`).
5. Navigate to **APIs & Services > Credentials** in the sidebar.
6. Click **Create Credentials** $\rightarrow$ **API key**.
7. *(Recommended Security Best Practice)* Click **Edit API key**, and under **API restrictions**, choose **Restrict key** and select **Generative Language API**.
8. Paste the key into your `.env` file as `GEMINI_API_KEY="AIzaSy..."`.

#### Troubleshooting Common API Key Issues
- **`PERMISSION_DENIED` or `API has not been used in project ... or it is disabled`**:
  Your Google Cloud project does not have the **Generative Language API** activated. Visit [console.cloud.google.com/apis/library/generativelanguage.googleapis.com](https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com) and click **Enable**.
- **`API_KEY_INVALID`**:
  Verify that the API key was copied completely with no leading/trailing spaces or typos.
- **Quota & Billing**:
  Google AI Studio offers a free quota tier. For high-volume production or enterprise pipelines, attach a Cloud Billing account in Google Cloud Console to ensure continuous throughput.

---

### `.env` File Reference

Create a `.env` file in the same directory as `docker-compose.yml` or your application root:

```env
# 🔑 REQUIRED: Google Gemini API Key
# Required API in Google Cloud: "Generative Language API" (generativelanguage.googleapis.com)
# Obtain via https://aistudio.google.com/app/apikey or https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com
GEMINI_API_KEY="AIzaSyYourActualGeminiApiKeyHere"

# 🌐 OPTIONAL: Base URL of your app instance
# Default: http://localhost:3000
APP_URL="http://localhost:3000"

# 🔌 OPTIONAL: Container/Server Port
# Default: 3000 (Can be set to 4200, 8080, etc.)
PORT=3000

# 🏷️ OPTIONAL: Custom Page Title for Browser Tab
# Default: ScribeNode – Transcription Engine
APP_TITLE="ScribeNode – Transcription Engine"

# 🔒 OPTIONAL: Private HTTP Basic Authentication
# Basic Auth is FULLY DISABLED by default.
# To explicitly enable password protection, set BASIC_AUTH_ENABLED="true" and configure user/pass:
BASIC_AUTH_ENABLED="false"
BASIC_AUTH_USER="admin"
BASIC_AUTH_PASS="your_secure_password_here"

# 📦 OPTIONAL: Disable Preseeded Example Items
# Defaults to false. Set to "true" to prevent example audio items from being added on startup.
DISABLE_DEFAULT_ITEMS="false"

# 📤 OPTIONAL: Maximum Upload Size in Megabytes (MB)
# Defaults to 100MB. Increase this value (e.g. 250, 500, or 1000) for long multi-hour podcast recordings or uncompressed audio.
MAX_UPLOAD_SIZE_MB=100

# 🛡️ OPTIONAL: Remote Podcast & RSS Domain Allowlist (SSRF Defense)
# Comma-separated list of allowed domains or subdomains for fetching remote audio or RSS feeds.
# Major podcast platforms and CDNs (Buzzsprout, Libsyn, Spotify, Apple, Transistor, Megaphone, AWS S3, Google Cloud, etc.) are permitted by default.
# Set to "*" to permit all public internet domains while maintaining full IP/CIDR and cloud metadata SSRF defenses.
ALLOWED_REMOTE_DOMAINS=""

# 🤖 OPTIONAL: Custom Gemini API User-Agent Telemetry Header
# Defaults to "aistudio-build". You can optionally customize this header for private homelab or self-hosted tracking (e.g., "scribenode/1.9.0").
GEMINI_USER_AGENT="aistudio-build"

# 💾 OPTIONAL: Gemini Helium / Gemini 4 Prompt Caching for Multi-Tab Analysis
# Defaults to "true". Audio transcription, ASR refinement, and Deep Synthesis ALWAYS disable paid cache writes (1.0x rate).
# Set to "false" to disable cache writes on the 4 shared analysis tabs as well (if you only run 1 tab per episode).
GEMINI_ANALYSIS_CACHE_WRITES="true"

# ✨ OPTIONAL: Auto-Generated Post-Transcription Insights
# Comma-separated assets to auto-generate sequentially after transcription / re-run (summary, key_takeaways, chapters, social_media, deep_synthesis, "all" for the 4 standard assets, or "none").
# Note: "all" excludes paid Frontier deep_synthesis (Gemini 4 Carbon / Neon); use "all,deep_synthesis" to opt into all 5 explicitly.
# Defaults to "summary,key_takeaways" (warmed sequentially for 95% cache-read hits on follow-up tabs).
AUTO_GENERATE_ASSETS="summary,key_takeaways"
```

---

## Homelab & Self-Hosting with Docker Compose

ScribeNode is optimized for home lab deployment via Docker Compose using either local compilation or pre-built container images from **GitHub Container Registry (GHCR)**.

### Configuration Methods: `.env` File vs `docker-compose.yml`

Docker Compose supports two primary ways to set environment variables for your ScribeNode container:

1. **Recommended Method — Central `.env` File**:
   - Place a `.env` file alongside `docker-compose.yml`.
   - The `docker-compose.yml` file uses variable placeholders (e.g., `GEMINI_API_KEY=${GEMINI_API_KEY}`).
   - **Why this is best**: Keeps sensitive secrets (like API keys and passwords) out of `docker-compose.yml`, making your compose file safe to commit to Git or share.

2. **Alternative Method — Direct Inline Values in `docker-compose.yml`**:
   - Hardcode literal values directly into `docker-compose.yml` (e.g., `- GEMINI_API_KEY=AIzaSyYourKeyHere`).
   - **Note**: If you hardcode values directly in `docker-compose.yml`, you do not need a `.env` file, but be careful not to expose API keys publicly.

#### Environment Variable Precedence in Docker Compose

If an environment variable is defined in multiple places, Docker Compose resolves values in the following precedence order (highest priority wins):

1. **Explicit values hardcoded in `docker-compose.yml`**: E.g., `- GEMINI_API_KEY=my_hardcoded_key` overrides everything.
2. **Host shell environment variables**: E.g., running `export GEMINI_API_KEY="key"` in terminal before `docker compose up`.
3. **Values in the `.env` file**: Key-value pairs defined in the `.env` file sitting next to `docker-compose.yml`.
4. **Default fallbacks inside `${VAR:-default}` syntax**: E.g., `${PORT:-3000}` uses `3000` if `PORT` is omitted from both shell and `.env`.

---

### Step-by-Step Docker Compose Deployment

#### 1. Save `docker-compose.yml`

Save the following `docker-compose.yml` file to your deployment directory:

```yaml
services:
  scribenode:
    # -------------------------------------------------------------------------
    # Option 1: Pull official pre-built public image (Recommended, zero build step)
    image: ghcr.io/willpresley/scribenode-podcast-transcription:latest

    # Option 2: Or build locally from source code
    # build:
    #   context: .
    #   dockerfile: Dockerfile

    # Option 3: Or pull from your own private/forked GHCR image
    # image: ghcr.io/YOUR_FORK_USERNAME/scribenode-podcast-transcription:latest
    # -------------------------------------------------------------------------

    container_name: scribenode-app
    restart: unless-stopped
    ports:
      - "${PORT:-3000}:${PORT:-3000}"

    # Variable references pass values automatically from your .env file
    environment:
      - NODE_ENV=production
      - PORT=${PORT:-3000}
      - GEMINI_API_KEY=${GEMINI_API_KEY}
      - APP_URL=${APP_URL:-http://localhost:3000}
      - APP_TITLE=${APP_TITLE:-ScribeNode – Transcription Engine}
      - BASIC_AUTH_ENABLED=${BASIC_AUTH_ENABLED:-false}
      - BASIC_AUTH_USER=${BASIC_AUTH_USER:-}
      - BASIC_AUTH_PASS=${BASIC_AUTH_PASS:-}
      - DISABLE_DEFAULT_ITEMS=${DISABLE_DEFAULT_ITEMS:-false}
      - MAX_UPLOAD_SIZE_MB=${MAX_UPLOAD_SIZE_MB:-100}

    volumes:
      - scribenode_uploads:/app/uploads

volumes:
  scribenode_uploads:
```

#### 2. Create your `.env` file

Create a `.env` file in the same directory:

```env
GEMINI_API_KEY=AIzaSyYourActualGeminiApiKeyHere
PORT=3000
APP_TITLE=ScribeNode – Homelab Engine
BASIC_AUTH_ENABLED=false
DISABLE_DEFAULT_ITEMS=true
```

#### 3. Launch ScribeNode

```bash
docker compose up -d
```

Your ScribeNode container will automatically read the `.env` file, bind to the configured port, and persist audio jobs to the `scribenode_uploads` volume!

---

## Container Registry (GHCR) & Image Distribution

ScribeNode utilizes **GitHub Container Registry (GHCR)** for continuous automated container builds via GitHub Actions (`.github/workflows/deploy.yml`).

### 🌐 Pulling Public Images (No Authentication Required)

Once the package is set to Public, anyone can pull and run the pre-built Docker image directly on any server or homelab node without needing a GitHub account or personal access token:

```bash
# Direct Docker run
docker run -d \
  -p 3000:3000 \
  --name scribenode-app \
  --env-file .env \
  -v scribenode_uploads:/app/uploads \
  ghcr.io/willpresley/scribenode-podcast-transcription:latest
```

---

### 🛠️ Setting GHCR Package Visibility to Public (For Repository Owners)

When you first push code to `main`/`master`, GitHub Actions will build and publish your image to GHCR as **Private** by default. To allow anyone to pull the image publicly:

1. Navigate to your GitHub Profile or Organization page.
2. Click the **Packages** tab.
3. Click on the **`scribenode-podcast-transcription`** package.
4. In the right sidebar, click **Package settings**.
5. Scroll down to the **Danger Zone** section and click **Change package visibility**.
6. Select **Public**, type `scribenode-podcast-transcription` to confirm, and click **I understand the consequences, make this package public**.
7. *(Optional)* Under **Repository source**, link the package to your `scribenode-podcast-transcription` repository to enable automatic public synchronization.

---

### 🔒 Forking or Maintaining Private GHCR Packages

If you maintain a private fork of ScribeNode and want to keep your GHCR package private:

#### 1. Configure GitHub Actions Workflow Permissions
Ensure GitHub Actions has permission to publish images:
1. In your repository, go to **Settings** $\rightarrow$ **Actions** $\rightarrow$ **General**.
2. Under **Workflow permissions**, select **Read and write permissions**.
3. Click **Save**.

#### 2. Authenticate Your Homelab Host with a Personal Access Token (PAT)
To pull a private package on your home server or VM:
1. Generate a Classic Personal Access Token on GitHub (**Settings** $\rightarrow$ **Developer Settings** $\rightarrow$ **Personal access tokens** $\rightarrow$ **Tokens (classic)**).
2. Select the **`read:packages`** scope (and **`write:packages`** if publishing from external CI).
3. Log in to GHCR on your server:

```bash
echo "YOUR_GITHUB_PAT" | docker login ghcr.io -u "YOUR_GITHUB_USERNAME" --password-stdin
```

4. Now you can pull your private image seamlessly:

```bash
docker compose pull && docker compose up -d
```

---

## Local Development Setup

### Prerequisites
- Node.js 24 LTS or Node.js 26 (Current)
- npm v10 or higher
- Google Gemini API Key

### Installation

```bash
# Clone the repository
git clone https://github.com/WillPresley/scribenode-podcast-transcription.git
cd scribenode-podcast-transcription

# Install dependencies
npm install

# Copy environment template
cp .env.example .env
# Edit .env and supply your GEMINI_API_KEY

# Start dev server
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## Testing & Quality Assurance Suite

ScribeNode includes a comprehensive, automated test suite built with Vitest and Supertest covering backend APIs, audio processing math, transcript parsing/formatting, security routines, storage persistence, and packaging/release integrity.

### Running Tests

```bash
# Run the complete test suite
npm test

# Run tests with detailed code coverage report
npm run test:coverage
```

### Test Scope & Coverage
- **Unit Tests (`tests/unit/`)**:
  - **Transcript Engine**: Speaker inference, title normalization, header stripping, speaker bolding, Markdown clean-verbatim rules, SRT subtitle formatting, WebVTT generation, and chapter breakdown.
  - **Audio Math & Optimization**: Duration formatting, timestamp conversion, sample rate & PCM bit depth calculations.
  - **Security & Config Guard**: Environment variable parsing, quote stripping, boolean flags normalization, HTTP Basic Auth credential validator.
  - **AI Model Cascade & Fallback Engine**: Model registry verification (`gemini-helium` primary multimodal engine), dynamic system instruction injection, exponential backoff retry/fallback mechanics across the 10-tier cascade (`gemini-helium` ➡️ `gemini-4-hydrogen` ➡️ `gemini-3.8-flash` ➡️ `3.6-flash` ➡️ `gemini-flash-latest` ➡️ `...`), per-model failover tracking, and friendly error categorization.
  - **Storage & Disk Persistence**: JSON database persistence, preseeded sample items lifecycle, garbage collection for orphaned uploads and temporary files.
- **Integration Tests (`tests/integration/`)**:
  - **API Endpoints**: Health probes (`/api/health`, `/healthz`), configuration (`/api/config`), Jobs CRUD, archive toggle (`/api/jobs/:id/archive`), sample job retranscription, analysis generation (`/api/jobs/:id/analyze`), and Basic Auth enforcement.
  - **Release & Packaging**: Validation of `package.json`, `package-lock.json` sync, `Dockerfile`, `docker-compose.yml`, GitHub Actions workflow, and metadata files.

---

## Production Build & Standalone Node Execution

To build the standalone single-file production CJS backend and static frontend bundle:

```bash
# Build the application
npm run build

# Run production server
npm run start
```

---

## GitHub Actions CI/CD Pipeline & Automated Releases

The repository includes a GitHub Actions workflow (`.github/workflows/deploy.yml`) using native CLI tooling (zero third-party marketplace actions) that automatically:
- Validates formatting (`npm run format:check`), type safety (`tsc --noEmit`), and runs the full Vitest unit & integration test suite.
- Builds the client bundle and bundles the server entry point via `esbuild`.
- Publishes the Docker container image to **GitHub Container Registry (GHCR)** on every push to `main` with `:latest`, SemVer tags (`:vX.Y.Z`, `:X.Y`, `:X`), `:<sha>`, and OpenContainer (OCI) metadata annotations.
- **Automated GitHub Releases (`publish-release`)**: Whenever `package.json` advances to an untagged SemVer version on `main`, automatically publishes a GitHub Release via the native `gh` CLI using `scripts/release-notes.mjs`:
  - Applies the **Sequential Chelsea FC Legend Codename** per `X.Y` release series (`1.0.x` = *Zola*, `1.1.x` = *di Matteo*, `1.2.x` = *Wise*, `1.3.x` = *Poyet*, `1.4.x` = *Terry*, `1.5.x` = *Lampard*, `1.6.x` = *Drogba*, `1.7.x` = *Cech*, `1.8.x` = *Cole*, `1.9.x` = *Essien*, followed by *Makelele*, *Hazard*, *Azpi*, *Kante* as future `1.10.x` or `2.0.x` releases land).
  - Combines the curated `CHANGELOG.md` entry, GHCR pull commands, GitHub auto-generated PR highlights, a collapsible linked commit log since the prior tag, and the `Full Changelog` compare URL.
  - Attaches homelab starter assets (`docker-compose.yml`, `.env.example`, and `SHA256SUMS.txt`) alongside GitHub's automatic source archives.
- **Chained Screenshot Refresh (`update-screenshots`)**: Automatically chains into `.github/workflows/update-screenshots.yml` via `workflow_call` immediately after any newly published non-draft release, refreshing all 12 Desktop/Tablet/Mobile × Light/Dark PNGs in `docs/images/screenshots/` and committing with `[skip ci]`.

### Manual Workflow Dispatch, Historical Backfill & Dependabot Scans
- **Manual CI/CD, Image & Release Publish**: Navigate to **Actions** $\rightarrow$ **CI/CD Build, GHCR Publish & GitHub Releases** $\rightarrow$ **Run workflow** to trigger validation, container publishing, or stage a draft release (`draft_release: true`).
- **One-Time Historical Release Backfill**: Navigate to **Actions** $\rightarrow$ **Backfill Historical GitHub Releases** (`.github/workflows/backfill-releases.yml`) $\rightarrow$ **Run workflow**. Leave `dry_run: true` first to inspect the matched historical commits in the Job Summary table, then re-run with `dry_run: false` to publish historical releases chronologically at their true commits.
- **Automated README Screenshots**: Navigate to **Actions** $\rightarrow$ **Update README Screenshots** (`.github/workflows/update-screenshots.yml`) $\rightarrow$ **Run workflow** to refresh screenshots on demand (also chained automatically after `publish-release` in `deploy.yml` and on manual GitHub Release publication). Installs Playwright ephemerally, boots the built app with sample episodes, captures all 12 Desktop/Tablet/Mobile × Light/Dark PNGs into `docs/images/screenshots/`, and commits directly to `main` with `[skip ci]`.
- **On-Demand Dependabot Scan**: To trigger an immediate Dependabot update scan without waiting for the scheduled Monday run:
  1. Go to **Insights** $\rightarrow$ **Dependency graph** $\rightarrow$ **Dependabot** (`/network/updates`).
  2. Click **"Check for updates"** on any package ecosystem (`npm`, `docker`, `github-actions`).
  3. Dependabot will instantly scan the `main` branch and open any grouped PRs immediately.

---

## Gitea Actions CI/CD Pipeline (Self-Hosted / Mirrored)

For mirrored repositories and private homelab Gitea instances, ScribeNode provides an isolated, **non-publishing** Gitea Actions workflow (`.gitea/workflows/ci.yml`) aligned with GitHub Actions:
- **`validate`**: Runs cleanly on Gitea `act_runner` instances (Node.js 26 + npm cache) to verify formatting (`npm run format:check`), TypeScript type safety (`npm run lint`), the complete Vitest test suite (`npm test`), and production bundling (`npm run build`).
- **`verify-release-readiness`**: Mirrors GitHub's release assembly locally in dry-run mode using `scripts/release-notes.mjs --no-docker` and `sha256sum -c SHA256SUMS.txt`—verifying `CHANGELOG.md` extraction, codenames, and starter asset checksums with zero tag pushes, registry logins, or external API calls.
- **`verify-container-build`** *(opt-in via `workflow_dispatch`)*: Builds the Dockerfile locally on runners with Docker enabled (`verify_container: true`) without pushing to any registry and cleans up the temporary image automatically.
- Automatically triggers on pushes and pull requests across both `main` and `master` branches, plus manual `workflow_dispatch`—with zero GitHub-exclusive dependencies (no GHCR publishing, no `gh` CLI, no Dependabot/CodeQL).

### Mirroring GitHub Releases & Assets into Gitea (`.gitea/workflows/sync-releases.yml`)
Because Gitea's native pull mirror syncs Git branches and tags but does not mirror GitHub Release notes or uploaded assets, ScribeNode includes a dedicated Gitea Actions workflow (`.gitea/workflows/sync-releases.yml` backed by `scripts/sync-gitea-releases.mjs`):
- **Automatic Sync on New Releases**: Automatically triggers on `push: tags: ['v*']` whenever a new GitHub release tag mirrors into Gitea, copying the exact release title, markdown notes, and attached assets (`docker-compose.yml`, `.env.example`, `SHA256SUMS.txt`).
- **On-Demand Historical Backfill**: Trigger **Actions** $\rightarrow$ **Sync Releases from GitHub** $\rightarrow$ **Run workflow** with `dry_run: true` to preview missing releases chronologically (`v1.0.0` $\rightarrow$ latest), then run with `dry_run: false` to backfill them all in order.
- **Auth**: Uses the runner's built-in token automatically, with optional `GITEA_RELEASE_TOKEN` (Gitea PAT with `write:repository`) fallback if your Gitea instance restricts Actions writes on pull-mirror repositories.

---

## Changelog & Release History

See [`CHANGELOG.md`](CHANGELOG.md) for the complete version history from `v1.0.0` through `v1.9.0`.

---

## License

Distributed under the MIT License. See `LICENSE` for more information.
