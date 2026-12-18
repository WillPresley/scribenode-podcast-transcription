import "dotenv/config";
import express, { Express } from "express";
import { rateLimit } from "express-rate-limit";
import path from "path";
import fs from "fs";
import os from "os";
import multer from "multer";
import { GoogleGenAI } from "@google/genai";
import {
  cleanEnvString,
  isDisableDefaultItems,
  getBasicAuthCredentials,
  getMaxUploadSizeMB,
  getMaxUploadSizeBytes,
  getAppName,
  getAppShortName,
  getGeminiUserAgent,
  getGoogleGenAIApiVersion,
  isGeminiAnalysisCacheWritesEnabled,
  getAutoGenerateAssets,
  parseAutoGenerateAssets,
  type AnalysisAssetMode,
} from "./config";
import { JobsStorage, TranscribeJob, sampleJobsList } from "./storage";
import {
  getSystemInstruction,
  buildTranscriptionPrompt,
  generateContentWithFallback,
  extractResponseText,
  formatGeminiErrorMessage,
  categorizeModelError,
  formatFallbackReason,
  formatModelDisplayName,
  renameSpeakerInTranscript,
  DEFAULT_TRANSCRIPTION_MODELS,
  DEFAULT_ANALYSIS_MODELS,
  FRONTIER_MODELS,
  DEDICATED_SPEECH_MODELS,
  ALLOWED_SELECTABLE_MODELS,
  GEMINI_CACHE_WRITES_OFF,
  normalizeModelId,
  parseDurationToSeconds,
  getTranscriptionModelsForJob,
  queryAvailableGenAIModels,
  AvailableModelItem,
  ThinkingLevel,
} from "./transcriptionEngine";
import { fetchRssFeed } from "./rss";
import { downloadRemoteAudio } from "./remote";
import { validateUrlForSsrf } from "./ssrf";
import {
  probeAudioDuration,
  probeAudioDurationSync,
  formatDurationSeconds,
  resolveJobDuration,
  resolveJobDurationSync,
} from "./audioDuration";
import {
  createBackupArchive,
  listStoredBackups,
  deleteStoredBackup,
  restoreBackupFromBuffer,
  getBackupsDirectory,
  sanitizeBackupFilename,
  generateBackupFilename,
  resolveSafeBackupPath,
} from "./backup";
import { ModelStatusInfo, ModelErrorDetails } from "../src/types";

export type { ModelStatusInfo };

export interface CreateAppOptions {
  storage?: JobsStorage;
  aiClient?: GoogleGenAI | null;
  env?: NodeJS.ProcessEnv;
  skipVite?: boolean;
  rateLimitMax?: number;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const env = options.env || process.env;
  const storage = options.storage || new JobsStorage();
  storage.initialize(env);

  const modelStatus: ModelStatusInfo = {
    primaryModel: DEFAULT_TRANSCRIPTION_MODELS[0],
    activeModel: DEFAULT_TRANSCRIPTION_MODELS[0],
    fallbackModels: [...DEFAULT_TRANSCRIPTION_MODELS],
    status: "optimal",
    lastTestedTimestamp: Date.now(),
    modelErrors: {},
  };

  const recordModelError = (
    model: string,
    rawError: any,
    friendlyError?: string,
    shortBadge?: string
  ) => {
    if (!modelStatus.modelErrors) {
      modelStatus.modelErrors = {};
    }
    const cat = categorizeModelError(rawError);
    const rawStr =
      typeof rawError === "string" ? rawError : rawError?.message || String(rawError || "");
    modelStatus.modelErrors[model] = {
      rawError: rawStr.slice(0, 200),
      friendlyMessage: friendlyError || cat.friendlyMessage,
      shortBadge: shortBadge || cat.shortBadge,
      category: cat.category,
      timestamp: Date.now(),
    };
  };

  const updateModelStatus = (selectedModel: string, reason?: string) => {
    modelStatus.activeModel = selectedModel;
    modelStatus.lastUsedModel = selectedModel;
    modelStatus.lastTestedTimestamp = Date.now();
    const primaryOrChosen = modelStatus.fallbackModels[0] || modelStatus.primaryModel;
    if (selectedModel !== primaryOrChosen) {
      modelStatus.status = "fallback_active";
      modelStatus.lastFallbackReason =
        reason ||
        `Automated failover active from ${formatModelDisplayName(primaryOrChosen)} to ${formatModelDisplayName(selectedModel)}`;
    } else {
      modelStatus.status = "optimal";
      if (!modelStatus.isCustomSelection) {
        modelStatus.lastFallbackReason = undefined;
      } else if (modelStatus.isDedicatedSpeechSelection) {
        modelStatus.lastFallbackReason = `Dedicated ASR active (${formatModelDisplayName(selectedModel)}): up to 8h audio, word timestamps, noisy/accented speech & 1,000-term glossary biasing. Trade-offs: native speaker diarization is capped at <15 min clips, SMART mode cannot combine with timestamps/diarization, and ScribeNode runs a 2nd LLM pass for Markdown/host formatting (added latency & output tokens).`;
      } else if (modelStatus.isFrontierSelection) {
        modelStatus.lastFallbackReason = `Frontier model prioritized (${formatModelDisplayName(selectedModel)}). High-reasoning deep analysis enabled; automatic fallback to Gemini Helium cascade if unavailable.`;
      } else {
        modelStatus.lastFallbackReason = `Custom selection: ${formatModelDisplayName(selectedModel)} prioritized first with automatic fallback cascade.`;
      }
      // If primary/chosen model succeeded, clear any recorded error on it
      if (modelStatus.modelErrors?.[selectedModel]) {
        delete modelStatus.modelErrors[selectedModel];
      }
    }
  };

  const app = express();
  app.set("trust proxy", 1);

  // Rate Limiting Protection (DoS & Resource Exhaustion Defense)
  const baseWindowMs = 15 * 60 * 1000;
  const isTest = env.NODE_ENV === "test";
  const defaultRateLimitMax = options.rateLimitMax ?? (isTest ? 10000 : 1000);

  const apiLimiter = rateLimit({
    windowMs: baseWindowMs,
    limit: defaultRateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    message: { error: "Too many requests from this IP, please try again after 15 minutes." },
  });

  const uploadLimiter = rateLimit({
    windowMs: baseWindowMs,
    limit: isTest ? 1000 : 100,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    message: {
      error: "Upload rate limit exceeded. Please wait a few moments before uploading more files.",
    },
  });

  const audioStreamLimiter = rateLimit({
    windowMs: baseWindowMs,
    limit: isTest ? 10000 : 1500,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    message: { error: "Audio streaming rate limit exceeded. Please try again later." },
  });

  const jobActionLimiter = rateLimit({
    windowMs: baseWindowMs,
    limit: isTest ? 2000 : 300,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    message: { error: "Job action rate limit exceeded. Please try again later." },
  });

