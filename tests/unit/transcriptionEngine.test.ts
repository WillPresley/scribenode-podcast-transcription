import { describe, it, expect, vi } from "vitest";
import {
  BASE_TRANSCRIPTION_STANDARDS,
  PRIMARY_TRANSCRIPTION_MODEL,
  PRIMARY_DOWNSTREAM_MODEL,
  DEFAULT_TRANSCRIPTION_MODELS,
  DEFAULT_ANALYSIS_MODELS,
  DEFAULT_DOWNSTREAM_MODELS,
  MAX_TRANSCRIBE_MODEL_DURATION_SECONDS,
  MAX_TRANSCRIBE_DIARIZATION_DURATION_SECONDS,
  parseDurationToSeconds,
  getTranscriptionModelsForJob,
  getSystemInstruction,
  buildTranscriptionPrompt,
  buildTranscribeModelPrompt,
  generateContentWithFallback,
  extractResponseText,
  categorizeModelError,
  formatGeminiErrorMessage,
  isGenerativeLanguageHost,
  containsGenerativeLanguageEndpoint,
  formatFallbackReason,
  formatAllModelsFailedMessage,
  AudioTranscriptionConfigMode,
  mapPromptStyleToTranscriptionMode,
  buildAudioTranscriptionConfig,
  formatSecondsToTimestamp,
  parseOffsetToSeconds,
  splitIntoParagraphs,
  inferSpeakerNamesFromTranscript,
  formatTurnsToMarkdown,
  buildStructuringPrompt,
  cleanFallbackTranscript,
  refineTranscriptWithLLM,
  queryAvailableGenAIModels,
  sanitizeGenerationConfig,
  FRONTIER_MODELS,
  DEDICATED_SPEECH_MODELS,
  ALLOWED_SELECTABLE_MODELS,
  GEMINI_CACHE_WRITES_OFF,
  normalizeModelId,
  formatModelDisplayName,
  isGeminiHeliumModel,
  supportsRequestCacheControl,
  supportsXhighThinking,
  ThinkingLevel,
  FinishReason,
  RequestCacheControlMode,
} from "../../server/transcriptionEngine";

