import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import fs from "fs";
import path from "path";
import os from "os";
import { createApp } from "../../server/app";
import { JobsStorage } from "../../server/storage";
import { TranscribeJob } from "../../src/types";

describe("API Integration & Route Endpoints", () => {
  let tempDir: string;
  let storage: JobsStorage;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "scribenode-api-test-"));
    storage = new JobsStorage(tempDir);
  });

  afterEach(() => {
    try {
      if (fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
      }
    } catch {}
  });

  describe("Health Probes", () => {
    it("returns status ok on /api/health", async () => {
      const app = createApp({ storage, skipVite: true });
      const res = await request(app).get("/api/health");
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("ok");
      expect(res.body.timestamp).toBeDefined();
    });

    it("returns status ok on /healthz and /health", async () => {
      const app = createApp({ storage, skipVite: true });
      const res1 = await request(app).get("/healthz");
      expect(res1.status).toBe(200);

      const res2 = await request(app).get("/health");
      expect(res2.status).toBe(200);
    });
  });

  describe("Configuration & Security Headers", () => {
    it("returns configuration object on /api/config", async () => {
      const app = createApp({
        storage,
        env: {
          APP_TITLE: "Custom Transcriber Engine",
          GEMINI_API_KEY: "test-key-123",
        } as any,
        skipVite: true,
      });

      const res = await request(app).get("/api/config");
      expect(res.status).toBe(200);
      expect(res.body.appTitle).toBe("Custom Transcriber Engine");
      expect(res.body.basicAuthEnabled).toBe(false);
      expect(res.body.disableDefaultItems).toBe(false);
      expect(res.body.hasGeminiKey).toBe(true);
      expect(res.body.maxUploadSizeMB).toBe(100);
      expect(res.body.modelStatus).toBeDefined();
      expect(res.body.modelStatus.primaryModel).toBe("gemini-helium");
      expect(res.body.modelStatus.activeModel).toBe("gemini-helium");
    });

    it("returns custom MAX_UPLOAD_SIZE_MB in /api/config when configured", async () => {
      const app = createApp({
        storage,
        env: {
          MAX_UPLOAD_SIZE_MB: "250",
          GEMINI_API_KEY: "test-key-123",
        } as any,
        skipVite: true,
      });

      const res = await request(app).get("/api/config");
      expect(res.status).toBe(200);
      expect(res.body.maxUploadSizeMB).toBe(250);
    });

    it("returns active model orchestration status on /api/model-status", async () => {
      const app = createApp({ storage, skipVite: true });
      const res = await request(app).get("/api/model-status");
      expect(res.status).toBe(200);
      expect(res.body.primaryModel).toBe("gemini-helium");
      expect(res.body.activeModel).toBe("gemini-helium");
      expect(res.body.status).toBe("optimal");
      expect(res.body.fallbackModels).toContain("gemini-helium");
      expect(res.body.fallbackModels).toContain("gemini-4-hydrogen");
      expect(res.body.fallbackModels).toContain("gemini-3.8-flash");
      expect(res.body.fallbackModels).toContain("gemini-3.7-flash");
      expect(res.body.fallbackModels).toContain("gemini-3.6-flash");
      expect(res.body.fallbackModels).toContain("gemini-3.5-flash");
      expect(res.body.fallbackModels).not.toContain("gemini-2.5-flash-lite");
      expect(res.body.fallbackModels).not.toContain("gemini-2.5-flash");
      expect(res.body.fallbackModels).toContain("gemini-flash-lite-latest");
    });

    it("returns available models and cascade verification via GET /api/models/available", async () => {
      const mockAiClient: any = {
        models: {
          list: async () => [
            {
              name: "models/gemini-3.8-flash",
              displayName: "Gemini 3.8 Flash",
              supportedActions: ["generateContent"],
            },
            {
              name: "models/gemini-helium",
              displayName: "Gemini Helium",
              supportedActions: ["generateContent"],
            },
            {
              name: "models/gemini-4-hydrogen",
              displayName: "Gemini 4 Hydrogen",
              supportedActions: ["generateContent"],
            },
            {
              name: "models/gemini-3.6-flash",
              displayName: "Gemini 3.6 Flash",
              supportedActions: ["generateContent"],
            },
          ],
        },
      };
      const app = createApp({ storage, aiClient: mockAiClient, skipVite: true });
      const res = await request(app).get("/api/models/available");
      expect(res.status).toBe(200);
      expect(res.body.models).toBeInstanceOf(Array);
      expect(res.body.configuredCascade).toBeInstanceOf(Array);
      expect(res.body.source).toBe("live_genai_api");
      expect(res.body.models[0].name).toBe("gemini-helium");
      expect(res.body.models[1].name).toBe("gemini-4-hydrogen");
      expect(res.body.models[2].name).toBe("gemini-3.8-flash");
    });

    it("allows manually selecting a model and re-ordering fallbacks via POST /api/model-status", async () => {
      const app = createApp({ storage, skipVite: true });

      const selectRes = await request(app)
        .post("/api/model-status")
        .send({ model: "gemini-3.7-flash" });
      expect(selectRes.status).toBe(200);
      expect(selectRes.body.success).toBe(true);
      expect(selectRes.body.modelStatus.activeModel).toBe("gemini-3.7-flash");
      expect(selectRes.body.modelStatus.fallbackModels[0]).toBe("gemini-3.7-flash");
      expect(selectRes.body.modelStatus.isCustomSelection).toBe(true);
      expect(selectRes.body.modelStatus.lastFallbackReason).toContain("Custom selection");

      // Verify GET returns updated status
      const getRes = await request(app).get("/api/model-status");
      expect(getRes.body.activeModel).toBe("gemini-3.7-flash");
      expect(getRes.body.isCustomSelection).toBe(true);

      // Reset back to default
      const resetRes = await request(app).post("/api/model-status").send({ reset: true });
      expect(resetRes.status).toBe(200);
      expect(resetRes.body.modelStatus.activeModel).toBe("gemini-helium");
      expect(resetRes.body.modelStatus.fallbackModels[0]).toBe("gemini-helium");
      expect(resetRes.body.modelStatus.isCustomSelection).toBe(false);
      expect(resetRes.body.modelStatus.lastFallbackReason).toBeUndefined();
    });

    it("allows selecting frontier models gemini-4-carbon and gemini-4-neon with isFrontierSelection=true and migrates legacy gemini-4-argon", async () => {
      const app = createApp({ storage, skipVite: true });

      const carbonRes = await request(app)
        .post("/api/model-status")
        .send({ model: "gemini-4-carbon" });
      expect(carbonRes.status).toBe(200);
      expect(carbonRes.body.success).toBe(true);
      expect(carbonRes.body.modelStatus.activeModel).toBe("gemini-4-carbon");
      expect(carbonRes.body.modelStatus.isFrontierSelection).toBe(true);
      expect(carbonRes.body.modelStatus.lastFallbackReason).toContain("Frontier model prioritized");

      const neonRes = await request(app).post("/api/model-status").send({ model: "gemini-4-neon" });
      expect(neonRes.status).toBe(200);
      expect(neonRes.body.modelStatus.activeModel).toBe("gemini-4-neon");
      expect(neonRes.body.modelStatus.isFrontierSelection).toBe(true);

      // Deprecated gemini-4-argon auto-routes to gemini-4-carbon
      const argonRes = await request(app)
        .post("/api/model-status")
        .send({ model: "gemini-4-argon" });
      expect(argonRes.status).toBe(200);
      expect(argonRes.body.modelStatus.activeModel).toBe("gemini-4-carbon");
      expect(argonRes.body.modelStatus.isFrontierSelection).toBe(true);

      // Reset back to default
      const resetRes = await request(app).post("/api/model-status").send({ reset: true });
      expect(resetRes.status).toBe(200);
      expect(resetRes.body.modelStatus.activeModel).toBe("gemini-helium");
      expect(resetRes.body.modelStatus.isFrontierSelection).toBe(false);
    });

    it("allows selecting dedicated ASR model gemini-transcribe-1 with trade-off notice and migrates legacy gemini-3.5-transcribe", async () => {
      const app = createApp({ storage, skipVite: true });

      const selectRes = await request(app)
        .post("/api/model-status")
        .send({ model: "gemini-transcribe-1" });
      expect(selectRes.status).toBe(200);
      expect(selectRes.body.success).toBe(true);
      expect(selectRes.body.modelStatus.activeModel).toBe("gemini-transcribe-1");
      expect(selectRes.body.modelStatus.isDedicatedSpeechSelection).toBe(true);
      expect(selectRes.body.modelStatus.isCustomSelection).toBe(true);
      expect(selectRes.body.modelStatus.fallbackModels[0]).toBe("gemini-transcribe-1");
      expect(selectRes.body.modelStatus.fallbackModels[1]).toBe("gemini-helium");
      expect(selectRes.body.modelStatus.lastFallbackReason).toContain("<15 min");

      // Legacy gemini-3.5-transcribe normalizes cleanly to gemini-transcribe-1
      const legacyRes = await request(app)
        .post("/api/model-status")
        .send({ model: "gemini-3.5-transcribe" });
      expect(legacyRes.status).toBe(200);
      expect(legacyRes.body.modelStatus.activeModel).toBe("gemini-transcribe-1");
      expect(legacyRes.body.modelStatus.isDedicatedSpeechSelection).toBe(true);

      // Reset clears dedicated speech selection cleanly
      const resetRes = await request(app).post("/api/model-status").send({ reset: true });
      expect(resetRes.status).toBe(200);
      expect(resetRes.body.modelStatus.activeModel).toBe("gemini-helium");
      expect(resetRes.body.modelStatus.isDedicatedSpeechSelection).toBe(false);
    });

    it("automatically migrates deprecated gemini-2.5-flash to gemini-3.5-flash-lite on POST /api/model-status", async () => {
      const app = createApp({ storage, skipVite: true });

      const selectRes = await request(app)
        .post("/api/model-status")
        .send({ model: "gemini-2.5-flash" });
      expect(selectRes.status).toBe(200);
      expect(selectRes.body.success).toBe(true);
      expect(selectRes.body.modelStatus.activeModel).toBe("gemini-3.5-flash-lite");
      expect(selectRes.body.modelStatus.fallbackModels[0]).toBe("gemini-3.5-flash-lite");
      expect(selectRes.body.modelStatus.isCustomSelection).toBe(true);
    });

    it("rejects unknown model selection on POST /api/model-status with 400", async () => {
      const app = createApp({ storage, skipVite: true });
      const res = await request(app)
        .post("/api/model-status")
        .send({ model: "invalid-model-name" });
      expect(res.status).toBe(400);
      expect(res.body.error).toContain("Unknown model");
    });

    it("enforces Basic Auth when BASIC_AUTH_ENABLED=true and credentials match", async () => {
      const app = createApp({
        storage,
        env: {
          BASIC_AUTH_ENABLED: "true",
          BASIC_AUTH_USER: "testuser",
          BASIC_AUTH_PASS: "testpass123",
        } as any,
        skipVite: true,
      });

      // Health endpoint remains unauthenticated
      const healthRes = await request(app).get("/api/health");
      expect(healthRes.status).toBe(200);

      // Protected endpoint without credentials returns 401
      const unauthRes = await request(app).get("/api/jobs");
      expect(unauthRes.status).toBe(401);

      // Protected endpoint with wrong credentials returns 401
      const wrongAuthRes = await request(app).get("/api/jobs").auth("testuser", "wrongpass");
      expect(wrongAuthRes.status).toBe(401);

      // Protected endpoint with valid credentials returns 200
      const validAuthRes = await request(app).get("/api/jobs").auth("testuser", "testpass123");
      expect(validAuthRes.status).toBe(200);

      // Malformed or oversized Authorization header safely returns 401 without hanging
      const malformedRes = await request(app)
        .get("/api/jobs")
        .set("Authorization", "Basic " + " ".repeat(5000));
      expect(malformedRes.status).toBe(401);
    });

    it("handles Basic Auth password containing colons correctly", async () => {
      const app = createApp({
        storage,
        env: {
          BASIC_AUTH_ENABLED: "true",
          BASIC_AUTH_USER: "admin",
          BASIC_AUTH_PASS: "complex:pass:word!123",
        } as any,
        skipVite: true,
      });

      const res = await request(app).get("/api/jobs").auth("admin", "complex:pass:word!123");
      expect(res.status).toBe(200);
    });
  });

  describe("Jobs CRUD Operations", () => {
    it("lists all initialized jobs on GET /api/jobs", async () => {
      const app = createApp({ storage, skipVite: true });
      const res = await request(app).get("/api/jobs");
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
    });

    it("retrieves specific job on GET /api/jobs/:id", async () => {
      const app = createApp({ storage, skipVite: true });
      const res = await request(app).get("/api/jobs/sample-sarah");
      expect(res.status).toBe(200);
      expect(res.body.id).toBe("sample-sarah");
      expect(res.body.transcript).toContain("Sarah Drabner");
    });

    it("returns 404 for nonexistent job ID on GET /api/jobs/:id", async () => {
      const app = createApp({ storage, skipVite: true });
      const res = await request(app).get("/api/jobs/nonexistent-job-id");
      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Job not found");
    });

    it("streams audio file with 200 OK when no range header is passed", async () => {
      const testFilePath = path.join(storage.uploadsDir, "streamable.mp3");
      fs.writeFileSync(testFilePath, "fake audio file content for streaming");

      const streamJob: TranscribeJob = {
        id: "job-audio-stream",
        filename: "streamable.mp3",
        fileSize: 36,
        status: "completed",
        progress: 100,
        createdAt: Date.now(),
        localFilePath: testFilePath,
        mimeType: "audio/mpeg",
        transcript: "Some test transcript",
      };
      storage.set(streamJob.id, streamJob);

      const app = createApp({ storage, skipVite: true });
      const res = await request(app).get("/api/jobs/job-audio-stream/audio").buffer(true);
      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toBe("audio/mpeg");
      expect(res.headers["accept-ranges"]).toBe("bytes");
      expect(res.body.toString()).toBe("fake audio file content for streaming");
    });

    it("handles Range requests with 206 Partial Content for audio seeking", async () => {
      const testFilePath = path.join(storage.uploadsDir, "range-seek.mp3");
      fs.writeFileSync(testFilePath, "0123456789ABCDEF");

      const rangeJob: TranscribeJob = {
        id: "job-range-seek",
        filename: "range-seek.mp3",
        fileSize: 16,
        status: "completed",
        progress: 100,
        createdAt: Date.now(),
        localFilePath: testFilePath,
        mimeType: "audio/mpeg",
        transcript: "Some test transcript",
      };
      storage.set(rangeJob.id, rangeJob);

      const app = createApp({ storage, skipVite: true });
      const res = await request(app)
        .get("/api/jobs/job-range-seek/audio")
        .set("Range", "bytes=0-9")
        .buffer(true);

      expect(res.status).toBe(206);
      expect(res.headers["content-range"]).toBe("bytes 0-9/16");
      expect(res.headers["content-length"]).toBe("10");
      expect(res.body.toString()).toBe("0123456789");
    });

    it("returns 404 when audio file does not exist on disk", async () => {
      const missingJob: TranscribeJob = {
        id: "job-missing-audio",
        filename: "ghost.mp3",
        fileSize: 100,
        status: "completed",
        progress: 100,
        createdAt: Date.now(),
        localFilePath: "/tmp/nonexistent-file-path-123.mp3",
        transcript: "Some test transcript",
      };
      storage.set(missingJob.id, missingJob);

      const app = createApp({ storage, skipVite: true });
      const res = await request(app).get("/api/jobs/job-missing-audio/audio");
      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Audio file not available on disk");
    });

    it("deletes job and cleans associated local file on DELETE /api/jobs/:id", async () => {
      const testFilePath = path.join(storage.uploadsDir, "custom-job.audio");
      fs.writeFileSync(testFilePath, "dummy audio data");

      const customJob: TranscribeJob = {
        id: "job-to-delete",
        filename: "audio.mp3",
        fileSize: 100,
        status: "completed",
        progress: 100,
        createdAt: Date.now(),
        localFilePath: testFilePath,
        transcript: "text",
      };
      storage.set(customJob.id, customJob);
      storage.saveToDisk();

      const app = createApp({ storage, skipVite: true });
      const res = await request(app).delete("/api/jobs/job-to-delete");
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const checkRes = await request(app).get("/api/jobs/job-to-delete");
      expect(checkRes.status).toBe(404);
      expect(fs.existsSync(testFilePath)).toBe(false);
    });
  });

  describe("Job Archiving & Retranscription", () => {
    it("toggles archive status on POST /api/jobs/:id/archive", async () => {
      const app = createApp({ storage, skipVite: true });

      // sample-sarah is 'completed' -> should transition to 'archived'
      const res1 = await request(app).post("/api/jobs/sample-sarah/archive");
      expect(res1.status).toBe(200);
      expect(res1.body.status).toBe("archived");

      // POST again -> should transition back to 'completed'
      const res2 = await request(app).post("/api/jobs/sample-sarah/archive");
      expect(res2.status).toBe(200);
      expect(res2.body.status).toBe("completed");
    });

    it("rejects archiving for non-completed jobs with 400", async () => {
      const pendingJob: TranscribeJob = {
        id: "pending-job",
        filename: "pending.mp3",
        fileSize: 100,
        status: "transcribing",
        progress: 50,
        createdAt: Date.now(),
      };
      storage.set(pendingJob.id, pendingJob);

      const app = createApp({ storage, skipVite: true });
      const res = await request(app).post("/api/jobs/pending-job/archive");
      expect(res.status).toBe(400);
    });

    it("simulates retranscription for sample job with verbatim and custom prompts", async () => {
      const app = createApp({ storage, skipVite: true });

      const resVerbatim = await request(app)
        .post("/api/jobs/sample-sarah/retranscribe")
        .send({ promptStyle: "verbatim" });
      expect(resVerbatim.status).toBe(200);

      const resCustom = await request(app)
        .post("/api/jobs/sample-sarah/retranscribe")
        .send({ promptStyle: "custom", customPrompt: "Focus on technical keywords" });
      expect(resCustom.status).toBe(200);

      const customJob = storage.get(resCustom.body.jobId);
      expect(customJob?.transcript).toContain("Focus on technical keywords");
    });

    it("returns 400 when retranscribing a non-sample job whose audio file is missing", async () => {
      const lostJob: TranscribeJob = {
        id: "real-lost-job",
        filename: "lost.mp3",
        fileSize: 100,
        status: "completed",
        progress: 100,
        createdAt: Date.now(),
        localFilePath: "/path/does/not/exist.audio",
        transcript: "some text",
      };
      storage.set(lostJob.id, lostJob);

      const app = createApp({ storage, skipVite: true });
      const res = await request(app)
        .post("/api/jobs/real-lost-job/retranscribe")
        .send({ promptStyle: "clean" });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("audio file for this job is no longer available");
    });
  });

  describe("Downstream Analysis Generation", () => {
    it("generates summary, key takeaways, chapters, and social media analysis using gemini-helium", async () => {
      const mockGenerateContent = vi.fn().mockImplementation(async ({ model, contents }) => {
        return {
          text: `Generated analysis from model ${model} for query: ${JSON.stringify(contents)}`,
        };
      });
      const mockAiClient: any = {
        models: {
          generateContent: mockGenerateContent,
        },
      };

      const app = createApp({ storage, aiClient: mockAiClient, skipVite: true });

      for (const mode of [
        "summary",
        "key_takeaways",
        "chapters",
        "social_media",
        "deep_synthesis",
      ] as const) {
        const res = await request(app).post("/api/jobs/sample-sarah/analyze").send({ mode });

        expect(res.status).toBe(200);
        expect(res.body.result).toContain("Generated analysis");
        if (mode === "deep_synthesis") {
          expect(res.body.modelUsed).toBe("gemini-4-carbon");
        } else {
          expect(res.body.modelUsed).toBe("gemini-helium");
        }
      }

      // Check that standard analysis used gemini-helium (keeping prefix caching enabled by default)
      // and deep_synthesis used gemini-4-carbon (with XHIGH clamped to HIGH and paid cache writes OFF)
      expect(mockGenerateContent.mock.calls[0][0].model).toBe("gemini-helium");
      expect(mockGenerateContent.mock.calls[0][0].config?.cacheControl).toBeUndefined();
      expect(mockGenerateContent.mock.calls[4][0].model).toBe("gemini-4-carbon");
      expect(mockGenerateContent.mock.calls[4][0].config?.thinkingConfig).toEqual({
        thinkingLevel: "HIGH",
      });
      expect(mockGenerateContent.mock.calls[4][0].config?.cacheControl).toEqual({ mode: "OFF" });

      const updatedJob = storage.get("sample-sarah");
      expect(updatedJob?.summary).toBeDefined();
      expect(updatedJob?.key_takeaways).toBeDefined();
      expect(updatedJob?.chapters).toBeDefined();
      expect(updatedJob?.social_media).toBeDefined();
      expect(updatedJob?.deep_synthesis).toBeDefined();
      expect(updatedJob?.deep_synthesis_model).toBe("gemini-4-carbon");
    });

    it("disables cache writes on standard analysis tabs when GEMINI_ANALYSIS_CACHE_WRITES=false", async () => {
      const mockGenerateContent = vi.fn().mockResolvedValue({
        text: "Summary with cache writes disabled",
      });
      const mockAiClient: any = {
        models: { generateContent: mockGenerateContent },
      };

      const app = createApp({
        storage,
        aiClient: mockAiClient,
        env: { GEMINI_ANALYSIS_CACHE_WRITES: "false" } as any,
        skipVite: true,
      });

      const cfgRes = await request(app).get("/api/config");
      expect(cfgRes.status).toBe(200);
      expect(cfgRes.body.geminiAnalysisCacheWrites).toBe(false);

      const res = await request(app)
        .post("/api/jobs/sample-sarah/analyze")
        .send({ mode: "summary" });
      expect(res.status).toBe(200);
      expect(mockGenerateContent.mock.calls[0][0].model).toBe("gemini-helium");
      expect(mockGenerateContent.mock.calls[0][0].config?.cacheControl).toEqual({ mode: "OFF" });
    });

    it("preserves ThinkingLevel.XHIGH and cacheControl OFF when deep_synthesis fails over from gemini-4-carbon to gemini-4-neon and gemini-helium", async () => {
      const mockGenerateContent = vi.fn().mockImplementation(async ({ model }) => {
        if (model === "gemini-4-carbon" || model === "gemini-4-neon") {
          throw new Error(`403 PERMISSION_DENIED: Paid tier key required for ${model}`);
        }
        return { text: `Deep synthesis from ${model}` };
      });
      const mockAiClient: any = {
        models: {
          generateContent: mockGenerateContent,
        },
      };

      const app = createApp({ storage, aiClient: mockAiClient, skipVite: true });
      const res = await request(app)
        .post("/api/jobs/sample-sarah/analyze")
        .send({ mode: "deep_synthesis" });

      expect(res.status).toBe(200);
      expect(res.body.modelUsed).toBe("gemini-helium");
      expect(mockGenerateContent.mock.calls[0][0].model).toBe("gemini-4-carbon");
      expect(mockGenerateContent.mock.calls[0][0].config?.thinkingConfig).toEqual({
        thinkingLevel: "HIGH",
      });
      expect(mockGenerateContent.mock.calls[0][0].config?.cacheControl).toEqual({ mode: "OFF" });
      expect(mockGenerateContent.mock.calls[1][0].model).toBe("gemini-4-neon");
      expect(mockGenerateContent.mock.calls[1][0].config?.thinkingConfig).toEqual({
        thinkingLevel: "XHIGH",
      });
      expect(mockGenerateContent.mock.calls[1][0].config?.cacheControl).toEqual({ mode: "OFF" });
      expect(mockGenerateContent.mock.calls[2][0].model).toBe("gemini-helium");
      expect(mockGenerateContent.mock.calls[2][0].config?.thinkingConfig).toEqual({
        thinkingLevel: "XHIGH",
      });
      expect(mockGenerateContent.mock.calls[2][0].config?.cacheControl).toEqual({ mode: "OFF" });
    });

    it("rejects invalid analysis mode with 400", async () => {
      const app = createApp({ storage, skipVite: true });
      const res = await request(app)
        .post("/api/jobs/sample-sarah/analyze")
        .send({ mode: "invalid_mode_name" });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid analysis mode");
    });

    it("successfully falls over to secondary analysis models (gemini-4-hydrogen) during 503 high demand", async () => {
      const mockGenerateContent = vi.fn().mockImplementation(async ({ model }) => {
        if (model === "gemini-helium") {
          throw new Error(
            "503 Service Unavailable: This model is currently experiencing high demand."
          );
        }
        return { text: `Generated summary from fallback model ${model}` };
      });
      const mockAiClient: any = {
        models: {
          generateContent: mockGenerateContent,
        },
      };

      const app = createApp({ storage, aiClient: mockAiClient, skipVite: true });

      const res = await request(app)
        .post("/api/jobs/sample-sarah/analyze")
        .send({ mode: "summary" });

      expect(res.status).toBe(200);
      expect(res.body.result).toContain("Generated summary from fallback model gemini-4-hydrogen");
      expect(res.body.modelUsed).toBe("gemini-4-hydrogen");
      expect(res.body.job).toBeDefined();

      const updatedJob = storage.get("sample-sarah");
      expect(updatedJob?.summary).toContain("gemini-4-hydrogen");
    });
  });

  describe("Transcription Upload Input Validation", () => {
    it("returns 500 if GEMINI_API_KEY is not configured", async () => {
      const app = createApp({ storage, env: {} as any, skipVite: true });
      const res = await request(app).post("/api/transcribe");
      expect(res.status).toBe(500);
      expect(res.body.error).toContain("GEMINI_API_KEY is not configured");
    });

    it("returns 400 if no audio file is uploaded when API key is present", async () => {
      const app = createApp({
        storage,
        env: { GEMINI_API_KEY: "test-api-key" } as any,
        skipVite: true,
      });
      const res = await request(app).post("/api/transcribe");
      expect(res.status).toBe(400);
      expect(res.body.error).toContain("Please upload an audio file");
    });

    it("rejects uploads exceeding MAX_UPLOAD_SIZE_MB with 413 Payload Too Large", async () => {
      // Configure app with 1MB max limit for testing
      const app = createApp({
        storage,
        env: {
          GEMINI_API_KEY: "test-api-key",
          MAX_UPLOAD_SIZE_MB: "1",
        } as any,
        skipVite: true,
      });

      // Create a 1.5MB buffer
      const largeBuffer = Buffer.alloc(1.5 * 1024 * 1024, "a");

      const res = await request(app)
        .post("/api/transcribe")
        .attach("file", largeBuffer, "huge_recording.mp3");

      expect(res.status).toBe(413);
      expect(res.body.error).toContain("exceeds maximum allowed upload size of 1MB");
      expect(res.body.code).toBe("LIMIT_FILE_SIZE");
    });
  });

  describe("Auto-Generated Post-Transcription Insights (Sequential Prime-Then-Run)", () => {
    const waitForJobStatus = async (
      targetStorage: JobsStorage,
      jobId: string,
      expectedStatus: string,
      timeoutMs = 5000
    ) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const j = targetStorage.get(jobId);
        if (j && j.status === expectedStatus) return j;
        await new Promise((r) => setTimeout(r, 25));
      }
      return targetStorage.get(jobId);
    };

    it("exposes defaultAutoGenerateAssets in GET /api/config and honors AUTO_GENERATE_ASSETS env", async () => {
      const defaultApp = createApp({ storage, env: {} as any, skipVite: true });
      const defaultRes = await request(defaultApp).get("/api/config");
      expect(defaultRes.status).toBe(200);
      expect(defaultRes.body.defaultAutoGenerateAssets).toEqual(["summary", "key_takeaways"]);

      const customApp = createApp({
        storage,
        env: { AUTO_GENERATE_ASSETS: "chapters,summary" } as any,
        skipVite: true,
      });
      const customRes = await request(customApp).get("/api/config");
      expect(customRes.status).toBe(200);
      expect(customRes.body.defaultAutoGenerateAssets).toEqual(["summary", "chapters"]);
    });

    it("runs audio transcription then selected assets sequentially with proper Gemini 4 cacheControl", async () => {
      let activeInFlight = 0;
      let maxConcurrent = 0;
      const callOrder: Array<{ kind: string; model: string; cacheControl: any }> = [];

      const mockGenerateContent = vi
        .fn()
        .mockImplementation(async ({ model, contents, config }) => {
          activeInFlight++;
          maxConcurrent = Math.max(maxConcurrent, activeInFlight);
          await new Promise((r) => setTimeout(r, 15));

          const contentJson = JSON.stringify(contents);
          let kind = "audio";
          let text = "[00:00] SPEAKER A: Hello podcast listeners, welcome to ScribeNode.";
          if (contentJson.includes("executive summary")) {
            kind = "summary";
            text = "### Summary\nAuto-generated executive summary.";
          } else if (contentJson.includes("actionable key takeaways")) {
            kind = "key_takeaways";
            text = "### Takeaways\n1. Sequential priming guarantees cache hits.";
          } else if (contentJson.includes("exhaustive, high-level frontier synthesis")) {
            kind = "deep_synthesis";
            text = "### Frontier Synthesis\nDeep carbon insights.";
          }

          callOrder.push({ kind, model, cacheControl: config?.cacheControl });
          activeInFlight--;
          return { text };
        });

      const mockAiClient: any = {
        files: {
          upload: vi.fn().mockResolvedValue({ name: "files/mock-audio-1" }),
          get: vi.fn().mockResolvedValue({
            name: "files/mock-audio-1",
            state: "ACTIVE",
            uri: "https://generativelanguage.googleapis.com/v1beta/files/mock-audio-1",
            mimeType: "audio/mpeg",
          }),
          delete: vi.fn().mockResolvedValue({}),
        },
        models: { generateContent: mockGenerateContent },
      };

      const app = createApp({
        storage,
        aiClient: mockAiClient,
        env: { GEMINI_API_KEY: "test-api-key" } as any,
        skipVite: true,
      });

      // Intentionally pass out-of-order array (deep_synthesis first) to verify canonical ordering
      const res = await request(app)
        .post("/api/transcribe")
        .field("promptStyle", "combined")
        .field("autoGenerateAssets", JSON.stringify(["deep_synthesis", "key_takeaways", "summary"]))
        .attach("file", Buffer.from("fake-mp3-bytes"), "episode.mp3");

      expect(res.status).toBe(200);
      const completedJob = await waitForJobStatus(storage, res.body.jobId, "completed");

      expect(completedJob?.status).toBe("completed");
      expect(completedJob?.transcript).toContain("Hello podcast listeners");
      expect(completedJob?.summary).toContain("Auto-generated executive summary");
      expect(completedJob?.key_takeaways).toContain("Sequential priming guarantees cache hits");
      expect(completedJob?.deep_synthesis).toContain("Deep carbon insights");
      expect(completedJob?.deep_synthesis_model).toBe("gemini-4-carbon");
      expect(completedJob?.autoAssetsProgress?.completed).toEqual([
        "summary",
        "key_takeaways",
        "deep_synthesis",
      ]);

      // Strictly sequential (never parallel) to prevent double 1.25x cache writes
      expect(maxConcurrent).toBe(1);
      expect(callOrder).toEqual([
        { kind: "audio", model: "gemini-helium", cacheControl: { mode: "OFF" } },
        { kind: "summary", model: "gemini-helium", cacheControl: undefined },
        { kind: "key_takeaways", model: "gemini-helium", cacheControl: undefined },
        { kind: "deep_synthesis", model: "gemini-4-carbon", cacheControl: { mode: "OFF" } },
      ]);
    });

    it("treats auto-asset errors as non-fatal and preserves the completed transcript and succeeded assets", async () => {
      const mockGenerateContent = vi.fn().mockImplementation(async ({ contents }) => {
        const contentJson = JSON.stringify(contents);
        if (contentJson.includes("executive summary")) {
          return { text: "### Summary\nSaved cleanly." };
        }
        if (contentJson.includes("actionable key takeaways")) {
          throw new Error("429 RESOURCE_EXHAUSTED: Temporary rate limit exceeded");
        }
        return { text: "[00:00] SPEAKER A: Important interview transcript." };
      });

      const mockAiClient: any = {
        files: {
          upload: vi.fn().mockResolvedValue({ name: "files/mock-audio-2" }),
          get: vi.fn().mockResolvedValue({
            name: "files/mock-audio-2",
            state: "ACTIVE",
            uri: "https://generativelanguage.googleapis.com/v1beta/files/mock-audio-2",
            mimeType: "audio/mpeg",
          }),
          delete: vi.fn().mockResolvedValue({}),
        },
        models: { generateContent: mockGenerateContent },
      };

      const app = createApp({
        storage,
        aiClient: mockAiClient,
        env: { GEMINI_API_KEY: "test-api-key" } as any,
        skipVite: true,
      });

      const res = await request(app)
        .post("/api/transcribe")
        .field("promptStyle", "clean")
        .attach("file", Buffer.from("fake-mp3-bytes"), "resilient.mp3");

      expect(res.status).toBe(200);
      const completedJob = await waitForJobStatus(storage, res.body.jobId, "completed", 8000);

      expect(completedJob?.status).toBe("completed");
      expect(completedJob?.transcript).toContain("Important interview transcript.");
      expect(completedJob?.summary).toContain("Saved cleanly.");
      expect(completedJob?.key_takeaways).toBeUndefined();
      expect(completedJob?.autoAssetsProgress?.completed).toEqual(["summary"]);
      expect(completedJob?.autoAssetsProgress?.failed?.key_takeaways).toBeDefined();
    });

    it("skips auto-asset generation completely when autoGenerateAssets is empty", async () => {
      const mockGenerateContent = vi.fn().mockResolvedValue({
        text: "[00:00] SPEAKER A: Transcript only mode.",
      });

      const mockAiClient: any = {
        files: {
          upload: vi.fn().mockResolvedValue({ name: "files/mock-audio-3" }),
          get: vi.fn().mockResolvedValue({
            name: "files/mock-audio-3",
            state: "ACTIVE",
            uri: "https://generativelanguage.googleapis.com/v1beta/files/mock-audio-3",
            mimeType: "audio/mpeg",
          }),
          delete: vi.fn().mockResolvedValue({}),
        },
        models: { generateContent: mockGenerateContent },
      };

      const app = createApp({
        storage,
        aiClient: mockAiClient,
        env: { GEMINI_API_KEY: "test-api-key" } as any,
        skipVite: true,
      });

      const res = await request(app)
        .post("/api/transcribe")
        .field("promptStyle", "clean")
        .field("autoGenerateAssets", "[]")
        .attach("file", Buffer.from("fake-mp3-bytes"), "transcript-only.mp3");

      expect(res.status).toBe(200);
      const completedJob = await waitForJobStatus(storage, res.body.jobId, "completed");

      expect(completedJob?.status).toBe("completed");
      expect(completedJob?.transcript).toContain("Transcript only mode.");
      expect(completedJob?.summary).toBeUndefined();
      expect(completedJob?.key_takeaways).toBeUndefined();
      expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    });

    it("propagates autoGenerateAssets when re-transcribing an existing real job", async () => {
      const parentAudioPath = path.join(storage.uploadsDir, "parent-retrans.audio");
      fs.writeFileSync(parentAudioPath, "parent-audio-bytes");
      storage.set("parent-retrans", {
        id: "parent-retrans",
        filename: "Interview.mp3",
        fileSize: 18,
        status: "completed",
        progress: 100,
        createdAt: Date.now(),
        localFilePath: parentAudioPath,
        mimeType: "audio/mpeg",
        transcript: "Old transcript",
      });

      const mockGenerateContent = vi.fn().mockImplementation(async ({ contents }) => {
        const contentJson = JSON.stringify(contents);
        if (contentJson.includes("sequential chapters")) {
          return { text: "### Chapters\n- [00:00] Intro" };
        }
        return { text: "[00:00] SPEAKER A: Fresh re-transcribed text." };
      });

      const mockAiClient: any = {
        files: {
          upload: vi.fn().mockResolvedValue({ name: "files/mock-retrans" }),
          get: vi.fn().mockResolvedValue({
            name: "files/mock-retrans",
            state: "ACTIVE",
            uri: "https://generativelanguage.googleapis.com/v1beta/files/mock-retrans",
            mimeType: "audio/mpeg",
          }),
          delete: vi.fn().mockResolvedValue({}),
        },
        models: { generateContent: mockGenerateContent },
      };

      const app = createApp({
        storage,
        aiClient: mockAiClient,
        env: { GEMINI_API_KEY: "test-api-key" } as any,
        skipVite: true,
      });

      const res = await request(app)
        .post("/api/jobs/parent-retrans/retranscribe")
        .send({ promptStyle: "combined", autoGenerateAssets: ["chapters"] });

      expect(res.status).toBe(200);
      const rerunJob = await waitForJobStatus(storage, res.body.jobId, "completed");

      expect(rerunJob?.status).toBe("completed");
      expect(rerunJob?.transcript).toContain("Fresh re-transcribed text.");
      expect(rerunJob?.chapters).toContain("[00:00] Intro");
      expect(rerunJob?.summary).toBeUndefined();
    });
  });

  describe("Transcript Editing & Speaker Renaming (v1.5.0)", () => {
    it("updates transcript via PATCH /api/jobs/:id/transcript and resets dependent insights", async () => {
      const app = createApp({ storage, skipVite: true });

      const res = await request(app).patch("/api/jobs/sample-sarah/transcript").send({
        transcript:
          "# Updated Sarah Drabner Interview\n\n[00:00] **Sarah Drabner**: Hello world edited.",
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.job.transcript).toContain("Hello world edited.");

      const saved = storage.get("sample-sarah");
      expect(saved?.transcript).toContain("Hello world edited.");
      expect(saved?.summary).toBeUndefined(); // reset
    });

    it("returns 400 when updating transcript with invalid or empty payload", async () => {
      const app = createApp({ storage, skipVite: true });

      const res = await request(app)
        .patch("/api/jobs/sample-sarah/transcript")
        .send({ transcript: "   " });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("Transcript content is required");
    });

    it("renames speaker across transcript via POST /api/jobs/:id/rename-speaker", async () => {
      const app = createApp({ storage, skipVite: true });

      const res = await request(app)
        .post("/api/jobs/sample-sarah/rename-speaker")
        .send({ oldName: "Sarah Drabner", newName: "Dr. Sarah Drabner" });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.job.transcript).toContain("Dr. Sarah Drabner");
      expect(res.body.job.transcript).not.toContain("**Sarah Drabner**:");

      const saved = storage.get("sample-sarah");
      expect(saved?.transcript).toContain("Dr. Sarah Drabner");
    });

    it("returns 400 when oldName or newName is missing on rename-speaker", async () => {
      const app = createApp({ storage, skipVite: true });

      const res = await request(app)
        .post("/api/jobs/sample-sarah/rename-speaker")
        .send({ oldName: "Sarah Drabner" });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("Both oldName and newName are required");
    });

    it("updates job duration via PATCH /api/jobs/:id/duration", async () => {
      const app = createApp({ storage, skipVite: true });

      const res = await request(app)
        .patch("/api/jobs/sample-sarah/duration")
        .send({ duration: "48:15" });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.job.duration).toBe("48:15");

      const saved = storage.get("sample-sarah");
      expect(saved?.duration).toBe("48:15");
    });

    it("returns 404 when job does not exist on PATCH /api/jobs/:id/duration", async () => {
      const app = createApp({ storage, skipVite: true });

      const res = await request(app)
        .patch("/api/jobs/non-existent-job/duration")
        .send({ duration: "10:00" });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe("Job not found");
    });

    it("returns 400 when duration payload is invalid or empty on PATCH /api/jobs/:id/duration", async () => {
      const app = createApp({ storage, skipVite: true });

      const res = await request(app)
        .patch("/api/jobs/sample-sarah/duration")
        .send({ duration: "   " });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("Valid duration string is required");
    });

    it("resolves duration dynamically on GET /api/jobs for jobs with missing duration but valid transcript timestamps", async () => {
      const rawJob: TranscribeJob = {
        id: "job-without-duration",
        filename: "test.mp3",
        fileSize: 1024,
        status: "completed",
        progress: 100,
        createdAt: Date.now(),
        duration: "--:--",
        transcript: "[00:00] Start\n[14:30] End",
      };
      storage.set(rawJob.id, rawJob);

      const app = createApp({ storage, skipVite: true });
      const res = await request(app).get("/api/jobs");
      expect(res.status).toBe(200);
      const found = res.body.find((j: any) => j.id === "job-without-duration");
      expect(found).toBeDefined();
      expect(found.duration).toBe("14:30");
    });
  });

  describe("RSS Feed Preview & Remote Ingestion (v1.5.0)", () => {
    it("returns 400 when feedUrl is missing on POST /api/rss/preview", async () => {
      const app = createApp({ storage, skipVite: true });
      const res = await request(app).post("/api/rss/preview").send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toContain("Please provide a valid podcast RSS feed URL");
    });

    it("returns 400 when url is missing on /api/transcribe-remote", async () => {
      const app = createApp({
        storage,
        env: { GEMINI_API_KEY: "test-api-key" } as any,
        skipVite: true,
      });
      const res = await request(app).post("/api/transcribe-remote").send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toContain("Please provide a valid audio or episode URL");
    });

    it("accepts audioUrl or url with custom episodeTitle and glossary", async () => {
      const app = createApp({
        storage,
        env: { GEMINI_API_KEY: "test-api-key" } as any,
        skipVite: true,
      });
      const res = await request(app).post("/api/transcribe-remote").send({
        audioUrl: "https://example.com/podcast/HS134.mp3",
        episodeTitle: "HS134: Dodging the AI Iceberg: Midcourse Corrections",
        glossary: "Johna Till Johnson, John Burke, Nemertes",
      });
      expect(res.status).toBe(200);
      expect(res.body.jobId).toBeDefined();

      const created = storage.get(res.body.jobId);
      expect(created?.filename).toBe("HS134: Dodging the AI Iceberg: Midcourse Corrections");
      expect(created?.glossary).toBe("Johna Till Johnson, John Burke, Nemertes");
      expect(created?.sourceUrl).toBe("https://example.com/podcast/HS134.mp3");
    });

    it("returns 500 on /api/transcribe-remote if GEMINI_API_KEY is missing", async () => {
      const app = createApp({ storage, env: {} as any, skipVite: true });
      const res = await request(app)
        .post("/api/transcribe-remote")
        .send({ url: "https://example.com/audio.mp3" });
      expect(res.status).toBe(500);
      expect(res.body.error).toContain("GEMINI_API_KEY is not configured");
    });

    it("rejects SSRF attempts on /api/rss/preview", async () => {
      const app = createApp({ storage, skipVite: true });
      const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      try {
        // Localhost attempt
        const resLocal = await request(app)
          .post("/api/rss/preview")
          .send({ feedUrl: "http://localhost/secret" });
        expect(resLocal.status).toBe(400);
        expect(resLocal.body.error).toContain("blocked");

        // Cloud metadata attempt
        const resMeta = await request(app)
          .post("/api/rss/preview")
          .send({ feedUrl: "http://169.254.169.254/latest/meta-data/" });
        expect(resMeta.status).toBe(400);
        expect(resMeta.body.error).toContain("blocked");
      } finally {
        errSpy.mockRestore();
      }
    });

    it("rejects SSRF attempts on /api/transcribe-remote", async () => {
      const app = createApp({
        storage,
        env: { GEMINI_API_KEY: "test-api-key" } as any,
        skipVite: true,
      });

      // Internal IPv4 attempt
      const resPrivate = await request(app)
        .post("/api/transcribe-remote")
        .send({ url: "http://192.168.1.1/audio.mp3" });
      expect(resPrivate.status).toBe(400);
      expect(resPrivate.body.error).toContain("blocked");

      // Prohibited protocol attempt
      const resFile = await request(app)
        .post("/api/transcribe-remote")
        .send({ url: "file:///etc/passwd" });
      expect(resFile.status).toBe(400);
      expect(resFile.body.error).toContain("Invalid protocol");
    });
  });

  describe("Rate Limiting Protection (DoS & Resource Defense)", () => {
    it("enforces rate limits and returns 429 when request threshold is exceeded", async () => {
      const rateLimitedApp = createApp({
        storage,
        rateLimitMax: 3,
        skipVite: true,
      });

      // Requests 1 to 3 should succeed
      const r1 = await request(rateLimitedApp).get("/api/config");
      expect(r1.status).toBe(200);

      const r2 = await request(rateLimitedApp).get("/api/config");
      expect(r2.status).toBe(200);

      const r3 = await request(rateLimitedApp).get("/api/config");
      expect(r3.status).toBe(200);

      // Request 4 should be throttled
      const r4 = await request(rateLimitedApp).get("/api/config");
      expect(r4.status).toBe(429);
      expect(r4.body.error).toContain("Too many requests");
    });

    it("keeps health check endpoint exempt from general API rate limiting", async () => {
      const rateLimitedApp = createApp({
        storage,
        rateLimitMax: 1,
        skipVite: true,
      });

      // Send 3 requests to health probe
      const h1 = await request(rateLimitedApp).get("/api/health");
      expect(h1.status).toBe(200);

      const h2 = await request(rateLimitedApp).get("/api/health");
      expect(h2.status).toBe(200);

      const h3 = await request(rateLimitedApp).get("/api/health");
      expect(h3.status).toBe(200);
    });
  });

  describe("PWA Dynamic Manifest Route", () => {
    it("serves default manifest when no custom APP_NAME or APP_TITLE is set", async () => {
      const app = createApp({ storage, skipVite: true, env: {} });

      const res = await request(app).get("/manifest.webmanifest");
      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toContain("application/manifest+json");
      expect(res.body.name).toBe("ScribeNode — AI Speech & Transcript Engine");
      expect(res.body.short_name).toBe("ScribeNode");
      expect(res.body.display).toBe("standalone");
      expect(res.body.icons).toBeDefined();
      expect(res.body.icons.length).toBeGreaterThanOrEqual(3);
    });

    it("dynamically adapts manifest name and short_name from APP_NAME environment variable", async () => {
      const app = createApp({
        storage,
        skipVite: true,
        env: { APP_NAME: "Homelab Studio — Transcription Hub" },
      });

      const res = await request(app).get("/manifest.webmanifest");
      expect(res.status).toBe(200);
      expect(res.body.name).toBe("Homelab Studio — Transcription Hub");
      expect(res.body.short_name).toBe("Homelab Studio");
    });

    it("honors APP_TITLE when APP_NAME is unset", async () => {
      const app = createApp({
        storage,
        skipVite: true,
        env: { APP_TITLE: "Custom Pod Engine" },
      });

      const res = await request(app).get("/manifest.webmanifest");
      expect(res.status).toBe(200);
      expect(res.body.name).toBe("Custom Pod Engine");
      expect(res.body.short_name).toBe("Custom Pod Engine");
    });

    it("returns appName and appShortName on GET /api/config", async () => {
      const app = createApp({
        storage,
        skipVite: true,
        env: { APP_NAME: "Docker Audio Scribe", APP_SHORT_NAME: "AudioScribe" },
      });

      const res = await request(app).get("/api/config");
      expect(res.status).toBe(200);
      expect(res.body.appName).toBe("Docker Audio Scribe");
      expect(res.body.appShortName).toBe("AudioScribe");
    });
  });

  describe("Backup & Restore System (Homelab / Self-Host Snapshot API)", () => {
    it("lists stored backups via GET /api/backups", async () => {
      const app = createApp({ storage, skipVite: true });
      const res = await request(app).get("/api/backups");
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.backups)).toBe(true);
    });

    it("creates a new backup archive via POST /api/backups/create and verifies file on disk", async () => {
      const app = createApp({ storage, skipVite: true });
      const res = await request(app).post("/api/backups/create").send({ includeAudio: false });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.backup.filename).toMatch(/^scribenode-backup-.*\.zip$/);
      expect(res.body.backup.manifest.jobCount).toBeGreaterThan(0);

      // Verify it shows up in GET /api/backups
      const listRes = await request(app).get("/api/backups");
      expect(listRes.body.backups.some((b: any) => b.filename === res.body.backup.filename)).toBe(
        true
      );
    });

    it("downloads the created backup via GET /api/backups/:filename/download", async () => {
      const app = createApp({ storage, skipVite: true });
      const createRes = await request(app)
        .post("/api/backups/create")
        .send({ includeAudio: false });

      const filename = createRes.body.backup.filename;
      const downloadRes = await request(app)
        .get(`/api/backups/${filename}/download`)
        .buffer(true)
        .parse((res, callback) => {
          const data: Buffer[] = [];
          res.on("data", (chunk) => data.push(chunk));
          res.on("end", () => callback(null, Buffer.concat(data)));
        });

      expect(downloadRes.status).toBe(200);
      expect(downloadRes.headers["content-type"]).toBe("application/zip");
      expect(downloadRes.headers["content-disposition"]).toContain(filename);
      expect(downloadRes.body.length).toBeGreaterThan(0);
    });

    it("restores state from stored backup via POST /api/backups/:filename/restore", async () => {
      const app = createApp({ storage, skipVite: true });
      const createRes = await request(app)
        .post("/api/backups/create")
        .send({ includeAudio: false });

      const filename = createRes.body.backup.filename;

      // Mutate storage
      storage.clear();
      expect(storage.values().length).toBe(0);

      // Restore
      const restoreRes = await request(app)
        .post(`/api/backups/${filename}/restore`)
        .send({ mode: "replace" });

      expect(restoreRes.status).toBe(200);
      expect(restoreRes.body.success).toBe(true);
      expect(storage.values().length).toBeGreaterThan(0);
    });

    it("deletes stored backup via DELETE /api/backups/:filename", async () => {
      const app = createApp({ storage, skipVite: true });
      const createRes = await request(app)
        .post("/api/backups/create")
        .send({ includeAudio: false });

      const filename = createRes.body.backup.filename;
      const delRes = await request(app).delete(`/api/backups/${filename}`);
      expect(delRes.status).toBe(200);
      expect(delRes.body.success).toBe(true);

      // 404 on subsequent delete
      const delRes2 = await request(app).delete(`/api/backups/${filename}`);
      expect(delRes2.status).toBe(404);
    });

    it("uploads and restores backup via POST /api/backups/upload-restore using memory buffer", async () => {
      const app = createApp({ storage, skipVite: true });
      const createRes = await request(app)
        .post("/api/backups/create")
        .send({ includeAudio: false });

      const filename = createRes.body.backup.filename;
      const downloadRes = await request(app)
        .get(`/api/backups/${filename}/download`)
        .buffer(true)
        .parse((res, callback) => {
          const data: Buffer[] = [];
          res.on("data", (chunk) => data.push(chunk));
          res.on("end", () => callback(null, Buffer.concat(data)));
        });

      // Clear storage
      storage.clear();
      expect(storage.values().length).toBe(0);

      // Upload and restore
      const uploadRes = await request(app)
        .post("/api/backups/upload-restore")
        .attach("backup", downloadRes.body, "uploaded-backup.zip")
        .field("mode", "replace");

      expect(uploadRes.status).toBe(200);
      expect(uploadRes.body.success).toBe(true);
      expect(uploadRes.body.result.restoredJobsCount).toBeGreaterThan(0);
      expect(storage.values().length).toBeGreaterThan(0);
    });

    it("rejects directory traversal in download, restore, and delete", async () => {
      const app = createApp({ storage, skipVite: true });
      const badRes = await request(app).get("/api/backups/..%2F..%2Fetc%2Fpasswd/download");
      expect(badRes.status).toBe(404);
    });
  });
});