  const retranscribeLimiter = rateLimit({
    windowMs: baseWindowMs,
    limit: isTest ? 1000 : 100,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    message: { error: "Retranscription rate limit exceeded. Please try again later." },
  });

  const maxUploadSizeMB = getMaxUploadSizeMB(env);
  const maxUploadSizeBytes = getMaxUploadSizeBytes(env);

  const upload = multer({
    dest: os.tmpdir(),
    limits: {
      fileSize: maxUploadSizeBytes,
    },
  });

  const backupLimiter = rateLimit({
    windowMs: baseWindowMs,
    limit: isTest ? 1000 : 100,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    message: { error: "Backup action rate limit exceeded. Please try again later." },
  });

  const backupUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxUploadSizeBytes,
    },
  });

  let aiInstance: GoogleGenAI | null = options.aiClient ?? null;

  function getAIClient(): GoogleGenAI {
    if (!aiInstance) {
      const apiKey = env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error(
          "GEMINI_API_KEY is not configured on the server. Please check your API keys in Settings."
        );
      }
      aiInstance = new GoogleGenAI({
        apiKey: apiKey,
        apiVersion: getGoogleGenAIApiVersion(env),
        httpOptions: {
          headers: {
            "User-Agent": getGeminiUserAgent(env),
          },
        },
      });
    }
    return aiInstance;
  }

  function tryGetAIClient(): GoogleGenAI | null {
    if (options.aiClient) return options.aiClient;
    try {
      return getAIClient();
    } catch {
      return null;
    }
  }

  // Parse json and urlencoded payloads
  app.use(express.json({ limit: "10mb" }));

  // Unauthenticated Health Probe Endpoint
  app.get(["/api/health", "/healthz", "/health"], (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Apply general API rate limiting to all /api endpoints after health check
  app.use("/api", apiLimiter);

  // Optional HTTP Basic Auth for private deployment
  const authState = getBasicAuthCredentials(env);

  if (authState.enabled) {
    app.use((req, res, next) => {
      const authHeader = req.headers.authorization;
      if (authHeader && typeof authHeader === "string") {
        const trimmed = authHeader.trim();
        // Safe prefix check without polynomial regular expression backtracking
        if (trimmed.length < 4096 && trimmed.toLowerCase().startsWith("basic ")) {
          const base64Credentials = trimmed.slice(6).trim();
          if (base64Credentials) {
            try {
              const credentials = Buffer.from(base64Credentials, "base64").toString("utf-8");
              const colonIndex = credentials.indexOf(":");
              if (colonIndex !== -1) {
                const reqUser = credentials.slice(0, colonIndex);
                const reqPass = credentials.slice(colonIndex + 1);
                if (reqUser === authState.user && reqPass === authState.pass) {
                  return next();
                }
              }
            } catch {}
          }
        }
      }
      res.setHeader("WWW-Authenticate", 'Basic realm="Private Audio Transcriber App"');
      return res.status(401).send("Unauthorized: Password required.");
    });
  }

  // API Routes
  app.get("/api/config", (req, res) => {
    const appTitle = env.APP_TITLE || env.APP_NAME || "ScribeNode – Transcription Engine";
    const appName = getAppName(env);
    const appShortName = getAppShortName(env);
    res.json({
      appTitle,
      appName,
      appShortName,
      basicAuthEnabled: authState.enabled,
      disableDefaultItems: isDisableDefaultItems(env),
      hasGeminiKey: Boolean(cleanEnvString(env.GEMINI_API_KEY)),
      geminiAnalysisCacheWrites: isGeminiAnalysisCacheWritesEnabled(env),
      defaultAutoGenerateAssets: getAutoGenerateAssets(env),
      modelStatus,
      maxUploadSizeMB,
    });
  });

  // Dynamic PWA Web App Manifest (honors APP_NAME, APP_TITLE, APP_SHORT_NAME from environment or docker-compose)
  app.get(["/manifest.webmanifest", "/manifest.json"], (req, res) => {
    const distManifestPath = path.join(process.cwd(), "dist", "manifest.webmanifest");
    let manifestBase: any = {};
    if (fs.existsSync(distManifestPath)) {
      try {
        manifestBase = JSON.parse(fs.readFileSync(distManifestPath, "utf-8"));
      } catch {}
    }

    const appName = getAppName(env);
    const appShortName = getAppShortName(env);

    const manifest = {
      description:
        "High-fidelity audio transcription, speaker diarization, and multimodal speech intelligence engine powered by Gemini.",
      theme_color: "#0f172a",
      background_color: "#0f172a",
      display: "standalone",
      orientation: "any",
      scope: "/",
      start_url: "/",
      categories: ["productivity", "utilities", "audio", "business"],
      icons: manifestBase?.icons || [
        {
          src: "/pwa-192x192.png",
          sizes: "192x192",
          type: "image/png",
        },
        {
          src: "/pwa-512x512.png",
          sizes: "512x512",
          type: "image/png",
        },
        {
          src: "/pwa-maskable-512x512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
        {
          src: "/pwa-icon.svg",
          sizes: "512x512",
          type: "image/svg+xml",
          purpose: "any",
        },
      ],
      ...manifestBase,
      name: appName,
      short_name: appShortName,
    };

    res.setHeader("Content-Type", "application/manifest+json");
    res.json(manifest);
  });

  app.get("/api/models/available", async (req, res) => {
    try {
      const client = tryGetAIClient();
      if (!client) {
        return res.json({
          models: ALLOWED_SELECTABLE_MODELS.map((m) => ({
            name: m,
            rawName: `models/${m}`,
            displayName: formatModelDisplayName(m),
            supportedActions: ["generateContent"],
            isConfiguredInCascade: DEFAULT_TRANSCRIPTION_MODELS.includes(m),
            isFrontier: FRONTIER_MODELS.includes(m),
            isDedicatedSpeech: DEDICATED_SPEECH_MODELS.includes(m),
          })),
          configuredCascade: [...DEFAULT_TRANSCRIPTION_MODELS],
          timestamp: Date.now(),
          source: "fallback_static",
        });
      }

      const result = await queryAvailableGenAIModels(client);
      modelStatus.availableLiveModels = result.models;
      modelStatus.liveModelsVerifiedAt = result.timestamp;
      return res.json({
        ...result,
        source: "live_genai_api",
      });
    } catch (err: any) {
      console.warn("Error querying available GenAI models:", err);
      return res.json({
        models: ALLOWED_SELECTABLE_MODELS.map((m) => ({
          name: m,
          rawName: `models/${m}`,
          displayName: formatModelDisplayName(m),
          supportedActions: ["generateContent"],
          isConfiguredInCascade: DEFAULT_TRANSCRIPTION_MODELS.includes(m),
          isFrontier: FRONTIER_MODELS.includes(m),
          isDedicatedSpeech: DEDICATED_SPEECH_MODELS.includes(m),
        })),
        configuredCascade: [...DEFAULT_TRANSCRIPTION_MODELS],
        timestamp: Date.now(),
        source: "error_fallback",
      });
    }
  });

  app.get("/api/model-status", async (req, res) => {
    const shouldRefreshLive = req.query.refresh === "true" || req.query.verify === "true";
    if (shouldRefreshLive && !modelStatus.availableLiveModels) {
      try {
        const client = tryGetAIClient();
        if (client) {
          const result = await queryAvailableGenAIModels(client);
          modelStatus.availableLiveModels = result.models;
          modelStatus.liveModelsVerifiedAt = result.timestamp;
        }
      } catch (err) {
        console.warn("Could not refresh live models in /api/model-status:", err);
      }
    }
    res.json(modelStatus);
  });

  app.post("/api/model-status", (req, res) => {
    const { model, reset } = req.body || {};

    if (reset) {
      modelStatus.activeModel = DEFAULT_TRANSCRIPTION_MODELS[0];
      modelStatus.fallbackModels = [...DEFAULT_TRANSCRIPTION_MODELS];
      modelStatus.status = "optimal";
      modelStatus.lastFallbackReason = undefined;
      modelStatus.isCustomSelection = false;
      modelStatus.isFrontierSelection = false;
      modelStatus.isDedicatedSpeechSelection = false;
      return res.json({ success: true, modelStatus });
    }

    if (typeof model === "string" && model.trim()) {
      const targetModel = normalizeModelId(model.trim());
      if (!ALLOWED_SELECTABLE_MODELS.includes(targetModel)) {
        return res.status(400).json({
          error: `Unknown model: "${targetModel}". Allowed models: ${ALLOWED_SELECTABLE_MODELS.join(", ")}`,
        });
      }

      const isFrontier = FRONTIER_MODELS.includes(targetModel);
      const isDedicatedSpeech = DEDICATED_SPEECH_MODELS.includes(targetModel);
      modelStatus.activeModel = targetModel;
      modelStatus.fallbackModels = [
        targetModel,
        ...DEFAULT_TRANSCRIPTION_MODELS.filter((m) => m !== targetModel),
      ];

      const isDefault = targetModel === DEFAULT_TRANSCRIPTION_MODELS[0];
      modelStatus.isCustomSelection = !isDefault;
      modelStatus.isFrontierSelection = isFrontier;
      modelStatus.isDedicatedSpeechSelection = isDedicatedSpeech;
      modelStatus.status = "optimal";
      modelStatus.lastFallbackReason = isDefault
        ? undefined
        : isDedicatedSpeech
          ? `Dedicated ASR active (${formatModelDisplayName(targetModel)}): up to 8h audio, word timestamps, noisy/accented speech & 1,000-term glossary biasing. Trade-offs: native speaker diarization is capped at <15 min clips, SMART mode cannot combine with timestamps/diarization, and ScribeNode runs a 2nd LLM pass for Markdown/host formatting (added latency & output tokens).`
          : isFrontier
            ? `Frontier model prioritized (${formatModelDisplayName(targetModel)}). High-reasoning deep analysis enabled; automatic fallback to Gemini Helium cascade if unavailable.`
            : `Custom selection: ${formatModelDisplayName(targetModel)} prioritized first with automatic fallback cascade.`;

      return res.json({ success: true, modelStatus });
    }

    return res
      .status(400)
      .json({ error: "Please provide a valid 'model' string or 'reset: true'." });
  });

  const safeTempDir = path.resolve(os.tmpdir()) + path.sep;
  const safeUploadsDir = path.resolve(storage.uploadsDir) + path.sep;

  function getSafeAudioPath(filePath: string | undefined | null): string | null {
    if (!filePath || typeof filePath !== "string" || filePath.includes("\0")) {
      return null;
    }
    const baseName = path.basename(filePath);
    if (
      !baseName ||
      baseName === "." ||
      baseName === ".." ||
      baseName.includes("/") ||
      baseName.includes("\\")
    ) {
      return null;
    }
    const inUploads = filePath.startsWith(safeUploadsDir);
    const targetDir = inUploads ? safeUploadsDir : safeTempDir;
    const safePath = path.resolve(targetDir, baseName);
    const rel = path.relative(targetDir, safePath);
    if (rel.startsWith("..") || path.isAbsolute(rel)) {
      return null;
    }
    return safePath;
  }

  function safeUnlinkPath(filePath: string | undefined | null): void {
    const safePath = getSafeAudioPath(filePath);
    if (!safePath) {
      return;
    }
    try {
      if (fs.existsSync(safePath)) {
        fs.unlinkSync(safePath);
      }
    } catch {}
  }

  const ANALYSIS_SYSTEM_INSTRUCTION =
    "You are a professional content marketing and podcast assistant. Your goal is to analyze transcripts and generate high-quality, engaging promotional material, clear documentation, and listener sharing drafts.";

  const ANALYSIS_PROMPTS: Record<AnalysisAssetMode, string> = {
    summary:
      "Generate a concise executive summary and overview of the following podcast transcript. Use clear sections, bullet points, and highlight the main topic discussed.",
    key_takeaways:
      "Extract the top 5-10 actionable key takeaways, lessons, or insights from the following podcast transcript. Make them concise and highly valuable.",
    chapters:
      "Analyze the following transcript and break it down into logical sequential chapters/topics with timestamps (e.g., [12:34] Introduction, [15:45] Main Discussion Point, etc.) and a 1-sentence description for each chapter.",
    social_media:
      "Based on this podcast transcript, generate a set of short, highly concise, objective, and non-personal listener sharing drafts for Facebook, Threads, Mastodon, or Bluesky. Write them from the perspective of an appreciative listener sharing an interesting episode they enjoyed with their followers. Focus on summarizing the core topic or an interesting takeaway. Do not make it look like self-promotion or host-written copy. Keep it short, engaging, and readable.",
    deep_synthesis:
      "Conduct an exhaustive, high-level frontier synthesis of this podcast transcript. Identify core theses, subtle subtexts, underlying assumptions, counter-arguments, non-obvious intersections between topics, and practical strategic implications. Structure with analytical depth, rigorous synthesis, and clear thematic hierarchy.",
  };

  async function runAnalysisForJob(
    job: TranscribeJob,
    mode: AnalysisAssetMode
  ): Promise<{ result: string; modelUsed: string }> {
    const prompt = ANALYSIS_PROMPTS[mode];
    const modelsToTry =
      mode === "deep_synthesis"
        ? [...FRONTIER_MODELS, ...DEFAULT_ANALYSIS_MODELS]
        : DEFAULT_ANALYSIS_MODELS;

    // Smart Gemini Helium / Gemini 4 prompt caching policy:
    // - deep_synthesis runs on a separate higher-priced Frontier model (gemini-4-carbon / gemini-4-neon) once per episode -> opt out of 1.25x cache writes
    //   (note: RequestCacheControlMode.OFF still allows 0.05x cached-read lookups if falling back to gemini-helium / gemini-4-hydrogen)
    // - Standard 4 tabs share the identical systemInstruction + Podcast Transcript prefix on gemini-helium ->
    //   keep caching enabled by default (35%-65% savings across 2-4 tabs within 5m TTL), unless GEMINI_ANALYSIS_CACHE_WRITES=false.
    const disableAnalysisCacheWrites =
      mode === "deep_synthesis" || !isGeminiAnalysisCacheWritesEnabled(env);

    const {
      response,
      model,
      text: generatedAnalysis,
    } = await generateContentWithFallback({
      aiClient: getAIClient(),
      modelsToTry,
      maxRetries: 1,
      initialDelayMs: 300,
      timeoutMs: 30000,
      contents: [{ text: `Podcast Transcript:\n\n${job.transcript}` }, { text: prompt }],
      config: {
        systemInstruction: ANALYSIS_SYSTEM_INSTRUCTION,
        ...(mode === "deep_synthesis"
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.XHIGH } }
          : {}),
        ...(disableAnalysisCacheWrites ? { cacheControl: GEMINI_CACHE_WRITES_OFF } : {}),
      },
      onModelSelected: (selectedModel) => {
        updateModelStatus(selectedModel);
      },
      onModelError: (failedModel, rawError, friendlyError, shortBadge) => {
        recordModelError(failedModel, rawError, friendlyError, shortBadge);
      },
      onFallbackTransition: (fromModel, toModel, reason, friendlyReason) => {
        console.warn(
          `[Failover] Analysis model failover: ${fromModel} -> ${toModel}. Reason: ${friendlyReason || reason}`
        );
        updateModelStatus(
          toModel,
          friendlyReason || `Failover from ${fromModel}: ${reason.slice(0, 80)}`
        );
      },
    });

    const text = generatedAnalysis || extractResponseText(response);

    if (mode === "summary") job.summary = text;
    else if (mode === "key_takeaways") job.key_takeaways = text;
    else if (mode === "chapters") job.chapters = text;
    else if (mode === "social_media") job.social_media = text;
    else if (mode === "deep_synthesis") {
      job.deep_synthesis = text;
      job.deep_synthesis_model = model;
    }

    storage.set(job.id, job);
    storage.saveToDisk();

    return { result: text, modelUsed: model };
  }

  async function processTranscriptionJob(
    jobId: string,
    tempFilePath: string,
    mimeType: string,
    promptStyle: string,
    customPrompt?: string,
    customVocabulary?: string[] | string,
    autoGenerateAssets?: AnalysisAssetMode[]
  ) {
    const safeTempPath = getSafeAudioPath(tempFilePath);
    if (!safeTempPath) {
      console.error(
        "[Job %s] Security error: tempFilePath outside allowed directories:",
        jobId,
        tempFilePath
      );
      return;
    }

    const job = storage.get(jobId);
    if (!job) {
      safeUnlinkPath(safeTempPath);
      return;
    }

    try {
      job.status = "processing_audio";
      job.progress = 20;
      storage.set(jobId, job);

      const uploadResult = await getAIClient().files.upload({
        file: safeTempPath,
        config: {
          mimeType: mimeType || "audio/mp3",
        },
      });

      const remoteFileName = uploadResult.name;
      if (!remoteFileName) {
        throw new Error("Upload failed: remote file name missing.");
      }

      safeUnlinkPath(safeTempPath);

      job.progress = 40;
      storage.set(jobId, job);

      let file = await getAIClient().files.get({ name: remoteFileName });
      let attempts = 0;
      const maxAttempts = 150;

      while (file.state === "PROCESSING" && attempts < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        file = await getAIClient().files.get({ name: remoteFileName });
        attempts++;
        job.progress = Math.min(40 + attempts * 2, 65);
        storage.set(jobId, job);
      }

      if (file.state === "FAILED") {
        throw new Error("Gemini file processing failed.");
      }

      if (file.state !== "ACTIVE") {
        throw new Error("File processing timed out or entered an unexpected state.");
      }

      job.status = "transcribing";
      job.progress = 75;
      storage.set(jobId, job);

      const transcriptionModelsToTry =
        modelStatus.fallbackModels && modelStatus.fallbackModels.length > 0
          ? modelStatus.fallbackModels
          : getTranscriptionModelsForJob(job.duration);

      const audioTitle = job.filename
        ? job.filename.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ")
        : undefined;

      const vocabList = customVocabulary
        ? Array.isArray(customVocabulary)
          ? customVocabulary
          : customVocabulary
              .split(/[,;\n]+/)
              .map((s) => s.trim())
              .filter(Boolean)
        : undefined;

      const {
        response,
        model,
        text: generatedTranscript,
      } = await generateContentWithFallback({
        aiClient: getAIClient(),
        modelsToTry: transcriptionModelsToTry,
        promptStyle,
        customPrompt,
        customVocabulary: vocabList,
        audioTitle,
        audioDurationSeconds: parseDurationToSeconds(job.duration),
        fileUri: file.uri,
        mimeType: file.mimeType,
        onModelSelected: (selectedModel) => {
          job.modelUsed = selectedModel;
          storage.set(jobId, job);
          updateModelStatus(selectedModel);
        },
        onModelError: (failedModel, rawError, friendlyError, shortBadge) => {
          recordModelError(failedModel, rawError, friendlyError, shortBadge);
        },
        onFallbackTransition: (fromModel, toModel, reason, friendlyReason) => {
          console.warn(
            `[Failover] Transcription model failover: ${fromModel} -> ${toModel}. Reason: ${friendlyReason || reason}`
          );
          updateModelStatus(
            toModel,
            friendlyReason || `Failover from ${fromModel}: ${reason.slice(0, 80)}`
          );
        },
      });

      const transcript =
        generatedTranscript || extractResponseText(response, promptStyle, audioTitle);
      if (!transcript || !transcript.trim()) {
        throw new Error("Received empty response from transcription model.");
      }

      job.transcript = transcript;
      job.modelUsed = model;

      // Ensure duration is accurately populated from audio probe or transcript timestamps
      if (!job.duration || job.duration === "--:--" || job.duration.trim() === "") {
        try {
          const resolved = await resolveJobDuration(job);
          if (resolved && resolved !== "--:--") {
            job.duration = resolved;
          }
        } catch {}
      }

      try {
        await getAIClient().files.delete({ name: remoteFileName });
      } catch {}

      const assetsToGenerate =
        autoGenerateAssets !== undefined
          ? parseAutoGenerateAssets(autoGenerateAssets, [])
          : getAutoGenerateAssets(env);

      if (assetsToGenerate.length === 0) {
        job.status = "completed";
        job.progress = 100;
        storage.set(jobId, job);
        storage.saveToDisk();
        return;
      }

      // Transcript-first durability: immediately persist the finished transcript and enter
      // `generating_assets` so the user can read/play audio while sequential insights populate.
      // Running sequentially ("prime-then-run") warms Gemini Helium's 5-minute prefix cache on Call 1
      // (1.25x) so all subsequent standard assets immediately hit the 95% cached-read discount (0.05x).
      job.status = "generating_assets";
      job.progress = 85;
      job.autoGenerateAssets = assetsToGenerate;
      job.autoAssetsProgress = {
        current: assetsToGenerate[0],
        completed: [],
        failed: {},
        total: assetsToGenerate.length,
      };
      storage.set(jobId, job);
      storage.saveToDisk();

      for (let i = 0; i < assetsToGenerate.length; i++) {
        const currentJob = storage.get(jobId);
        if (!currentJob) {
          return;
        }
        const assetMode = assetsToGenerate[i];
        currentJob.autoAssetsProgress = {
          current: assetMode,
          completed: [...(currentJob.autoAssetsProgress?.completed || [])],
          failed: { ...(currentJob.autoAssetsProgress?.failed || {}) },
          total: assetsToGenerate.length,
        };
        currentJob.progress = Math.min(85 + Math.floor((i / assetsToGenerate.length) * 14), 98);
        storage.set(jobId, currentJob);

        try {
          await runAnalysisForJob(currentJob, assetMode);
          currentJob.autoAssetsProgress.completed.push(assetMode);
          delete currentJob.autoAssetsProgress.failed[assetMode];
        } catch (assetErr: any) {
          // Non-fatal: preserve the completed transcript and any other succeeded assets
          const friendlyMsg = assetErr?.friendlyMessage || formatGeminiErrorMessage(assetErr);
          console.warn(
            "[Job %s] Non-fatal auto-asset generation error (%s): %s",
            jobId,
            assetMode,
            friendlyMsg
          );
          currentJob.autoAssetsProgress.failed[assetMode] = friendlyMsg;
        }

        storage.set(jobId, currentJob);
        storage.saveToDisk();
      }

      const finalJob = storage.get(jobId);
      if (finalJob) {
        finalJob.status = "completed";
        finalJob.progress = 100;
        if (finalJob.autoAssetsProgress) {
          finalJob.autoAssetsProgress.current = undefined;
        }
        storage.set(jobId, finalJob);
        storage.saveToDisk();
      }
    } catch (err: any) {
      console.error("[Job %s] Error:", jobId, err);
      job.status = "failed";
      job.error = formatGeminiErrorMessage(err);
      storage.set(jobId, job);
      storage.saveToDisk();

      const categorized = categorizeModelError(err);
      if (categorized.category === "high_demand") {
        modelStatus.status = "degraded";
        modelStatus.lastFallbackReason =
          "All AI models are currently experiencing high demand. Please try again later.";
      }

      safeUnlinkPath(safeTempPath);
    }
  }

  // RSS Feed Preview Endpoint
  app.post("/api/rss/preview", async (req, res) => {
    try {
      const { feedUrl } = req.body;
      if (!feedUrl || typeof feedUrl !== "string" || !feedUrl.trim()) {
        return res.status(400).json({ error: "Please provide a valid podcast RSS feed URL." });
      }
      await validateUrlForSsrf(feedUrl.trim());
      const feed = await fetchRssFeed(feedUrl.trim());
      res.json({ feed });
    } catch (err: any) {
      console.error("[RSS Preview Error]:", err);
      res.status(400).json({ error: err.message || "Failed to load podcast RSS feed." });
    }
  });

  // Remote Audio / Podcast Episode Transcription Endpoint
  app.post("/api/transcribe-remote", async (req, res) => {
    try {
      if (!env.GEMINI_API_KEY) {
        return res.status(500).json({ error: "GEMINI_API_KEY is not configured on the server." });
      }

      const {
        url,
        audioUrl,
        filename,
        promptStyle,
        customPrompt,
        duration,
        glossary,
        feedTitle,
        episodeTitle,
        autoGenerateAssets,
      } = req.body;
      const resolvedAutoAssets =
        autoGenerateAssets !== undefined
          ? parseAutoGenerateAssets(autoGenerateAssets, [])
          : getAutoGenerateAssets(env);
      const targetUrl =
        (typeof url === "string" && url.trim()) ||
        (typeof audioUrl === "string" && audioUrl.trim()) ||
        "";
      if (!targetUrl) {
        return res.status(400).json({ error: "Please provide a valid audio or episode URL." });
      }

      try {
        await validateUrlForSsrf(targetUrl);
      } catch (validationErr: any) {
        return res.status(400).json({ error: validationErr.message || "Invalid audio URL." });
      }

      const jobId = Math.random().toString(36).substring(2, 15);
      const localFilePath = path.join(storage.uploadsDir, `${jobId}.audio`);

      const displayName =
        episodeTitle ||
        filename ||
        targetUrl.split("/").pop()?.split("?")[0] ||
        "remote-podcast-audio.mp3";

      const job: TranscribeJob = {
        id: jobId,
        filename: displayName,
        fileSize: 0,
        status: "uploading",
        progress: 5,
        createdAt: Date.now(),
        localFilePath,
        mimeType: "audio/mpeg",
        modelUsed: modelStatus.activeModel || DEFAULT_TRANSCRIPTION_MODELS[0],
        duration: duration || "--:--",
        glossary: glossary || undefined,
        sourceType: feedTitle ? "rss" : "url",
        sourceUrl: targetUrl,
        feedTitle: feedTitle || undefined,
        episodeTitle: episodeTitle || undefined,
        autoGenerateAssets: resolvedAutoAssets,
      };

      storage.set(jobId, job);
      storage.saveToDisk();

      res.json({ jobId });

      // Asynchronously download and process audio
      (async () => {
        try {
          const downloadResult = await downloadRemoteAudio({
            url: targetUrl,
            destPath: localFilePath,
            customFilename: displayName,
            maxSizeBytes: maxUploadSizeBytes,
          });

          const currentJob = storage.get(jobId);
          if (!currentJob) return;

          currentJob.fileSize = downloadResult.fileSize;
          currentJob.mimeType = downloadResult.mimeType;
          currentJob.filename = downloadResult.filename || displayName;
          if (downloadResult.duration && downloadResult.duration !== "--:--") {
            currentJob.duration = downloadResult.duration;
          }
          currentJob.progress = 15;
          storage.set(jobId, currentJob);
          storage.saveToDisk();

          const tempProcessPath = path.join(os.tmpdir(), `scribenode-${jobId}-process.audio`);
          fs.copyFileSync(localFilePath, tempProcessPath);

          processTranscriptionJob(
            jobId,
            tempProcessPath,
            downloadResult.mimeType,
            promptStyle || "combined",
            customPrompt,
            glossary,
            resolvedAutoAssets
          );
        } catch (dlErr: any) {
          console.error("[Remote Audio Download Error for Job %s]:", jobId, dlErr);
          const currentJob = storage.get(jobId);
          if (currentJob) {
            currentJob.status = "failed";
            currentJob.error = dlErr.message || "Failed to download remote audio file.";
            storage.set(jobId, currentJob);
            storage.saveToDisk();
          }
        }
      })();
    } catch (err: any) {
      console.error("[Transcribe Remote Error]:", err);
      res
        .status(500)
        .json({ error: err.message || "Failed to initiate remote audio transcription." });
    }
  });

  app.post(
    "/api/transcribe",
    uploadLimiter,
    (req, res, next) => {
      upload.single("file")(req, res, (err: any) => {
        if (err) {
          if (err.code === "LIMIT_FILE_SIZE" || err.message?.includes("File too large")) {
            return res.status(413).json({
              error: `File exceeds maximum allowed upload size of ${maxUploadSizeMB}MB. Configure MAX_UPLOAD_SIZE_MB in your environment to increase this limit.`,
              code: "LIMIT_FILE_SIZE",
              maxUploadSizeMB,
            });
          }
          return res.status(400).json({
            error: err.message || "Failed to process audio file upload.",
          });
        }
        next();
      });
    },
    async (req, res) => {
      const rawUploadedPath = req.file?.path;
      const safeUploadPath = getSafeAudioPath(rawUploadedPath);

      try {
        if (!env.GEMINI_API_KEY) {
          if (safeUploadPath) {
            safeUnlinkPath(safeUploadPath);
          }
          return res.status(500).json({ error: "GEMINI_API_KEY is not configured on the server." });
        }

        if (!req.file || !safeUploadPath || !safeUploadPath.startsWith(safeTempDir)) {
          if (safeUploadPath) {
            safeUnlinkPath(safeUploadPath);
          }
          return res.status(400).json({ error: "Please upload an audio file." });
        }

        if (req.file.size > maxUploadSizeBytes) {
          safeUnlinkPath(safeUploadPath);
          return res.status(413).json({
            error: `File exceeds maximum allowed upload size of ${maxUploadSizeMB}MB. Configure MAX_UPLOAD_SIZE_MB in your environment to increase this limit.`,
            code: "LIMIT_FILE_SIZE",
            maxUploadSizeMB,
          });
        }

        const { promptStyle, customPrompt, duration, glossary, autoGenerateAssets } = req.body;
        const resolvedAutoAssets =
          autoGenerateAssets !== undefined
            ? parseAutoGenerateAssets(autoGenerateAssets, [])
            : getAutoGenerateAssets(env);
        const jobId = Math.random().toString(36).substring(2, 15);

        const localFilePath = path.join(storage.uploadsDir, `${jobId}.audio`);
        try {
          fs.copyFileSync(safeUploadPath, localFilePath);
        } catch (err) {
          console.error("[API] Failed to copy file to persistent uploads directory:", err);
        }

        let resolvedDuration =
          typeof duration === "string" && duration.trim() && duration !== "--:--"
            ? duration.trim()
            : "--:--";
        if (resolvedDuration === "--:--") {
          try {
            const probed = probeAudioDurationSync(safeUploadPath);
            if (probed && probed > 0) {
              resolvedDuration = formatDurationSeconds(probed);
            }
          } catch {}
        }

        const job: TranscribeJob = {
          id: jobId,
          filename: req.file.originalname,
          fileSize: req.file.size,
          status: "uploading",
          progress: 10,
          createdAt: Date.now(),
          localFilePath,
          mimeType: req.file.mimetype,
          modelUsed: modelStatus.activeModel || DEFAULT_TRANSCRIPTION_MODELS[0],
          duration: resolvedDuration,
          glossary: glossary || undefined,
          sourceType: "upload",
          autoGenerateAssets: resolvedAutoAssets,
        };

        storage.set(jobId, job);
        storage.saveToDisk();

        processTranscriptionJob(
          jobId,
          safeUploadPath,
          req.file.mimetype,
          promptStyle,
          customPrompt,
          glossary,
          resolvedAutoAssets
        );

        res.json({ jobId });
      } catch (err: any) {
        if (safeUploadPath) {
          safeUnlinkPath(safeUploadPath);
        }
        res.status(500).json({ error: err.message || "Failed to start transcription job" });
      }
    }
  );

  const enrichJobWithAudioStatus = (job: TranscribeJob): TranscribeJob => {
    const hasAudio = Boolean(job.localFilePath && fs.existsSync(job.localFilePath));
    let duration = job.duration;
    if (!duration || duration === "--:--" || duration.trim() === "") {
      const resolved = resolveJobDurationSync(job);
      if (resolved && resolved !== "--:--") {
        duration = resolved;
        job.duration = resolved;
        storage.set(job.id, job);
      }
    }
    return { ...job, duration: duration || "--:--", hasAudioFile: hasAudio };
  };

  app.get("/api/jobs", (req, res) => {
    const allJobs = storage
      .values()
      .map(enrichJobWithAudioStatus)
      .sort((a, b) => b.createdAt - a.createdAt);
    res.json(allJobs);
  });

  app.get("/api/jobs/:id", (req, res) => {
    const job = storage.get(req.params.id);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }
    res.json(enrichJobWithAudioStatus(job));
  });

  app.get("/api/jobs/:id/audio", audioStreamLimiter, (req, res) => {
    const jobId = String(req.params.id);
    const job = storage.get(jobId);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }

    if (
      !job.localFilePath ||
      !fs.existsSync(job.localFilePath) ||
      !storage.isPathWithinUploads(job.localFilePath)
    ) {
      return res.status(404).json({ error: "Audio file not available on disk" });
    }

    const filePath = job.localFilePath;
    try {
      const stat = fs.statSync(filePath);
      const fileSize = stat.size;
      const range = req.headers.range;

      // Determine mime type
      let mimeType = job.mimeType || "audio/mpeg";
      if (!job.mimeType) {
        const ext = path.extname(job.filename).toLowerCase();
        if (ext === ".wav") mimeType = "audio/wav";
        else if (ext === ".m4a" || ext === ".mp4") mimeType = "audio/mp4";
        else if (ext === ".ogg") mimeType = "audio/ogg";
        else if (ext === ".flac") mimeType = "audio/flac";
        else if (ext === ".aac") mimeType = "audio/aac";
      }

      if (range) {
        const parts = range.replace(/bytes=/, "").split("-");
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

        if (start >= fileSize || end >= fileSize) {
          res.status(416).setHeader("Content-Range", `bytes */${fileSize}`);
          return res.end();
        }

        const chunkSize = end - start + 1;
        const fileStream = fs.createReadStream(filePath, { start, end });
        res.writeHead(206, {
          "Content-Range": `bytes ${start}-${end}/${fileSize}`,
          "Accept-Ranges": "bytes",
          "Content-Length": chunkSize,
          "Content-Type": mimeType,
        });
        fileStream.pipe(res);
      } else {
        res.writeHead(200, {
          "Content-Length": fileSize,
          "Accept-Ranges": "bytes",
          "Content-Type": mimeType,
        });
        fs.createReadStream(filePath).pipe(res);
      }
    } catch (err: any) {
      console.error("[API] Failed to stream audio for job %s:", jobId, err);
      res.status(500).json({ error: "Failed to stream audio file" });
    }
  });

  app.delete("/api/jobs/:id", jobActionLimiter, (req, res) => {
    const jobId = String(req.params.id);
    const job = storage.get(jobId);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }

    if (job.localFilePath && storage.isPathWithinUploads(job.localFilePath)) {
      try {
        if (fs.existsSync(job.localFilePath)) {
          fs.unlinkSync(job.localFilePath);
        }
      } catch {}
    }

    storage.delete(jobId);
    storage.saveToDisk();
    storage.cleanOrphanedAndTempFiles();
    res.json({ success: true, message: `Job ${jobId} deleted successfully` });
  });

  app.post("/api/jobs/:id/retranscribe", retranscribeLimiter, async (req, res) => {
    try {
      const parentJobId = String(req.params.id);
      const parentJob = storage.get(parentJobId);
      if (!parentJob) {
        return res.status(404).json({ error: "Original job not found" });
      }

      const { promptStyle, customPrompt, autoGenerateAssets } = req.body;
      const resolvedAutoAssets =
        autoGenerateAssets !== undefined
          ? parseAutoGenerateAssets(autoGenerateAssets, [])
          : getAutoGenerateAssets(env);
      const jobId = Math.random().toString(36).substring(2, 15);

      // Handle sample jobs mock simulation
      if (parentJobId.startsWith("sample-")) {
        let simulatedTranscript = parentJob.transcript || "";

        if (promptStyle === "clean") {
          simulatedTranscript = simulatedTranscript
            .replace(/\[\d{2}:\d{2}\] SPEAKER [A-Z]:\s*/g, "")
            .replace(/\[\d{2}:\d{2}:\d{2}\] SPEAKER [A-Z]:\s*/g, "")
            .replace(/SPEAKER [A-Z]:\s*/g, "");
        } else if (promptStyle === "timestamped") {
          simulatedTranscript = simulatedTranscript.replace(/SPEAKER [A-Z]:\s*/g, "");
        } else if (promptStyle === "verbatim") {
          simulatedTranscript = simulatedTranscript
            .replace(/Welcome/g, "Um, welcome")
            .replace(/Thanks/g, "Uh, thanks")
            .replace(/It's/g, "It's, like,");
        } else if (promptStyle === "combined") {
          simulatedTranscript = parentJob.transcript || "";
        } else if (promptStyle === "custom") {
          simulatedTranscript = `[Custom Processed Version based on prompt: "${customPrompt}"]\n\n${parentJob.transcript}`;
        }

        const newJob: TranscribeJob = {
          id: jobId,
          filename: `${promptStyle === "custom" ? "Custom" : promptStyle.charAt(0).toUpperCase() + promptStyle.slice(1)} - ${parentJob.filename}`,
          fileSize: parentJob.fileSize,
          status: "completed",
          progress: 100,
          createdAt: Date.now(),
          transcript: simulatedTranscript,
          duration: parentJob.duration,
        };

        storage.set(jobId, newJob);
        storage.saveToDisk();
        return res.json({ jobId });
      }

      // Handle real job re-transcription
      if (
        !parentJob.localFilePath ||
        !fs.existsSync(parentJob.localFilePath) ||
        !storage.isPathWithinUploads(parentJob.localFilePath)
      ) {
        return res.status(400).json({
          error:
            "The audio file for this job is no longer available. Please upload the file again.",
        });
      }

      const newFilePath = path.join(storage.uploadsDir, `${jobId}.audio`);
      try {
        fs.copyFileSync(parentJob.localFilePath, newFilePath);
      } catch (err) {
        return res.status(500).json({ error: "Failed to set up file for re-transcription." });
      }

      const job: TranscribeJob = {
        id: jobId,
        filename: `${promptStyle === "custom" ? "Custom" : promptStyle.charAt(0).toUpperCase() + promptStyle.slice(1)} - ${parentJob.filename}`,
        fileSize: parentJob.fileSize,
        status: "uploading",
        progress: 15,
        createdAt: Date.now(),
        localFilePath: newFilePath,
        mimeType: parentJob.mimeType,
        duration: parentJob.duration || "--:--",
        glossary: parentJob.glossary,
        autoGenerateAssets: resolvedAutoAssets,
      };

      storage.set(jobId, job);
      storage.saveToDisk();
      processTranscriptionJob(
        jobId,
        newFilePath,
        job.mimeType || "audio/mp3",
        promptStyle,
        customPrompt,
        parentJob.glossary,
        resolvedAutoAssets
      );
      res.json({ jobId });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to start re-transcription" });
    }
  });

  app.post("/api/jobs/:id/archive", (req, res) => {
    const jobId = req.params.id;
    const job = storage.get(jobId);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }
    if (job.status === "archived") {
      job.status = "completed";
    } else if (job.status === "completed") {
      job.status = "archived";
    } else {
      return res.status(400).json({ error: "Only completed jobs can be archived or unarchived." });
    }
    storage.set(jobId, job);
    storage.saveToDisk();
    res.json(job);
  });

  // Update/Edit transcript inline
  app.patch("/api/jobs/:id/transcript", (req, res) => {
    const jobId = req.params.id;
    const job = storage.get(jobId);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }
    const { transcript } = req.body;
    if (typeof transcript !== "string" || !transcript.trim()) {
      return res.status(400).json({ error: "Transcript content is required." });
    }
    job.transcript = transcript;
    job.summary = undefined;
    job.key_takeaways = undefined;
    job.chapters = undefined;
    job.social_media = undefined;
    storage.set(jobId, job);
    storage.saveToDisk();
    res.json({ success: true, job });
  });

  // Update job duration
  app.patch("/api/jobs/:id/duration", (req, res) => {
    const jobId = req.params.id;
    const job = storage.get(jobId);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }
    const { duration } = req.body;
    if (typeof duration === "string" && duration.trim() && duration !== "--:--") {
      job.duration = duration.trim();
      storage.set(jobId, job);
      storage.saveToDisk();
      return res.json({ success: true, job: enrichJobWithAudioStatus(job) });
    }
    res.status(400).json({ error: "Valid duration string is required." });
  });

  // Rename speaker across transcript
  app.post("/api/jobs/:id/rename-speaker", (req, res) => {
    const jobId = req.params.id;
    const job = storage.get(jobId);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }
    if (!job.transcript) {
      return res.status(400).json({ error: "Job does not have an active transcript." });
    }
    const { oldName, newName } = req.body;
    if (!oldName || !newName || typeof oldName !== "string" || typeof newName !== "string") {
      return res.status(400).json({ error: "Both oldName and newName are required." });
    }
    const updated = renameSpeakerInTranscript(job.transcript, oldName, newName);
    job.transcript = updated;
    storage.set(jobId, job);
    storage.saveToDisk();
    res.json({ success: true, job, updatedTranscript: updated });
  });

  // =========================================================================
  // BACKUP & RESTORE ENDPOINTS (Homelab / Self-Host Full Snapshot System)
  // =========================================================================

  // GET /api/backups - list all backups in persistent volume
  app.get("/api/backups", backupLimiter, async (req, res) => {
    try {
      const backups = await listStoredBackups(storage);
      res.json({ backups });
    } catch (err: any) {
      console.error("[Backup] Failed to list backups:", err);
      res.status(500).json({ error: "Failed to list backups" });
    }
  });

  // POST /api/backups/create - create a new backup archive
  app.post("/api/backups/create", backupLimiter, async (req, res) => {
    try {
      const includeAudio = req.body?.includeAudio !== false && req.body?.includeAudio !== "false";
      const customFilename =
        typeof req.body?.customFilename === "string" ? req.body.customFilename.trim() : undefined;

      const result = await createBackupArchive({
        storage,
        includeAudio,
        customFilename,
      });

      res.json({
        success: true,
        backup: {
          filename: result.filename,
          sizeBytes: result.sizeBytes,
          createdAt: Date.now(),
          manifest: result.manifest,
        },
      });
    } catch (err: any) {
      console.error("[Backup] Failed to create backup:", err);
      res.status(500).json({ error: err.message || "Failed to create backup archive" });
    }
  });

  // GET /api/backups/:filename/download - download backup zip file
  app.get("/api/backups/:filename/download", backupLimiter, (req, res) => {
    try {
      const rawFilename = Array.isArray(req.params.filename)
        ? req.params.filename[0]
        : req.params.filename;
      const filePath = resolveSafeBackupPath(storage, String(rawFilename || ""));

      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: "Backup file not found" });
      }

      const safeFilename = path.basename(filePath);
      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", `attachment; filename="${safeFilename}"`);
      const fileStream = fs.createReadStream(filePath);
      fileStream.pipe(res);
    } catch {
      res.status(404).json({ error: "Backup file not found" });
    }
  });

  // DELETE /api/backups/:filename - delete a stored backup
  app.delete("/api/backups/:filename", backupLimiter, (req, res) => {
    try {
      const rawFilename = Array.isArray(req.params.filename)
        ? req.params.filename[0]
        : req.params.filename;
      const deleted = deleteStoredBackup(storage, String(rawFilename || ""));
      if (!deleted) {
        return res.status(404).json({ error: "Backup file not found" });
      }
      res.json({ success: true, message: "Backup deleted successfully" });
    } catch {
      res.status(404).json({ error: "Backup file not found" });
    }
  });

  // POST /api/backups/:filename/restore - restore from a stored backup
  app.post("/api/backups/:filename/restore", backupLimiter, async (req, res) => {
    try {
      const rawFilename = Array.isArray(req.params.filename)
        ? req.params.filename[0]
        : req.params.filename;
      let filePath: string;
      try {
        filePath = resolveSafeBackupPath(storage, String(rawFilename || ""));
      } catch {
        return res.status(404).json({ error: "Backup file not found" });
      }

      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: "Backup file not found" });
      }

      const mode = req.body?.mode === "replace" ? "replace" : "merge";
      const zipBuffer = fs.readFileSync(filePath);

      const result = await restoreBackupFromBuffer({
        storage,
        zipBuffer,
        mode,
      });

      res.json({ success: true, result });
    } catch (err: any) {
      console.error("[Backup] Restore error:", err);
      res.status(500).json({ error: err.message || "Failed to restore backup" });
    }
  });

  // POST /api/backups/upload-restore - upload a backup zip and restore it
  app.post(
    "/api/backups/upload-restore",
    backupLimiter,
    (req, res, next) => {
      backupUpload.single("backup")(req, res, (err: any) => {
        if (err) {
          if (err.code === "LIMIT_FILE_SIZE") {
            return res
              .status(413)
              .json({ error: `File exceeds maximum allowed upload size of ${maxUploadSizeMB}MB.` });
          }
          return res.status(400).json({ error: err.message || "Failed to upload backup file." });
        }
        next();
      });
    },
    async (req, res) => {
      try {
        if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
          return res.status(400).json({ error: "Please upload a valid .zip backup file." });
        }

        const mode = req.body?.mode === "replace" ? "replace" : "merge";
        const zipBuffer = req.file.buffer;

        const result = await restoreBackupFromBuffer({
          storage,
          zipBuffer,
          mode,
        });

        // Optionally save a copy to stored backups directory with server-generated safe timestamped name
        if (req.body?.saveToBackups !== "false" && req.body?.saveToBackups !== false) {
          try {
            const backupsDir = getBackupsDirectory(storage);
            const safeServerName = generateBackupFilename("scribenode-restored-backup");
            const destPath = path.join(backupsDir, safeServerName);
            if (!fs.existsSync(destPath)) {
              fs.writeFileSync(destPath, zipBuffer);
            }
          } catch (saveErr) {
            console.warn(
              "[Backup] Could not save uploaded backup copy to persistent storage:",
              saveErr
            );
          }
        }

        res.json({ success: true, result });
      } catch (err: any) {
        console.error("[Backup] Upload-Restore error:", err);
        res.status(500).json({ error: err.message || "Failed to restore uploaded backup" });
      }
    }
  );

  app.post("/api/jobs/:id/analyze", async (req, res) => {
    try {
      const job = storage.get(req.params.id);
      if (
        !job ||
        (job.status !== "completed" &&
          job.status !== "archived" &&
          job.status !== "generating_assets") ||
        !job.transcript
      ) {
        return res.status(404).json({ error: "Completed job not found" });
      }

      const { mode } = req.body;
      if (
        typeof mode !== "string" ||
        !Object.prototype.hasOwnProperty.call(ANALYSIS_PROMPTS, mode)
      ) {
        return res.status(400).json({ error: "Invalid analysis mode" });
      }

      const typedMode = mode as AnalysisAssetMode;
      const { result, modelUsed } = await runAnalysisForJob(job, typedMode);
      if (job.autoAssetsProgress?.failed?.[typedMode]) {
        delete job.autoAssetsProgress.failed[typedMode];
        if (!job.autoAssetsProgress.completed.includes(typedMode)) {
          job.autoAssetsProgress.completed.push(typedMode);
        }
        storage.set(job.id, job);
        storage.saveToDisk();
      }

      res.json({ result, modelUsed, job });
    } catch (err: any) {
      console.error("Analysis API error:", err);
      const friendlyMsg = err?.friendlyMessage || formatGeminiErrorMessage(err);
      res.status(500).json({ error: friendlyMsg });
    }
  });

  // Error handling middleware
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        error: `File exceeds maximum allowed upload size of ${maxUploadSizeMB}MB. Configure MAX_UPLOAD_SIZE_MB in your environment to increase this limit.`,
        code: "LIMIT_FILE_SIZE",
        maxUploadSizeMB,
      });
    }
    console.error("[EXPRESS ERROR]", err);
    res.status(err.status || 500).json({
      error: err.message || "An unexpected server error occurred during request processing.",
      code: err.code || null,
      name: err.name || null,
    });
  });

  return app;
}