describe("Transcription Engine & AI Fallback Mechanics", () => {
  describe("Model Definitions & Duration Thresholds", () => {
    it("defines primary transcription model as gemini-helium with gemini-4-hydrogen at #2 and 10-tier cascade", () => {
      expect(PRIMARY_TRANSCRIPTION_MODEL).toBe("gemini-helium");
      expect(DEFAULT_TRANSCRIPTION_MODELS.length).toBe(10);
      expect(DEFAULT_TRANSCRIPTION_MODELS[0]).toBe("gemini-helium");
      expect(DEFAULT_TRANSCRIPTION_MODELS[1]).toBe("gemini-4-hydrogen");
      expect(DEFAULT_TRANSCRIPTION_MODELS[2]).toBe("gemini-3.8-flash");
      expect(DEFAULT_TRANSCRIPTION_MODELS[3]).toBe("gemini-3.6-flash");
      expect(DEFAULT_TRANSCRIPTION_MODELS[4]).toBe("gemini-flash-latest");
      expect(DEFAULT_TRANSCRIPTION_MODELS[5]).toBe("gemini-flash-lite-latest");
      expect(DEFAULT_TRANSCRIPTION_MODELS).not.toContain("gemini-2.5-flash-lite");
      expect(DEFAULT_TRANSCRIPTION_MODELS).not.toContain("gemini-2.5-flash");
      expect(DEFAULT_TRANSCRIPTION_MODELS).toContain("gemini-flash-lite-latest");
      expect(DEFAULT_TRANSCRIPTION_MODELS).toContain("gemini-flash-latest");
    });

    it("defines primary downstream analysis model as gemini-helium", () => {
      expect(PRIMARY_DOWNSTREAM_MODEL).toBe("gemini-helium");
      expect(DEFAULT_ANALYSIS_MODELS[0]).toBe("gemini-helium");
      expect(DEFAULT_ANALYSIS_MODELS[1]).toBe("gemini-4-hydrogen");
      expect(DEFAULT_ANALYSIS_MODELS[2]).toBe("gemini-3.8-flash");
      expect(DEFAULT_ANALYSIS_MODELS[3]).toBe("gemini-3.6-flash");
      expect(DEFAULT_ANALYSIS_MODELS).not.toContain("gemini-3.5-transcribe");
      expect(DEFAULT_ANALYSIS_MODELS).not.toContain("gemini-transcribe-1");
      expect(DEFAULT_ANALYSIS_MODELS).not.toContain("gemini-2.5-flash-lite");
      expect(DEFAULT_ANALYSIS_MODELS).not.toContain("gemini-2.5-flash");
      expect(DEFAULT_TRANSCRIPTION_MODELS).not.toContain("gemini-transcribe-1");
    });

    it("defines FRONTIER_MODELS (Carbon & Neon), DEDICATED_SPEECH_MODELS, and includes them in ALLOWED_SELECTABLE_MODELS", () => {
      expect(FRONTIER_MODELS).toEqual(["gemini-4-carbon", "gemini-4-neon"]);
      expect(FRONTIER_MODELS).not.toContain("gemini-4-argon");
      expect(DEDICATED_SPEECH_MODELS).toContain("gemini-transcribe-1");
      expect(ALLOWED_SELECTABLE_MODELS).toContain("gemini-4-carbon");
      expect(ALLOWED_SELECTABLE_MODELS).toContain("gemini-4-neon");
      expect(ALLOWED_SELECTABLE_MODELS).toContain("gemini-transcribe-1");
      expect(ALLOWED_SELECTABLE_MODELS).toContain("gemini-helium");
      expect(ALLOWED_SELECTABLE_MODELS).toContain("gemini-4-hydrogen");
      expect(ALLOWED_SELECTABLE_MODELS).toContain("gemini-3.8-flash");
      expect(formatModelDisplayName("gemini-helium")).toBe("Gemini Helium");
      expect(formatModelDisplayName("gemini-4-helium")).toBe("Gemini Helium");
      expect(formatModelDisplayName("gemini-4-hydrogen")).toBe("Gemini 4 Hydrogen");
      expect(formatModelDisplayName("gemini-4-carbon")).toBe("Gemini 4 Carbon");
      expect(formatModelDisplayName("gemini-4-neon")).toBe("Gemini 4 Neon");
      expect(formatModelDisplayName("gemini-4-argon")).toBe("Gemini 4 Argon");
      expect(formatModelDisplayName("gemini-transcribe-1")).toBe("Gemini Transcribe 1");
    });

    it("exposes accurate capability helpers for Gemini Helium and Gemini 4 families", () => {
      expect(isGeminiHeliumModel("gemini-helium")).toBe(true);
      expect(isGeminiHeliumModel("gemini-4-helium")).toBe(true);
      expect(isGeminiHeliumModel("models/gemini-helium")).toBe(true);
      expect(isGeminiHeliumModel("gemini-4-hydrogen")).toBe(false);

      expect(supportsRequestCacheControl("gemini-helium")).toBe(true);
      expect(supportsRequestCacheControl("gemini-4-helium")).toBe(true);
      expect(supportsRequestCacheControl("gemini-4-hydrogen")).toBe(true);
      expect(supportsRequestCacheControl("gemini-4-carbon")).toBe(true);
      expect(supportsRequestCacheControl("gemini-4-neon")).toBe(true);
      expect(supportsRequestCacheControl("gemini-3.8-flash")).toBe(false);
      expect(supportsRequestCacheControl("gemini-transcribe-1")).toBe(false);

      expect(supportsXhighThinking("gemini-helium")).toBe(true);
      expect(supportsXhighThinking("gemini-4-helium")).toBe(true);
      expect(supportsXhighThinking("gemini-4-hydrogen")).toBe(true);
      expect(supportsXhighThinking("gemini-4-neon")).toBe(true);
      expect(supportsXhighThinking("gemini-4-carbon")).toBe(false);
      expect(supportsXhighThinking("gemini-4-argon")).toBe(false);
      expect(supportsXhighThinking("gemini-3.8-flash")).toBe(false);
    });

    it("sets MAX_TRANSCRIBE_MODEL_DURATION_SECONDS to 8 hours (28800s) and diarization cap to 15 minutes (900s)", () => {
      expect(MAX_TRANSCRIBE_MODEL_DURATION_SECONDS).toBe(28800);
      expect(MAX_TRANSCRIBE_DIARIZATION_DURATION_SECONDS).toBe(900);
    });
  });

  describe("queryAvailableGenAIModels", () => {
    it("queries available models cleanly and sorts configured models first", async () => {
      const mockList = [
        {
          name: "models/gemini-3.8-flash",
          displayName: "Gemini 3.8 Flash",
          supportedActions: ["generateContent"],
        },
        {
          name: "models/gemini-4-hydrogen",
          displayName: "Gemini 4 Hydrogen",
          supportedActions: ["generateContent"],
        },
        {
          name: "models/gemini-helium",
          displayName: "Gemini Helium",
          supportedActions: ["generateContent"],
        },
        {
          name: "models/gemini-embedding-001",
          displayName: "Gemini Embedding",
          supportedActions: ["embedContent"],
        },
        {
          name: "models/gemini-3.6-flash",
          displayName: "Gemini 3.6 Flash",
          supportedActions: ["generateContent"],
        },
        {
          name: "models/gemini-custom-future",
          displayName: "Gemini Custom Future",
          supportedActions: ["generateContent"],
        },
      ];

      const mockAiClient: any = {
        models: {
          list: async () => mockList,
        },
      };

      const result = await queryAvailableGenAIModels(mockAiClient);
      expect(result.models.length).toBe(5); // excludes embedContent
      expect(result.models[0].name).toBe("gemini-helium");
      expect(result.models[0].isConfiguredInCascade).toBe(true);
      expect(result.models[1].name).toBe("gemini-4-hydrogen");
      expect(result.models[1].isConfiguredInCascade).toBe(true);
      expect(result.models[2].name).toBe("gemini-3.8-flash");
      expect(result.models[2].isConfiguredInCascade).toBe(true);
      expect(result.models[3].name).toBe("gemini-3.6-flash");
      expect(result.models[3].isConfiguredInCascade).toBe(true);
      expect(result.models[4].name).toBe("gemini-custom-future");
      expect(result.models[4].isConfiguredInCascade).toBe(false);
      expect(result.configuredCascade).toEqual(DEFAULT_TRANSCRIPTION_MODELS);
    });

    it("returns default fallback models gracefully when models.list throws an error", async () => {
      const mockAiClient: any = {
        models: {
          list: async () => {
            throw new Error("API network failure");
          },
        },
      };

      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const result = await queryAvailableGenAIModels(mockAiClient);
      warnSpy.mockRestore();

      expect(result.models.length).toBe(ALLOWED_SELECTABLE_MODELS.length);
      expect(result.models[0].name).toBe("gemini-helium");
      expect(result.models.some((m) => m.isFrontier)).toBe(true);
      expect(result.configuredCascade).toEqual(DEFAULT_TRANSCRIPTION_MODELS);
    });
  });

  describe("parseDurationToSeconds", () => {
    it("parses MM:SS formats correctly", () => {
      expect(parseDurationToSeconds("05:30")).toBe(330);
      expect(parseDurationToSeconds("59:00")).toBe(3540);
      expect(parseDurationToSeconds("59:01")).toBe(3541);
    });

    it("parses HH:MM:SS formats correctly", () => {
      expect(parseDurationToSeconds("01:00:00")).toBe(3600);
      expect(parseDurationToSeconds("01:15:30")).toBe(4530);
      expect(parseDurationToSeconds("[01:15:30]")).toBe(4530);
    });

    it("parses numbers or numeric strings as seconds", () => {
      expect(parseDurationToSeconds(3540)).toBe(3540);
      expect(parseDurationToSeconds("120")).toBe(120);
    });

    it("returns null for empty, undefined, null, or placeholder values", () => {
      expect(parseDurationToSeconds(undefined)).toBeNull();
      expect(parseDurationToSeconds(null)).toBeNull();
      expect(parseDurationToSeconds("--:--")).toBeNull();
      expect(parseDurationToSeconds("")).toBeNull();
      expect(parseDurationToSeconds("unknown")).toBeNull();
    });
  });

  describe("getTranscriptionModelsForJob", () => {
    it("returns gemini-helium as primary across transcription workloads with gemini-4-hydrogen at #2", () => {
      const models59m = getTranscriptionModelsForJob("59:00");
      expect(models59m[0]).toBe("gemini-helium");
      expect(models59m[1]).toBe("gemini-4-hydrogen");
      expect(models59m[2]).toBe("gemini-3.8-flash");
      expect(models59m[3]).toBe("gemini-3.6-flash");
      expect(models59m[4]).toBe("gemini-flash-latest");
      expect(models59m[5]).toBe("gemini-flash-lite-latest");

      const models30m = getTranscriptionModelsForJob("30:00");
      expect(models30m[0]).toBe("gemini-helium");
    });

    it("returns gemini-helium as primary when audio duration is unknown or undefined", () => {
      const modelsUndefined = getTranscriptionModelsForJob(undefined);
      expect(modelsUndefined[0]).toBe("gemini-helium");

      const modelsPlaceholder = getTranscriptionModelsForJob("--:--");
      expect(modelsPlaceholder[0]).toBe("gemini-helium");
    });

    it("maintains robust cascade across all audio durations", () => {
      const models59m1s = getTranscriptionModelsForJob("59:01");
      expect(models59m1s[0]).toBe("gemini-helium");

      const models1h = getTranscriptionModelsForJob("01:00:00");
      expect(models1h[0]).toBe("gemini-helium");

      const modelsNumeric = getTranscriptionModelsForJob(3600);
      expect(modelsNumeric[0]).toBe("gemini-helium");
    });
  });

  describe("getSystemInstruction", () => {
    it("returns combined style instructions containing title and speaker rules", () => {
      const instruction = getSystemInstruction("combined");
      expect(instruction).toContain(BASE_TRANSCRIPTION_STANDARDS);
      expect(instruction).toContain("Speaker Identification & Layout (Combined Mode)");
      expect(instruction).toContain("# Title of Recording");
      expect(instruction).toContain("Hosts:");
    });

    it("returns timestamped style instructions", () => {
      const instruction = getSystemInstruction("timestamped");
      expect(instruction).toContain("Timestamps Layout");
      expect(instruction).toContain("[MM:SS]");
    });

    it("returns verbatim style instructions", () => {
      const instruction = getSystemInstruction("verbatim");
      expect(instruction).toContain("Speaker Identification Layout");
    });

    it("defaults to clean style instructions", () => {
      const instruction = getSystemInstruction("clean");
      expect(instruction).toContain("Natural, clean paragraphs following the header.");
    });
  });

  describe("buildTranscribeModelPrompt", () => {
    it("creates structured prompt for combined mode", () => {
      const prompt = buildTranscribeModelPrompt("combined");
      expect(prompt).toContain("# [Title of Recording]");
      expect(prompt).toContain("**Hosts:**");
      expect(prompt).toContain("[00:00] **[Speaker Name]**:");
      expect(prompt).toContain("macro timestamp and bold speaker tag");
    });

    it("creates structured prompt for timestamped mode", () => {
      const prompt = buildTranscribeModelPrompt("timestamped");
      expect(prompt).toContain("# [Title of Recording]");
      expect(prompt).toContain("[00:00] [Spoken paragraph text]");
      expect(prompt).toContain("paragraph timestamps");
    });

    it("creates structured prompt for verbatim mode", () => {
      const prompt = buildTranscribeModelPrompt("verbatim");
      expect(prompt).toContain("# [Title of Recording]");
      expect(prompt).toContain("**[Speaker Name]**: [Spoken paragraph text]");
      expect(prompt).toContain("speaker identification");
    });

    it("creates structured prompt for clean mode", () => {
      const prompt = buildTranscribeModelPrompt("clean");
      expect(prompt).toContain("# [Title of Recording]");
      expect(prompt).toContain("natural, readable paragraphs");
    });

    it("incorporates custom prompt with output format requirements", () => {
      const prompt = buildTranscribeModelPrompt("combined", "Focus on technical terms");
      expect(prompt).toContain("Focus on technical terms");
      expect(prompt).toContain("Output Format Requirements:");
      expect(prompt).toContain("# Title");
    });
  });

  describe("buildTranscriptionPrompt", () => {
    it("uses custom prompt when provided", () => {
      const prompt = buildTranscriptionPrompt("combined", "Please transcribe only the QA section.");
      expect(prompt).toBe("Please transcribe only the QA section.");
    });

    it("builds combined mode default prompt", () => {
      const prompt = buildTranscriptionPrompt("combined");
      expect(prompt).toContain("ONE H1 title line");
      expect(prompt).toContain("timestamped speaker turns");
    });

    it("builds timestamped mode default prompt", () => {
      const prompt = buildTranscriptionPrompt("timestamped");
      expect(prompt).toContain("macro timestamps");
    });

    it("builds verbatim mode default prompt", () => {
      const prompt = buildTranscriptionPrompt("verbatim");
      expect(prompt).toContain("clearly identified speaker turns");
    });

    it("builds clean mode default prompt", () => {
      const prompt = buildTranscriptionPrompt("clean");
      expect(prompt).toContain("polished clean verbatim standards");
    });
  });

  describe("generateContentWithFallback", () => {
    it("dynamically adapts prompt and config for transcribe vs general models with fileUri", async () => {
      const mockGenerateContent = vi
        .fn()
        .mockRejectedValueOnce(new Error("429 Rate Limit"))
        .mockResolvedValueOnce({ text: "Flash transcript result" });

      const mockAiClient: any = {
        models: {
          generateContent: mockGenerateContent,
        },
      };

      const result = await generateContentWithFallback({
        aiClient: mockAiClient,
        fileUri: "https://files.gemini/sample.mp3",
        mimeType: "audio/mp3",
        promptStyle: "combined",
        modelsToTry: ["gemini-3.5-transcribe", "gemini-3.7-flash"],
        maxRetries: 0,
        initialDelayMs: 1,
      });

      expect(result.model).toBe("gemini-3.7-flash");
      expect(mockGenerateContent).toHaveBeenCalledTimes(2);

      // Call 1: gemini-3.5-transcribe
      const firstCallArgs = mockGenerateContent.mock.calls[0][0];
      expect(firstCallArgs.model).toBe("gemini-3.5-transcribe");
      expect(firstCallArgs.config?.systemInstruction).toBeUndefined();
      expect(firstCallArgs.contents[1].text).toContain("# [Title of Recording]");

      // Call 2: fallback to gemini-3.7-flash
      const secondCallArgs = mockGenerateContent.mock.calls[1][0];
      expect(secondCallArgs.model).toBe("gemini-3.7-flash");
      expect(secondCallArgs.config?.systemInstruction).toContain(BASE_TRANSCRIPTION_STANDARDS);
      expect(secondCallArgs.contents[1].text).toContain("timestamped speaker turns");
    });

    it("successfully calls first model when available", async () => {
      const mockGenerateContent = vi.fn().mockResolvedValue({
        text: "Generated transcript output",
      });
      const mockAiClient: any = {
        models: {
          generateContent: mockGenerateContent,
        },
      };

      const selectedModels: string[] = [];
      const result = await generateContentWithFallback({
        aiClient: mockAiClient,
        contents: [{ text: "test" }],
        modelsToTry: ["gemini-3.5-transcribe", "gemini-3.7-flash"],
        onModelSelected: (m) => selectedModels.push(m),
        initialDelayMs: 5,
      });

      expect(result.model).toBe("gemini-3.5-transcribe");
      expect(result.response.text).toBe("Generated transcript output");
      expect(selectedModels).toContain("gemini-3.5-transcribe");
    });

    it("falls back from gemini-3.5-transcribe to gemini-3.7-flash when primary errors", async () => {
      const mockGenerateContent = vi
        .fn()
        .mockRejectedValueOnce(new Error("503 Service Unavailable"))
        .mockRejectedValueOnce(new Error("503 Service Unavailable"))
        .mockRejectedValueOnce(new Error("503 Service Unavailable"))
        .mockRejectedValueOnce(new Error("503 Service Unavailable"))
        .mockResolvedValueOnce({ text: "Secondary model transcript" });

      const mockAiClient: any = {
        models: {
          generateContent: mockGenerateContent,
        },
      };

      const result = await generateContentWithFallback({
        aiClient: mockAiClient,
        contents: [{ text: "test" }],
        modelsToTry: ["gemini-3.5-transcribe", "gemini-3.7-flash"],
        maxRetries: 3,
        initialDelayMs: 1,
      });

      expect(result.model).toBe("gemini-3.7-flash");
      expect(result.response.text).toBe("Secondary model transcript");
    });

    it("triggers onFallbackTransition callback when moving to fallback model", async () => {
      const mockGenerateContent = vi
        .fn()
        .mockRejectedValueOnce(new Error("429 Rate Limit Exceeded"))
        .mockResolvedValueOnce({ text: "Fallback output" });

      const mockAiClient: any = {
        models: {
          generateContent: mockGenerateContent,
        },
      };

      const transitions: Array<{ from: string; to: string; reason: string }> = [];
      const result = await generateContentWithFallback({
        aiClient: mockAiClient,
        contents: [{ text: "test" }],
        modelsToTry: ["gemini-3.5-transcribe", "gemini-3.7-flash"],
        maxRetries: 0,
        initialDelayMs: 1,
        onFallbackTransition: (from, to, reason) => {
          transitions.push({ from, to, reason });
        },
      });

      expect(result.model).toBe("gemini-3.7-flash");
      expect(transitions.length).toBe(1);
      expect(transitions[0].from).toBe("gemini-3.5-transcribe");
      expect(transitions[0].to).toBe("gemini-3.7-flash");
      expect(transitions[0].reason).toContain("429 Rate Limit Exceeded");
    });

    it("automatically sanitizes developer systemInstruction for transcribe models", async () => {
      const mockGenerateContent = vi
        .fn()
        .mockImplementation(async ({ model, contents, config }) => {
          return { text: `OK from ${model}`, configReceived: config, contentsReceived: contents };
        });
      const mockAiClient: any = {
        models: {
          generateContent: mockGenerateContent,
        },
      };

      const result = await generateContentWithFallback({
        aiClient: mockAiClient,
        contents: [{ text: "User audio prompt" }],
        config: {
          systemInstruction: "Custom instruction for transcription",
          temperature: 0.2,
        },
        modelsToTry: ["gemini-3.5-transcribe"],
      });

      expect(result.model).toBe("gemini-3.5-transcribe");
      const callArgs = mockGenerateContent.mock.calls[0][0];
      // systemInstruction must NOT be passed in config to transcribe models
      expect(callArgs.config?.systemInstruction).toBeUndefined();
      // Deprecated temperature parameter is safely stripped to prevent 400 errors
      expect(callArgs.config?.temperature).toBeUndefined();
      // instruction should be cleanly integrated into contents
      expect(callArgs.contents[0].text).toContain("Custom instruction for transcription");
      expect(callArgs.contents[0].text).toContain("User audio prompt");
    });

    it("retains systemInstruction for non-transcribe models like gemini-3.7-flash", async () => {
      const mockGenerateContent = vi
        .fn()
        .mockImplementation(async ({ model, contents, config }) => {
          return { text: `OK from ${model}`, configReceived: config, contentsReceived: contents };
        });
      const mockAiClient: any = {
        models: {
          generateContent: mockGenerateContent,
        },
      };

      const result = await generateContentWithFallback({
        aiClient: mockAiClient,
        contents: [{ text: "User prompt" }],
        config: {
          systemInstruction: "Developer instruction",
          temperature: 0.2,
        },
        modelsToTry: ["gemini-3.7-flash"],
      });

      expect(result.model).toBe("gemini-3.7-flash");
      const callArgs = mockGenerateContent.mock.calls[0][0];
      expect(callArgs.config?.systemInstruction).toBe("Developer instruction");
      // Deprecated temperature parameter is safely stripped
      expect(callArgs.config?.temperature).toBeUndefined();
    });

    it("strictly isolates transcribe parameters on fileUri audio transcription with fallback", async () => {
      const mockGenerateContent = vi
        .fn()
        .mockRejectedValueOnce(new Error("503 Service Unavailable"))
        .mockImplementationOnce(async ({ model, contents, config }) => {
          return { text: `OK from ${model}`, configReceived: config, contentsReceived: contents };
        });

      const mockAiClient: any = {
        models: {
          generateContent: mockGenerateContent,
        },
      };

      const result = await generateContentWithFallback({
        aiClient: mockAiClient,
        fileUri: "https://generativelanguage.googleapis.com/v1beta/files/test-audio",
        mimeType: "audio/mp3",
        promptStyle: "clean",
        config: {
          audioTranscriptionConfig: { mode: AudioTranscriptionConfigMode.SMART },
          audioTimestamp: true,
          temperature: 0.2,
        },
        modelsToTry: ["gemini-3.5-transcribe", "gemini-3.7-flash"],
        maxRetries: 0,
        initialDelayMs: 1,
      });

      expect(result.model).toBe("gemini-3.7-flash");
      expect(mockGenerateContent).toHaveBeenCalledTimes(2);

      // Call 1: gemini-3.5-transcribe (primary)
      const call1Args = mockGenerateContent.mock.calls[0][0];
      expect(call1Args.model).toBe("gemini-3.5-transcribe");
      expect(call1Args.config?.systemInstruction).toBeUndefined();

      // Call 2: gemini-3.7-flash (fallback)
      const call2Args = mockGenerateContent.mock.calls[1][0];
      expect(call2Args.model).toBe("gemini-3.7-flash");
      // Transcribe-only configurations must be strictly stripped for non-transcribe models
      expect(call2Args.config?.audioTranscriptionConfig).toBeUndefined();
      expect(call2Args.config?.audioTimestamp).toBeUndefined();
      // Developer systemInstruction must be present
      expect(call2Args.config?.systemInstruction).toBeDefined();
      // Deprecated temperature parameter is stripped
      expect(call2Args.config?.temperature).toBeUndefined();
    });

    it("automatically fails over to next model when primary model returns an empty or whitespace response", async () => {
      const transitions: any[] = [];
      const mockGenerateContent = vi
        .fn()
        .mockResolvedValueOnce({ text: "   " }) // empty/whitespace response from 3.5-transcribe
        .mockResolvedValueOnce({
          text: "# The Complete Podcast Transcript\n\n**Hosts:** *Mark*\n\n---",
        }); // fallback succeeds

      const mockAiClient: any = {
        models: {
          generateContent: mockGenerateContent,
        },
      };

      const result = await generateContentWithFallback({
        aiClient: mockAiClient,
        contents: [{ text: "User audio prompt" }],
        modelsToTry: ["gemini-3.5-transcribe", "gemini-3.7-flash"],
        maxRetries: 0,
        initialDelayMs: 1,
        onFallbackTransition: (from, to, reason, friendlyReason) => {
          transitions.push({ from, to, reason, friendlyReason });
        },
      });

      expect(result.model).toBe("gemini-3.7-flash");
      expect(result.text).toContain("# The Complete Podcast Transcript");
      expect(mockGenerateContent).toHaveBeenCalledTimes(2);
      expect(transitions.length).toBe(1);
      expect(transitions[0].from).toBe("gemini-3.5-transcribe");
      expect(transitions[0].to).toBe("gemini-3.7-flash");
      expect(transitions[0].reason).toContain("returned empty or blank text response");
      expect(transitions[0].friendlyReason).toContain("Empty response from Gemini 3.5 Transcribe");
    });

    it("throws error when all fallback models fail", async () => {
      const mockGenerateContent = vi.fn().mockRejectedValue(new Error("Fatal API Quota Error"));
      const mockAiClient: any = {
        models: {
          generateContent: mockGenerateContent,
        },
      };

      await expect(
        generateContentWithFallback({
          aiClient: mockAiClient,
          contents: [{ text: "test" }],
          modelsToTry: ["gemini-3.5-transcribe"],
          maxRetries: 1,
          initialDelayMs: 1,
        })
      ).rejects.toThrow("Fatal API Quota Error");
    });

    it("triggers onModelError callback with categorized error details", async () => {
      const mockGenerateContent = vi
        .fn()
        .mockRejectedValue(new Error("503 Service Unavailable: Overloaded"));
      const mockAiClient: any = {
        models: {
          generateContent: mockGenerateContent,
        },
      };

      const recordedErrors: Array<{ model: string; friendlyError: string; badge: string }> = [];
      await expect(
        generateContentWithFallback({
          aiClient: mockAiClient,
          contents: [{ text: "test" }],
          modelsToTry: ["gemini-3.5-transcribe"],
          maxRetries: 0,
          initialDelayMs: 1,
          onModelError: (model, rawErr, friendlyError, shortBadge) => {
            recordedErrors.push({ model, friendlyError, badge: shortBadge });
          },
        })
      ).rejects.toThrow();

      expect(recordedErrors.length).toBe(1);
      expect(recordedErrors[0].model).toBe("gemini-3.5-transcribe");
      expect(recordedErrors[0].friendlyError).toBe("Model demand too high, try again later");
      expect(recordedErrors[0].badge).toBe("Demand too high (503)");
    });

    it("aborts stalled model requests via native config.abortSignal and fails over when timeoutMs is exceeded", async () => {
      const capturedSignals: Array<AbortSignal | undefined> = [];

      const mockGenerateContent = vi
        .fn()
        .mockImplementationOnce((req: any) => {
          const signal: AbortSignal | undefined = req?.config?.abortSignal;
          capturedSignals.push(signal);
          return new Promise((resolve, reject) => {
            const timer = setTimeout(() => resolve({ text: "slow" }), 200);
            signal?.addEventListener("abort", () => {
              clearTimeout(timer);
              reject(new DOMException("The operation was aborted.", "AbortError"));
            });
          });
        })
        .mockImplementationOnce((req: any) => {
          capturedSignals.push(req?.config?.abortSignal);
          return Promise.resolve({ text: "Fast fallback output" });
        });

      const mockAiClient: any = {
        models: {
          generateContent: mockGenerateContent,
        },
      };

      const callerConfig = { systemInstruction: "Keep clean" };
      const recordedErrors: Array<{ model: string; badge: string }> = [];

      const result = await generateContentWithFallback({
        aiClient: mockAiClient,
        contents: [{ text: "test" }],
        config: callerConfig,
        modelsToTry: ["gemini-3.7-flash", "gemini-3.6-flash"],
        maxRetries: 0,
        timeoutMs: 40,
        initialDelayMs: 1,
        onModelError: (model, _rawErr, _friendlyError, shortBadge) =>
          recordedErrors.push({ model, badge: shortBadge }),
      });

      expect(result.model).toBe("gemini-3.6-flash");
      expect(result.response.text).toBe("Fast fallback output");
      expect(capturedSignals.length).toBe(2);
      expect(capturedSignals[0]).toBeInstanceOf(AbortSignal);
      expect(capturedSignals[0]?.aborted).toBe(true);
      expect(capturedSignals[1]).toBeInstanceOf(AbortSignal);
      expect(capturedSignals[1]?.aborted).toBe(false);
      expect(recordedErrors[0]?.badge).toBe("Timed out (504)");
      expect((callerConfig as any).abortSignal).toBeUndefined();
    });

    it("performs fast failover to subsequent models when high demand 503 error occurs without explicit retries", async () => {
      const mockGenerateContent = vi
        .fn()
        .mockRejectedValueOnce(
          new Error("503 Service Unavailable: This model is currently experiencing high demand.")
        )
        .mockRejectedValueOnce(
          new Error("503 Service Unavailable: This model is currently experiencing high demand.")
        )
        .mockResolvedValueOnce({ text: "Secondary model success" });

      const mockAiClient: any = {
        models: {
          generateContent: mockGenerateContent,
        },
      };

      const result = await generateContentWithFallback({
        aiClient: mockAiClient,
        contents: [{ text: "test" }],
        modelsToTry: ["gemini-3.7-flash", "gemini-3.6-flash"],
        initialDelayMs: 5,
      });

      expect(result.model).toBe("gemini-3.6-flash");
      expect(result.response.text).toBe("Secondary model success");
      // gemini-3.7-flash failed twice (attempt 0, attempt 1 fast retry), then immediately failed over to gemini-3.6-flash
      expect(mockGenerateContent).toHaveBeenCalledTimes(3);
    });
  });

  describe("categorizeModelError & User-Friendly Error Formatting", () => {
    it("categorizes 503 and high demand errors with friendly guidance", () => {
      const result = categorizeModelError("503 Service Unavailable: High demand on endpoint");
      expect(result.category).toBe("high_demand");
      expect(result.friendlyMessage).toBe("Model demand too high, try again later");
      expect(result.shortBadge).toBe("Demand too high (503)");
    });

    it("categorizes 429 and rate limit errors with friendly guidance", () => {
      const result = categorizeModelError("429 RESOURCE_EXHAUSTED: Rate limit exceeded");
      expect(result.category).toBe("rate_limit");
      expect(result.friendlyMessage).toBe("Model rate limit or quota reached, try again later");
      expect(result.shortBadge).toBe("Rate limit (429)");
    });

    it("categorizes 400, configuration/developer instruction, and MISSING_THOUGHT_SIGNATURE errors", () => {
      const result = categorizeModelError(
        "400 INVALID_ARGUMENT: Developer instruction is not enabled for this model"
      );
      expect(result.category).toBe("config_error");
      expect(result.friendlyMessage).toBe(
        "Model not correctly configured for requested parameters"
      );
      expect(result.shortBadge).toBe("Config error (400)");

      const sigResult = categorizeModelError(
        "Response stopped with FinishReason: MISSING_THOUGHT_SIGNATURE"
      );
      expect(sigResult.category).toBe("config_error");
      expect(sigResult.shortBadge).toBe("Config error (400)");
    });

    it("categorizes auth, invalid api key, and permission errors", () => {
      const result = categorizeModelError(
        "403 PERMISSION_DENIED: generativelanguage.googleapis.com is disabled"
      );
      expect(result.category).toBe("auth_error");
      expect(result.friendlyMessage).toBe(
        "API key invalid or Generative Language API disabled in Google Cloud"
      );
      expect(result.shortBadge).toBe("API key / 403 issue");
    });

    it("categorizes empty, blank, or malformed response errors (@google/genai v3.0.0+)", () => {
      const result = categorizeModelError(
        "Model gemini-3.5-transcribe returned empty or blank text response"
      );
      expect(result.category).toBe("empty_response");
      expect(result.friendlyMessage).toBe(
        "Model returned empty or malformed response, automated failover active"
      );
      expect(result.shortBadge).toBe("Empty/malformed");

      const malformedResult = categorizeModelError(
        "Model gemini-3.8-flash returned empty response (finishReason: MALFORMED_RESPONSE)"
      );
      expect(malformedResult.category).toBe("empty_response");
      expect(malformedResult.shortBadge).toBe("Empty/malformed");
    });

    it("categorizes continuation and decode token limit errors (@google/genai v2.32.0+)", () => {
      const result = categorizeModelError(
        "Interaction status requires_continuation with continuation_token"
      );
      expect(result.category).toBe("continuation");
      expect(result.friendlyMessage).toBe(
        "Output exceeded single-request decode limit, automated continuation active"
      );
      expect(result.shortBadge).toBe("Continuation required");
    });

    it("formats clean fallback reasons based on model error category", () => {
      const highDemandReason = formatFallbackReason(
        "gemini-3.5-transcribe",
        "gemini-3.7-flash",
        "503 Service Unavailable"
      );
      expect(highDemandReason).toContain("Model demand too high on Gemini 3.5 Transcribe");
      expect(highDemandReason).toContain("automated failover to Gemini 3.7 Flash active");

      const configReason = formatFallbackReason(
        "gemini-3.5-transcribe",
        "gemini-3.7-flash",
        "400 Developer instruction is not enabled"
      );
      expect(configReason).toContain("Configuration issue on Gemini 3.5 Transcribe");

      const emptyReason = formatFallbackReason(
        "gemini-3.5-transcribe",
        "gemini-3.7-flash",
        "Model returned empty response"
      );
      expect(emptyReason).toBe(
        "Empty response from Gemini 3.5 Transcribe – automated failover to Gemini 3.7 Flash active."
      );

      const continuationReason = formatFallbackReason(
        "gemini-3.8-flash",
        "gemini-3.6-flash",
        "finishReason: CONTINUATION"
      );
      expect(continuationReason).toBe(
        "Output decode limit reached on Gemini 3.8 Flash – continuing generation on Gemini 3.6 Flash."
      );
    });

    it("formats clean summary when all models fail", () => {
      const failureMsg = formatAllModelsFailedMessage(new Error("503 High Demand"));
      expect(failureMsg).toContain(
        "All AI transcription models are currently experiencing high demand"
      );
      expect(failureMsg).toContain("try your transcription again later");
    });
  });

  describe("AudioTranscriptionConfigMode & Configuration Helpers (GenAI 2.19.0)", () => {
    it("exports AudioTranscriptionConfigMode enum values correctly", () => {
      expect(AudioTranscriptionConfigMode.VERBATIM).toBe("VERBATIM");
      expect(AudioTranscriptionConfigMode.SMART).toBe("SMART");
      expect(AudioTranscriptionConfigMode.MODE_UNSPECIFIED).toBe("MODE_UNSPECIFIED");
    });

    it("maps prompt styles to correct AudioTranscriptionConfigMode", () => {
      expect(mapPromptStyleToTranscriptionMode("verbatim")).toBe(
        AudioTranscriptionConfigMode.VERBATIM
      );
      expect(mapPromptStyleToTranscriptionMode("clean")).toBe(AudioTranscriptionConfigMode.SMART);
      expect(mapPromptStyleToTranscriptionMode("combined")).toBe(
        AudioTranscriptionConfigMode.SMART
      );
      expect(mapPromptStyleToTranscriptionMode("timestamped")).toBe(
        AudioTranscriptionConfigMode.SMART
      );
      expect(mapPromptStyleToTranscriptionMode("custom")).toBe(AudioTranscriptionConfigMode.SMART);
      expect(mapPromptStyleToTranscriptionMode(undefined)).toBe(AudioTranscriptionConfigMode.SMART);
    });

    it("builds structured AudioTranscriptionConfig with mode and options", () => {
      const config = buildAudioTranscriptionConfig({
        promptStyle: "verbatim",
        languageCodes: ["en-US", "es-ES"],
        customVocabulary: ["ScribeNode", "Kubernetes"],
        diarization: true,
        wordTimestamp: true,
      });

      expect(config.mode).toBe(AudioTranscriptionConfigMode.VERBATIM);
      expect(config.languageCodes).toEqual(["en-US", "es-ES"]);
      expect(config.customVocabulary).toEqual(["ScribeNode", "Kubernetes"]);
      expect(config.diarization).toBe(true);
      expect(config.wordTimestamp).toBe(true);
    });

    it("builds minimal AudioTranscriptionConfig when options omitted", () => {
      const emptyConfig = buildAudioTranscriptionConfig();
      expect(emptyConfig).toEqual({});

      const smartConfig = buildAudioTranscriptionConfig({ promptStyle: "clean" });
      expect(smartConfig.mode).toBe(AudioTranscriptionConfigMode.SMART);
      expect(smartConfig.languageCodes).toBeUndefined();
    });

    it("auto-disables native diarization for recordings >15 minutes on gemini-transcribe-1 while preserving word timestamps", () => {
      const shortConfig = buildAudioTranscriptionConfig({
        promptStyle: "combined",
        audioDurationSeconds: 600, // 10 minutes <= 15m cap
      });
      expect(shortConfig.diarization).toBe(true);
      expect(shortConfig.wordTimestamp).toBe(true);
      expect(shortConfig.mode).toBe(AudioTranscriptionConfigMode.VERBATIM);

      const longConfig = buildAudioTranscriptionConfig({
        promptStyle: "combined",
        audioDurationSeconds: 2400, // 40 minutes > 15m cap
      });
      expect(longConfig.diarization).toBe(false);
      expect(longConfig.wordTimestamp).toBe(true);
      expect(longConfig.mode).toBe(AudioTranscriptionConfigMode.VERBATIM);

      // Caps customVocabulary cleanly to gemini-transcribe-1's 1,000-term limit
      const oversizedVocab = Array.from({ length: 1200 }, (_, i) => `Term${i}`);
      const cappedConfig = buildAudioTranscriptionConfig({
        promptStyle: "clean",
        customVocabulary: oversizedVocab,
      });
      expect(cappedConfig.customVocabulary?.length).toBe(1000);
    });

    it("routes gemini-transcribe-1 through audioTranscriptionConfig without systemInstruction and respects 15m diarization cap", async () => {
      const mockGenerateContent = vi
        .fn()
        .mockResolvedValueOnce({
          text: "Hello and welcome to the show.",
        })
        .mockResolvedValueOnce({
          text: "# Tech Deep Dive\n**Hosts:** *Alex*\n\n---\n\n[00:00] **Alex**: Hello and welcome to the show.",
        });

      const mockAiClient: any = {
        models: { generateContent: mockGenerateContent },
      };

      const result = await generateContentWithFallback({
        aiClient: mockAiClient,
        modelsToTry: ["gemini-transcribe-1", "gemini-helium"],
        fileUri: "https://generativelanguage.googleapis.com/v1beta/files/audio123",
        mimeType: "audio/mp3",
        promptStyle: "combined",
        audioTitle: "Tech Deep Dive",
        audioDurationSeconds: 2400,
        customVocabulary: ["ScribeNode", "Kubernetes"],
      });

      expect(result.model).toBe("gemini-transcribe-1");
      expect(mockGenerateContent).toHaveBeenCalledTimes(2);
      const asrCall = mockGenerateContent.mock.calls[0][0];
      expect(asrCall.model).toBe("gemini-transcribe-1");
      expect(asrCall.config.systemInstruction).toBeUndefined();
      expect(asrCall.config.audioTranscriptionConfig).toEqual({
        mode: AudioTranscriptionConfigMode.VERBATIM,
        diarization: false,
        wordTimestamp: true,
        customVocabulary: ["ScribeNode", "Kubernetes"],
      });
      // Refinement pass used gemini-helium and opted out of paid cache writes
      expect(mockGenerateContent.mock.calls[1][0].model).toBe("gemini-helium");
      expect(mockGenerateContent.mock.calls[1][0].config?.cacheControl).toEqual({
        mode: RequestCacheControlMode.OFF,
      });
      expect(result.text).toContain("# Tech Deep Dive");
    });

    it("opts out of paid cache writes on single-turn Gemini Helium audio transcription and strips cacheControl on Gemini 3 failover", async () => {
      const mockGenerateContent = vi
        .fn()
        .mockRejectedValueOnce(new Error("503 Service Unavailable"))
        .mockRejectedValueOnce(new Error("503 Service Unavailable"))
        .mockResolvedValueOnce({
          text: "# Fallback Transcript\n\n---\n\n[00:00] **Host**: Hello world.",
        });

      const mockAiClient: any = {
        models: { generateContent: mockGenerateContent },
      };

      const result = await generateContentWithFallback({
        aiClient: mockAiClient,
        modelsToTry: ["gemini-helium", "gemini-3.8-flash"],
        fileUri: "https://generativelanguage.googleapis.com/v1beta/files/episode1",
        mimeType: "audio/mp3",
        promptStyle: "combined",
        audioTitle: "Fallback Transcript",
        initialDelayMs: 1,
      });

      expect(result.model).toBe("gemini-3.8-flash");
      // Gemini Helium primary call explicitly disables paid cache writes
      expect(mockGenerateContent.mock.calls[0][0].model).toBe("gemini-helium");
      expect(mockGenerateContent.mock.calls[0][0].config?.cacheControl).toEqual(
        GEMINI_CACHE_WRITES_OFF
      );
      // Gemini 3.8 Flash failover call strips cacheControl to avoid HTTP 400
      expect(mockGenerateContent.mock.calls[2][0].model).toBe("gemini-3.8-flash");
      expect(mockGenerateContent.mock.calls[2][0].config?.cacheControl).toBeUndefined();
    });
  });

  describe("Audio Transcription Formatting & Helper Utilities", () => {
    it("formats seconds to timestamp strings accurately", () => {
      expect(formatSecondsToTimestamp(0)).toBe("[00:00]");
      expect(formatSecondsToTimestamp(5)).toBe("[00:05]");
      expect(formatSecondsToTimestamp(65)).toBe("[01:05]");
      expect(formatSecondsToTimestamp(3665)).toBe("[01:01:05]");
    });

    it("parses offset strings or numbers to seconds accurately", () => {
      expect(parseOffsetToSeconds("0s")).toBe(0);
      expect(parseOffsetToSeconds("5.2s")).toBe(5.2);
      expect(parseOffsetToSeconds("125.400s")).toBe(125.4);
      expect(parseOffsetToSeconds(45)).toBe(45);
      expect(parseOffsetToSeconds(undefined)).toBe(0);
    });

    it("splits monolithic text into clean paragraphs at sentence boundaries", () => {
      const wallOfText =
        "First sentence here. Second sentence follows. Third sentence wraps up. Fourth sentence begins new thought. Fifth sentence continues. Sixth sentence finishes.";
      const paras = splitIntoParagraphs(wallOfText, 3);
      expect(paras.length).toBe(2);
      expect(paras[0]).toContain("First sentence here.");
      expect(paras[1]).toContain("Fourth sentence begins");
    });

    it("infers human speaker names from conversational introductions", () => {
      const turns = [
        {
          speakerId: "spk_0",
          text: "Hello, I'm Johna Till Johnson, CEO of Nemertes, and I'm here with my co-host John Burke.",
        },
        {
          speakerId: "spk_1",
          text: "John Burke, CTO of Nemertes. Thanks Johna.",
        },
      ];
      const names = inferSpeakerNamesFromTranscript(turns);
      expect(names.get("spk_0")).toBe("Johna Till Johnson");
      expect(names.get("spk_1")).toBe("John Burke");
    });

    it("formats turns to combined Markdown structure with timestamps and speaker tags", () => {
      const turns = [
        {
          speakerId: "spk_0",
          speakerName: "Johna Till Johnson",
          startTimeSeconds: 0,
          text: "Welcome to Heavy Strategy.",
        },
        {
          speakerId: "spk_1",
          speakerName: "John Burke",
          startTimeSeconds: 6,
          text: "Great to be here.",
        },
      ];
      const markdown = formatTurnsToMarkdown(turns, "combined", "Heavy Strategy Ep 240");
      expect(markdown).toContain("# Heavy Strategy Ep 240");
      expect(markdown).toContain("**Hosts:** *Johna Till Johnson, John Burke*");
      expect(markdown).toContain("[00:00] **Johna Till Johnson**: Welcome to Heavy Strategy.");
      expect(markdown).toContain("[00:06] **John Burke**: Great to be here.");
    });
  });

  describe("extractResponseText utility", () => {
    it("extracts direct text property", () => {
      expect(extractResponseText({ text: "Valid transcript text" })).toBe("Valid transcript text");
    });

    it("extracts from candidates and content parts", () => {
      const resp = {
        candidates: [
          {
            content: {
              parts: [{ text: "# Episode Title\n\n" }, { text: "**Hosts:** *Mark*\n\n---" }],
            },
          },
        ],
      };
      expect(extractResponseText(resp)).toBe("# Episode Title\n\n**Hosts:** *Mark*\n\n---");
    });

    it("handles string primitives", () => {
      expect(extractResponseText("Plain transcript string")).toBe("Plain transcript string");
    });

    it("extracts text from audioTranscription parts returned by gemini-3.5-transcribe", () => {
      const respWithAudioTranscription = {
        candidates: [
          {
            content: {
              parts: [
                {
                  audioTranscription: {
                    text: "# Podcast Title\n\n**Hosts:** *Sarah, John*\n\n---\n\n[00:00] **Sarah**: Welcome back everyone.",
                    speakerLabel: "Sarah",
                  },
                },
              ],
            },
          },
        ],
      };
      expect(extractResponseText(respWithAudioTranscription)).toBe(
        "# Podcast Title\n\n**Hosts:** *Sarah, John*\n\n---\n\n[00:00] **Sarah**: Welcome back everyone."
      );
    });

    it("extracts and joins multiple audioTranscription segments", () => {
      const respWithMultipleParts = {
        candidates: [
          {
            content: {
              parts: [
                {
                  audioTranscription: {
                    text: "[00:00] **Host**: Welcome to today's episode.",
                  },
                },
                {
                  audioTranscription: {
                    text: "[01:15] **Guest**: Thanks for having me here today.",
                  },
                },
              ],
            },
          },
        ],
      };
      const result = extractResponseText(respWithMultipleParts);
      expect(result).toContain("[00:00] **Host**: Welcome to today's episode.");
      expect(result).toContain("[01:15] **Guest**: Thanks for having me here today.");
    });

    it("extracts text from word-level audioTranscription parts if text field is missing", () => {
      const respWithWords = {
        candidates: [
          {
            content: {
              parts: [
                {
                  audioTranscription: {
                    words: [
                      { word: "Hello", startOffset: "0s", endOffset: "0.5s" },
                      { word: "world", startOffset: "0.6s", endOffset: "1.0s" },
                    ],
                  },
                },
              ],
            },
          },
        ],
      };
      expect(extractResponseText(respWithWords)).toBe("Hello world");
    });

    it("ignores thought parts during transcription text extraction", () => {
      const respWithThought = {
        candidates: [
          {
            content: {
              parts: [
                { text: "Internal chain of thought reasoning...", thought: true },
                { text: "# Episode Transcript\n\nFinal spoken content." },
              ],
            },
          },
        ],
      };
      expect(extractResponseText(respWithThought)).toBe(
        "# Episode Transcript\n\nFinal spoken content."
      );
    });

    it("returns empty string for null, undefined, empty candidates or empty text", () => {
      expect(extractResponseText(null)).toBe("");
      expect(extractResponseText(undefined)).toBe("");
      expect(extractResponseText({ text: "   " })).toBe("");
      expect(extractResponseText({ candidates: [] })).toBe("");
      expect(extractResponseText({ candidates: [{ content: { parts: [{ text: "" }] } }] })).toBe(
        ""
      );
    });

    it("extracts text from outputText or output_text properties in multi-turn responses", () => {
      expect(extractResponseText({ outputText: "Multi-turn combined output text" })).toBe(
        "Multi-turn combined output text"
      );
      expect(extractResponseText({ output_text: "Snake case output text response" })).toBe(
        "Snake case output text response"
      );
    });
  });

  describe("Post-Processing Structuring & Refinement Utilities", () => {
    it("builds comprehensive structuring prompt for downstream LLM pass", () => {
      const prompt = buildStructuringPrompt(
        "Hello I'm Johna Till Johnson and here with John Burke.",
        "combined",
        "Heavy Strategy Ep 134",
        "Preserve all tech acronyms."
      );
      expect(prompt).toContain("TASK: STRUCTURE, DIARIZE, AND REFINE AUDIO TRANSCRIPTION");
      expect(prompt).toContain("Heavy Strategy Ep 134");
      expect(prompt).toContain("Preserve all tech acronyms.");
      expect(prompt).toContain("RAW TRANSCRIPT:");
      expect(prompt).toContain("Hello I'm Johna Till Johnson");
    });

    it("cleans fallback transcript and infers host names without fabricating fake speaker lists", () => {
      const rawText =
        "Hello, I'm Johna Till Johnson, CEO of Nemertes, and with my co-host John Burke. Today we're talking about AI strategy. Uh, it's very important to consider.";
      const cleaned = cleanFallbackTranscript(rawText, "combined", "AI Strategy Episode");
      expect(cleaned).toContain("# AI Strategy Episode");
      expect(cleaned).toContain("**Hosts:** *Johna Till Johnson, John Burke*");
      expect(cleaned).toContain("---");
      expect(cleaned).toContain("Today we're talking about AI strategy.");
      expect(cleaned).not.toContain("Speaker 62");
    });

    it("returns already-structured markdown immediately without re-calling LLM", async () => {
      const structured =
        "# Strategy Mid-Course Corrections\n**Hosts:** *Johna Till Johnson, John Burke*\n\n---\n\n[00:00] **Johna Till Johnson**: Hello.";
      const mockClient: any = {
        models: {
          generateContent: vi.fn(),
        },
      };
      const result = await refineTranscriptWithLLM({
        aiClient: mockClient,
        rawTranscript: structured,
        promptStyle: "combined",
      });
      expect(result).toBe(structured);
      expect(mockClient.models.generateContent).not.toHaveBeenCalled();
    });

    it("refines raw transcript via downstream LLM model", async () => {
      const raw = "Hello I'm Johna and John is here.";
      const formattedOutput =
        "# Episode 1\n**Hosts:** *Johna, John*\n\n---\n\n[00:00] **Johna**: Hello.\n\n[00:05] **John**: Hi.";
      const mockClient: any = {
        models: {
          generateContent: vi.fn().mockResolvedValue({
            text: formattedOutput,
          }),
        },
      };
      const result = await refineTranscriptWithLLM({
        aiClient: mockClient,
        rawTranscript: raw,
        promptStyle: "combined",
        modelsToTry: ["gemini-3.7-flash"],
      });
      expect(result).toBe(formattedOutput);
      expect(mockClient.models.generateContent).toHaveBeenCalledWith(
        expect.objectContaining({
          model: "gemini-3.7-flash",
        })
      );
    });
  });

  describe("Secure URL Host & API Validation (CodeQL Anti-Spoofing)", () => {
    it("accurately validates legitimate generativelanguage host", () => {
      expect(isGenerativeLanguageHost("generativelanguage.googleapis.com")).toBe(true);
      expect(isGenerativeLanguageHost("GENERATIVELANGUAGE.GOOGLEAPIS.COM")).toBe(true);
    });

    it("rejects spoofed subdomains and path-based impersonation", () => {
      expect(isGenerativeLanguageHost("evil.com")).toBe(false);
      expect(isGenerativeLanguageHost("generativelanguage.googleapis.com.evil.com")).toBe(false);
      expect(isGenerativeLanguageHost("fake-generativelanguage.googleapis.com")).toBe(false);
      expect(isGenerativeLanguageHost("")).toBe(false);
    });

    it("detects legitimate Google AI endpoints within text without substring spoofing vulnerabilities", () => {
      expect(
        containsGenerativeLanguageEndpoint(
          "Error from https://generativelanguage.googleapis.com/v1beta/models"
        )
      ).toBe(true);
      expect(containsGenerativeLanguageEndpoint("Generative Language API is disabled")).toBe(true);
      expect(
        containsGenerativeLanguageEndpoint(
          "Please visit https://evil.com/generativelanguage.googleapis.com/test"
        )
      ).toBe(false);
      expect(
        containsGenerativeLanguageEndpoint(
          "Please visit https://generativelanguage.googleapis.com.attacker.com"
        )
      ).toBe(false);
    });

    it("formats Generative Language API error messages correctly", () => {
      const formatted = formatGeminiErrorMessage(
        "API error at https://generativelanguage.googleapis.com/v1beta/models"
      );
      expect(formatted).toContain("Generative Language API is disabled");
    });
  });

  describe("sanitizeGenerationConfig (Google AI Studio Deprecation & Thinking Levels Guard)", () => {
    it("strips deprecated sampling parameters to avoid upcoming 400 errors", () => {
      const input = {
        temperature: 0.2,
        top_p: 0.95,
        top_k: 40,
        topP: 0.9,
        topK: 50,
        systemInstruction: "Test instruction",
      };

      const result = sanitizeGenerationConfig(input, "gemini-3.8-flash");
      expect(result).toBeDefined();
      expect(result.systemInstruction).toBe("Test instruction");
      expect(result.temperature).toBeUndefined();
      expect(result.top_p).toBeUndefined();
      expect(result.top_k).toBeUndefined();
      expect(result.topP).toBeUndefined();
      expect(result.topK).toBeUndefined();
    });

    it("returns undefined if all fields were deprecated sampling parameters and config becomes empty", () => {
      const input = {
        temperature: 0.7,
        topP: 0.95,
      };
      const result = sanitizeGenerationConfig(input, "gemini-3.8-flash");
      expect(result).toBeUndefined();
    });

    it("migrates deprecated thinking_budget to uppercase ThinkingLevel enums", () => {
      const input = {
        thinking_budget: 0,
        systemInstruction: "Keep instructions",
      };
      const result = sanitizeGenerationConfig(input, "gemini-3.8-flash");
      expect(result.thinking_budget).toBeUndefined();
      expect(result.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.MINIMAL });

      const inputLow = {
        thinkingBudget: 512,
      };
      const resultLow = sanitizeGenerationConfig(inputLow, "gemini-3.8-flash");
      expect(resultLow.thinkingBudget).toBeUndefined();
      expect(resultLow.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.LOW });

      const inputHigh = {
        thinkingBudget: 2048,
      };
      const resultHigh = sanitizeGenerationConfig(inputHigh, "gemini-3.8-flash");
      expect(resultHigh.thinkingBudget).toBeUndefined();
      expect(resultHigh.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.HIGH });
    });

    it("places top-level thinking_level into thinkingConfig.thinkingLevel as uppercase ThinkingLevel enum", () => {
      const input = {
        thinking_level: "high",
        systemInstruction: "Solve riddle",
      };
      const result = sanitizeGenerationConfig(input, "gemini-3.8-flash");
      expect(result.thinking_level).toBeUndefined();
      expect(result.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.HIGH });

      const mediumInput = { thinkingConfig: { thinkingLevel: "medium" } };
      const mediumResult = sanitizeGenerationConfig(mediumInput, "gemini-4-hydrogen");
      expect(mediumResult.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.MEDIUM });
      // Caller thinkingConfig object must not be mutated
      expect(mediumInput.thinkingConfig.thinkingLevel).toBe("medium");
    });

    it("handles null and undefined configurations gracefully", () => {
      expect(sanitizeGenerationConfig(undefined)).toBeUndefined();
      expect(sanitizeGenerationConfig(null)).toBeNull();
    });

    it("promotes minimal thinking level to LOW on numbered Gemini 4 models while preserving MINIMAL on gemini-helium", () => {
      const heliumResult = sanitizeGenerationConfig(
        { thinkingConfig: { thinkingLevel: "minimal" } },
        "gemini-helium"
      );
      expect(heliumResult.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.MINIMAL });

      const heliumAliasResult = sanitizeGenerationConfig(
        { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } },
        "gemini-4-helium"
      );
      expect(heliumAliasResult.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.MINIMAL });

      const input = {
        thinkingConfig: { thinkingLevel: "minimal" },
        systemInstruction: "Argon prompt",
      };
      const result = sanitizeGenerationConfig(input, "gemini-4-argon");
      expect(result.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.LOW });

      const resultHydrogen = sanitizeGenerationConfig(
        {
          thinkingConfig: { thinkingLevel: "minimal" },
          systemInstruction: "Hydrogen prompt",
        },
        "gemini-4-hydrogen"
      );
      expect(resultHydrogen.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.LOW });

      const resultHydrogenUpper = sanitizeGenerationConfig(
        {
          thinkingConfig: { thinkingLevel: "MINIMAL" },
        },
        "gemini-4-hydrogen"
      );
      expect(resultHydrogenUpper.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.LOW });

      const resultNeon = sanitizeGenerationConfig(
        {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        },
        "gemini-4-neon"
      );
      expect(resultNeon.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.LOW });

      const resultCarbon = sanitizeGenerationConfig(
        {
          thinkingConfig: { thinkingLevel: "minimal" },
        },
        "gemini-4-carbon"
      );
      expect(resultCarbon.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.LOW });

      // Non-Gemini-4 models retain MINIMAL normalized to uppercase ThinkingLevel enum
      const resultFlash = sanitizeGenerationConfig(
        { thinkingConfig: { thinkingLevel: "minimal" } },
        "gemini-3.1-flash-lite"
      );
      expect(resultFlash.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.MINIMAL });
    });

    it("preserves XHIGH on gemini-helium, gemini-4-hydrogen, and gemini-4-neon and clamps XHIGH to HIGH on other models", () => {
      expect(ThinkingLevel.XHIGH).toBe("XHIGH");
      expect(FinishReason.MALFORMED_RESPONSE).toBe("MALFORMED_RESPONSE");
      expect(FinishReason.MISSING_THOUGHT_SIGNATURE).toBe("MISSING_THOUGHT_SIGNATURE");
      expect(FinishReason.CONTINUATION).toBe("CONTINUATION");
      expect(formatModelDisplayName("gemini-helium")).toBe("Gemini Helium");
      expect(formatModelDisplayName("gemini-4-neon")).toBe("Gemini 4 Neon");
      expect(formatModelDisplayName("gemini-4-carbon")).toBe("Gemini 4 Carbon");

      const callerThinking = { thinkingLevel: ThinkingLevel.XHIGH };
      const heliumResult = sanitizeGenerationConfig(
        {
          thinkingConfig: callerThinking,
          systemInstruction: "Helium deep audio reasoning",
        },
        "gemini-helium"
      );
      expect(heliumResult.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.XHIGH });

      const hydrogenResult = sanitizeGenerationConfig(
        {
          thinkingConfig: callerThinking,
          systemInstruction: "Deep audio reasoning",
        },
        "gemini-4-hydrogen"
      );
      expect(hydrogenResult.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.XHIGH });

      const neonResult = sanitizeGenerationConfig(
        {
          thinkingConfig: callerThinking,
          systemInstruction: "Complex synthesis",
        },
        "gemini-4-neon"
      );
      expect(neonResult.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.XHIGH });

      const argonResult = sanitizeGenerationConfig(
        {
          thinkingConfig: callerThinking,
          systemInstruction: "Argon synthesis",
        },
        "gemini-4-argon"
      );
      expect(argonResult.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.HIGH });

      const carbonResult = sanitizeGenerationConfig(
        {
          thinkingConfig: callerThinking,
        },
        "gemini-4-carbon"
      );
      expect(carbonResult.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.HIGH });

      const flashResult = sanitizeGenerationConfig(
        {
          thinkingConfig: { thinkingLevel: "xhigh" },
        },
        "gemini-3.8-flash"
      );
      expect(flashResult.thinkingConfig).toEqual({ thinkingLevel: ThinkingLevel.HIGH });

      // Caller thinkingConfig object must not be mutated
      expect(callerThinking.thinkingLevel).toBe("XHIGH");
    });

    it("strips candidateCount on Gemini Helium / Gemini 4 models and candidateCount > 1 on Gemini 3.5 Flash-Lite", () => {
      const input = {
        candidateCount: 2,
        candidate_count: 3,
        systemInstruction: "Clean formatting",
      };
      const result = sanitizeGenerationConfig(input, "gemini-3.5-flash-lite");
      expect(result.candidateCount).toBeUndefined();
      expect(result.candidate_count).toBeUndefined();
      expect(result.systemInstruction).toBe("Clean formatting");

      const heliumResult = sanitizeGenerationConfig(
        {
          candidateCount: 1,
          candidate_count: 1,
          systemInstruction: "Helium formatting",
        },
        "gemini-helium"
      );
      expect(heliumResult.candidateCount).toBeUndefined();
      expect(heliumResult.candidate_count).toBeUndefined();
      expect(heliumResult.systemInstruction).toBe("Helium formatting");

      const g4Result = sanitizeGenerationConfig(
        {
          candidateCount: 1,
          candidate_count: 1,
          systemInstruction: "Gemini 4 formatting",
        },
        "gemini-4-hydrogen"
      );
      expect(g4Result.candidateCount).toBeUndefined();
      expect(g4Result.candidate_count).toBeUndefined();
      expect(g4Result.systemInstruction).toBe("Gemini 4 formatting");
    });

    it("gates cacheControl strictly to Gemini Helium & Gemini 4 models and normalizes snake_case / lowercase modes", () => {
      // Preserves & normalizes cacheControl on Gemini Helium and Gemini 4 models
      const helium = sanitizeGenerationConfig(
        { cache_control: { mode: "off" }, systemInstruction: "Podcast" },
        "gemini-helium"
      );
      expect(helium.cache_control).toBeUndefined();
      expect(helium.cacheControl).toEqual({ mode: RequestCacheControlMode.OFF });

      const g4Hydrogen = sanitizeGenerationConfig(
        { cache_control: { mode: "off" }, systemInstruction: "Podcast" },
        "gemini-4-hydrogen"
      );
      expect(g4Hydrogen.cache_control).toBeUndefined();
      expect(g4Hydrogen.cacheControl).toEqual({ mode: RequestCacheControlMode.OFF });

      const g4Carbon = sanitizeGenerationConfig(
        { cacheControl: GEMINI_CACHE_WRITES_OFF },
        "gemini-4-carbon"
      );
      expect(g4Carbon.cacheControl).toEqual({ mode: RequestCacheControlMode.OFF });

      // Strips cacheControl on Gemini 3, dynamic aliases, and dedicated ASR models
      const g3Flash = sanitizeGenerationConfig(
        { cacheControl: GEMINI_CACHE_WRITES_OFF, systemInstruction: "Podcast" },
        "gemini-3.8-flash"
      );
      expect(g3Flash.cacheControl).toBeUndefined();
      expect(g3Flash.systemInstruction).toBe("Podcast");

      const asrOnly = sanitizeGenerationConfig(
        { cacheControl: GEMINI_CACHE_WRITES_OFF },
        "gemini-transcribe-1"
      );
      expect(asrOnly).toBeUndefined();
    });
  });

  describe("normalizeModelId (Google AI Studio Deprecation Migration)", () => {
    it("migrates deprecated gemini-2.5-flash to gemini-3.5-flash-lite", () => {
      expect(normalizeModelId("gemini-2.5-flash")).toBe("gemini-3.5-flash-lite");
      expect(normalizeModelId("models/gemini-2.5-flash")).toBe("gemini-3.5-flash-lite");
      expect(normalizeModelId("GEMINI-2.5-FLASH")).toBe("gemini-3.5-flash-lite");
    });

    it("migrates deprecated gemini-2.5-flash-lite to gemini-3.5-flash-lite", () => {
      expect(normalizeModelId("gemini-2.5-flash-lite")).toBe("gemini-3.5-flash-lite");
      expect(normalizeModelId("models/gemini-2.5-flash-lite")).toBe("gemini-3.5-flash-lite");
    });

    it("migrates legacy gemini-3.5-transcribe to gemini-transcribe-1", () => {
      expect(normalizeModelId("gemini-3.5-transcribe")).toBe("gemini-transcribe-1");
      expect(normalizeModelId("models/gemini-3.5-transcribe")).toBe("gemini-transcribe-1");
      expect(normalizeModelId("GEMINI-3.5-TRANSCRIBE")).toBe("gemini-transcribe-1");
    });

    it("migrates gemini-4-helium alias to gemini-helium and deprecated gemini-4-argon to gemini-4-carbon", () => {
      expect(normalizeModelId("gemini-4-helium")).toBe("gemini-helium");
      expect(normalizeModelId("models/gemini-4-helium")).toBe("gemini-helium");
      expect(normalizeModelId("gemini-4-argon")).toBe("gemini-4-carbon");
      expect(normalizeModelId("models/gemini-4-argon")).toBe("gemini-4-carbon");
    });

    it("preserves valid active model IDs unchanged", () => {
      expect(normalizeModelId("gemini-helium")).toBe("gemini-helium");
      expect(normalizeModelId("gemini-4-hydrogen")).toBe("gemini-4-hydrogen");
      expect(normalizeModelId("gemini-4-carbon")).toBe("gemini-4-carbon");
      expect(normalizeModelId("gemini-4-neon")).toBe("gemini-4-neon");
      expect(normalizeModelId("gemini-3.8-flash")).toBe("gemini-3.8-flash");
      expect(normalizeModelId("gemini-3.6-flash")).toBe("gemini-3.6-flash");
      expect(normalizeModelId("gemini-3.5-flash-lite")).toBe("gemini-3.5-flash-lite");
      expect(normalizeModelId("gemini-transcribe-1")).toBe("gemini-transcribe-1");
    });

    it("defaults to primary model for undefined or null inputs", () => {
      expect(normalizeModelId(undefined)).toBe("gemini-helium");
      expect(normalizeModelId("")).toBe("gemini-helium");
    });
  });
});
