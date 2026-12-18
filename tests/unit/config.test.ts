import { describe, it, expect } from "vitest";
import {
  cleanEnvString,
  parseBooleanEnv,
  isDisableDefaultItems,
  getBasicAuthCredentials,
  formatDockerTag,
  getAppVersion,
  getMaxUploadSizeMB,
  getMaxUploadSizeBytes,
  DEFAULT_MAX_UPLOAD_SIZE_MB,
  getAppName,
  getAppShortName,
  DEFAULT_APP_NAME,
  DEFAULT_APP_SHORT_NAME,
  getGeminiUserAgent,
  DEFAULT_GEMINI_USER_AGENT,
  getGoogleGenAIApiVersion,
  DEFAULT_GOOGLE_GENAI_API_VERSION,
  isGeminiAnalysisCacheWritesEnabled,
  DEFAULT_GEMINI_ANALYSIS_CACHE_WRITES,
  ALL_ANALYSIS_ASSET_MODES,
  STANDARD_ANALYSIS_ASSET_MODES,
  DEFAULT_AUTO_GENERATE_ASSETS,
  parseAutoGenerateAssets,
  getAutoGenerateAssets,
} from "../../server/config";

describe("Server Configuration & Security Guard Engine", () => {
  describe("getAppVersion", () => {
    it("returns the current version matching package.json", () => {
      const version = getAppVersion();
      expect(version).toBe("1.9.0");
    });
  });

  describe("cleanEnvString", () => {
    it("strips leading and trailing whitespace", () => {
      expect(cleanEnvString("   my-value   ")).toBe("my-value");
    });

    it("strips matching double quotes", () => {
      expect(cleanEnvString('"my-secret-key"')).toBe("my-secret-key");
      expect(cleanEnvString('  "quoted-val"  ')).toBe("quoted-val");
    });

    it("strips matching single quotes", () => {
      expect(cleanEnvString("'single-quoted'")).toBe("single-quoted");
    });

    it("handles nested quotes correctly", () => {
      expect(cleanEnvString('""nested""')).toBe("nested");
    });

    it("handles undefined and empty string gracefully", () => {
      expect(cleanEnvString(undefined)).toBe("");
      expect(cleanEnvString("")).toBe("");
    });
  });

  describe("parseBooleanEnv", () => {
    it("recognizes truthy boolean strings", () => {
      expect(parseBooleanEnv("true")).toBe(true);
      expect(parseBooleanEnv("TRUE")).toBe(true);
      expect(parseBooleanEnv('"true"')).toBe(true);
      expect(parseBooleanEnv("'1'")).toBe(true);
      expect(parseBooleanEnv("yes")).toBe(true);
      expect(parseBooleanEnv("enabled")).toBe(true);
      expect(parseBooleanEnv("on")).toBe(true);
    });

    it("recognizes falsy boolean strings", () => {
      expect(parseBooleanEnv("false")).toBe(false);
      expect(parseBooleanEnv('"false"')).toBe(false);
      expect(parseBooleanEnv("0")).toBe(false);
      expect(parseBooleanEnv("no")).toBe(false);
      expect(parseBooleanEnv("disabled")).toBe(false);
      expect(parseBooleanEnv("off")).toBe(false);
    });

    it("uses fallback default when string is undefined or unrecognized", () => {
      expect(parseBooleanEnv(undefined, true)).toBe(true);
      expect(parseBooleanEnv(undefined, false)).toBe(false);
      expect(parseBooleanEnv("unrecognized", true)).toBe(true);
    });
  });

  describe("isDisableDefaultItems", () => {
    it("returns false by default when not specified", () => {
      expect(isDisableDefaultItems({})).toBe(false);
    });

    it("returns true when DISABLE_DEFAULT_ITEMS is set to true", () => {
      expect(isDisableDefaultItems({ DISABLE_DEFAULT_ITEMS: "true" })).toBe(true);
      expect(isDisableDefaultItems({ DISABLE_DEFAULT_ITEMS: '"1"' })).toBe(true);
    });
  });

  describe("getBasicAuthCredentials", () => {
    it("defaults to disabled when BASIC_AUTH_ENABLED is not set", () => {
      const auth = getBasicAuthCredentials({});
      expect(auth.enabled).toBe(false);
      expect(auth.reason).toContain("defaults to FULLY DISABLED");
    });

    it("is disabled if DISABLE_BASIC_AUTH is set to true", () => {
      const auth = getBasicAuthCredentials({
        BASIC_AUTH_ENABLED: "true",
        DISABLE_BASIC_AUTH: "true",
        BASIC_AUTH_USER: "admin",
        BASIC_AUTH_PASS: "secret123",
      });
      expect(auth.enabled).toBe(false);
      expect(auth.reason).toContain("DISABLE_BASIC_AUTH");
    });

    it("is disabled if user or password is missing", () => {
      const auth1 = getBasicAuthCredentials({
        BASIC_AUTH_ENABLED: "true",
        BASIC_AUTH_USER: "admin",
      });
      expect(auth1.enabled).toBe(false);

      const auth2 = getBasicAuthCredentials({
        BASIC_AUTH_ENABLED: "true",
        BASIC_AUTH_PASS: "secret",
      });
      expect(auth2.enabled).toBe(false);
    });

    it("filters out common dummy placeholders or invalid tokens", () => {
      const auth = getBasicAuthCredentials({
        BASIC_AUTH_ENABLED: "true",
        BASIC_AUTH_USER: "admin",
        BASIC_AUTH_PASS: "your_secure_password_here",
      });
      expect(auth.enabled).toBe(false);
      expect(auth.reason).toContain("Placeholder or invalid token");
    });

    it("enables authentication when valid credentials and opt-in flag are provided", () => {
      const auth = getBasicAuthCredentials({
        BASIC_AUTH_ENABLED: "true",
        BASIC_AUTH_USER: "podcast_admin",
        BASIC_AUTH_PASS: "UltraSecurePass2026!",
      });
      expect(auth.enabled).toBe(true);
      expect(auth.user).toBe("podcast_admin");
      expect(auth.pass).toBe("UltraSecurePass2026!");
    });
  });

  describe("formatDockerTag", () => {
    it("returns tag alone if no SHA is present", () => {
      expect(formatDockerTag("latest", "")).toBe("latest");
    });

    it("formats 40-char commit SHA correctly", () => {
      const sha = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4";
      expect(formatDockerTag("v1.1.0", sha)).toBe("v1.1.0 (sha: e3b0c442)");
    });

    it("formats 64-char sha256 image digest correctly", () => {
      const sha = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
      expect(formatDockerTag("latest", sha)).toBe("latest (sha256: ba7816bf8f01)");
    });

    it("formats sha256: prefixed digest correctly", () => {
      const digest = "sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
      expect(formatDockerTag("latest", digest)).toBe("latest (sha256:ba7816bf8f01)");
    });
  });

  describe("getMaxUploadSizeMB & getMaxUploadSizeBytes", () => {
    it("returns default 100MB when no environment variable is provided", () => {
      expect(DEFAULT_MAX_UPLOAD_SIZE_MB).toBe(100);
      expect(getMaxUploadSizeMB({})).toBe(100);
      expect(getMaxUploadSizeBytes({})).toBe(100 * 1024 * 1024);
    });

    it("parses valid numeric string values from MAX_UPLOAD_SIZE_MB", () => {
      expect(getMaxUploadSizeMB({ MAX_UPLOAD_SIZE_MB: "250" })).toBe(250);
      expect(getMaxUploadSizeBytes({ MAX_UPLOAD_SIZE_MB: "250" })).toBe(250 * 1024 * 1024);
      expect(getMaxUploadSizeMB({ MAX_UPLOAD_SIZE_MB: "500" })).toBe(500);
    });

    it("handles quoted environment variable values", () => {
      expect(getMaxUploadSizeMB({ MAX_UPLOAD_SIZE_MB: '"300"' })).toBe(300);
      expect(getMaxUploadSizeMB({ MAX_UPLOAD_SIZE_MB: "'450'" })).toBe(450);
    });

    it("supports alias variables like MAX_FILE_SIZE_MB, MAX_UPLOAD_SIZE, etc.", () => {
      expect(getMaxUploadSizeMB({ MAX_FILE_SIZE_MB: "200" })).toBe(200);
      expect(getMaxUploadSizeMB({ MAX_UPLOAD_SIZE: "350" })).toBe(350);
      expect(getMaxUploadSizeMB({ MAX_UPLOAD_MB: "150" })).toBe(150);
    });

    it("falls back safely to 100MB when invalid, zero, or negative numbers are given", () => {
      expect(getMaxUploadSizeMB({ MAX_UPLOAD_SIZE_MB: "0" })).toBe(100);
      expect(getMaxUploadSizeMB({ MAX_UPLOAD_SIZE_MB: "-50" })).toBe(100);
      expect(getMaxUploadSizeMB({ MAX_UPLOAD_SIZE_MB: "not-a-number" })).toBe(100);
      expect(getMaxUploadSizeMB({ MAX_UPLOAD_SIZE_MB: "" })).toBe(100);
    });
  });

  describe("PWA & Application Naming Configuration (getAppName & getAppShortName)", () => {
    it("returns default application name when no environment variable is provided", () => {
      expect(DEFAULT_APP_NAME).toBe("ScribeNode — AI Speech & Transcript Engine");
      expect(DEFAULT_APP_SHORT_NAME).toBe("ScribeNode");
      expect(getAppName({})).toBe(DEFAULT_APP_NAME);
      expect(getAppShortName({})).toBe(DEFAULT_APP_SHORT_NAME);
    });

    it("honors APP_NAME environment variable over default", () => {
      const env = { APP_NAME: "Custom Podcast Transcriber" };
      expect(getAppName(env)).toBe("Custom Podcast Transcriber");
      expect(getAppShortName(env)).toBe("Custom Podcast Transcriber");
    });

    it("derives short name by splitting on delimiter or uses APP_SHORT_NAME when provided", () => {
      expect(getAppShortName({ APP_NAME: "Studio Audio — High Fidelity Intelligence" })).toBe(
        "Studio Audio"
      );
      expect(getAppShortName({ APP_NAME: "VoxBox: Automated Transcripts" })).toBe("VoxBox");
      expect(getAppShortName({ APP_NAME: "Long Name", APP_SHORT_NAME: "Shorty" })).toBe("Shorty");
    });

    it("respects APP_TITLE or VITE_APP_NAME fallback when APP_NAME is unset", () => {
      expect(getAppName({ APP_TITLE: "My Transcription Hub" })).toBe("My Transcription Hub");
      expect(getAppName({ VITE_APP_NAME: "Vite Audio Scribe" })).toBe("Vite Audio Scribe");
    });

    it("handles quoted environment variables gracefully", () => {
      expect(getAppName({ APP_NAME: '"Clean Podcaster"' })).toBe("Clean Podcaster");
      expect(getAppShortName({ APP_SHORT_NAME: "'Podcaster'" })).toBe("Podcaster");
    });
  });

  describe("Gemini Telemetry & User-Agent Configuration (getGeminiUserAgent)", () => {
    it('returns default "aistudio-build" when no custom user agent is configured', () => {
      expect(DEFAULT_GEMINI_USER_AGENT).toBe("aistudio-build");
      expect(getGeminiUserAgent({})).toBe("aistudio-build");
      expect(getGeminiUserAgent({ GEMINI_USER_AGENT: "" })).toBe("aistudio-build");
    });

    it("honors custom GEMINI_USER_AGENT environment variable for self-hosted instances", () => {
      expect(getGeminiUserAgent({ GEMINI_USER_AGENT: "scribenode-homelab/1.7.0" })).toBe(
        "scribenode-homelab/1.7.0"
      );
      expect(getGeminiUserAgent({ GEMINI_USER_AGENT: '"custom-agent"' })).toBe("custom-agent");
    });

    it("falls back to USER_AGENT if GEMINI_USER_AGENT is not provided", () => {
      expect(getGeminiUserAgent({ USER_AGENT: "my-bot/1.0" })).toBe("my-bot/1.0");
    });
  });

  describe("Google GenAI API Version Configuration (getGoogleGenAIApiVersion)", () => {
    it('defaults to "v1beta" to preserve active model aliases alongside foundation models', () => {
      expect(DEFAULT_GOOGLE_GENAI_API_VERSION).toBe("v1beta");
      expect(getGoogleGenAIApiVersion({})).toBe("v1beta");
      expect(getGoogleGenAIApiVersion({ GOOGLE_GENAI_API_VERSION: "" })).toBe("v1beta");
    });

    it("honors GOOGLE_GENAI_API_VERSION when explicitly configured", () => {
      expect(getGoogleGenAIApiVersion({ GOOGLE_GENAI_API_VERSION: "v1" })).toBe("v1");
      expect(getGoogleGenAIApiVersion({ GOOGLE_GENAI_API_VERSION: '"v1"' })).toBe("v1");
      expect(getGoogleGenAIApiVersion({ GOOGLE_GENAI_API_VERSION: "v1alpha" })).toBe("v1alpha");
    });
  });

  describe("Gemini Helium / Gemini 4 Analysis Cache Writes Toggle (isGeminiAnalysisCacheWritesEnabled)", () => {
    it("defaults to true so multi-tab analysis benefits from shared prefix caching", () => {
      expect(DEFAULT_GEMINI_ANALYSIS_CACHE_WRITES).toBe(true);
      expect(isGeminiAnalysisCacheWritesEnabled({})).toBe(true);
      expect(isGeminiAnalysisCacheWritesEnabled({ GEMINI_ANALYSIS_CACHE_WRITES: "" })).toBe(true);
      expect(
        isGeminiAnalysisCacheWritesEnabled({ GEMINI_ANALYSIS_CACHE_WRITES: "unrecognized" })
      ).toBe(true);
    });

    it("honors explicit false/off/0 values including quoted env strings", () => {
      expect(isGeminiAnalysisCacheWritesEnabled({ GEMINI_ANALYSIS_CACHE_WRITES: "false" })).toBe(
        false
      );
      expect(isGeminiAnalysisCacheWritesEnabled({ GEMINI_ANALYSIS_CACHE_WRITES: '"false"' })).toBe(
        false
      );
      expect(isGeminiAnalysisCacheWritesEnabled({ GEMINI_ANALYSIS_CACHE_WRITES: "0" })).toBe(false);
      expect(isGeminiAnalysisCacheWritesEnabled({ GEMINI_ANALYSIS_CACHE_WRITES: "off" })).toBe(
        false
      );
    });

    it("honors explicit true/on/1 values", () => {
      expect(isGeminiAnalysisCacheWritesEnabled({ GEMINI_ANALYSIS_CACHE_WRITES: "true" })).toBe(
        true
      );
      expect(isGeminiAnalysisCacheWritesEnabled({ GEMINI_ANALYSIS_CACHE_WRITES: '"1"' })).toBe(
        true
      );
      expect(isGeminiAnalysisCacheWritesEnabled({ GEMINI_ANALYSIS_CACHE_WRITES: "on" })).toBe(true);
    });
  });

  describe("Auto-Generated Post-Transcription Insights Configuration (getAutoGenerateAssets / parseAutoGenerateAssets)", () => {
    it('defaults to ["summary", "key_takeaways"] when AUTO_GENERATE_ASSETS is unset', () => {
      expect(DEFAULT_AUTO_GENERATE_ASSETS).toEqual(["summary", "key_takeaways"]);
      expect(getAutoGenerateAssets({})).toEqual(["summary", "key_takeaways"]);
    });

    it('supports "none", "off", "false", empty string, and empty array to disable auto-generation', () => {
      expect(getAutoGenerateAssets({ AUTO_GENERATE_ASSETS: "none" })).toEqual([]);
      expect(getAutoGenerateAssets({ AUTO_GENERATE_ASSETS: '"off"' })).toEqual([]);
      expect(getAutoGenerateAssets({ AUTO_GENERATE_ASSETS: "false" })).toEqual([]);
      expect(getAutoGenerateAssets({ AUTO_GENERATE_ASSETS: "" })).toEqual([]);
      expect(parseAutoGenerateAssets([])).toEqual([]);
      expect(parseAutoGenerateAssets("[]")).toEqual([]);
    });

    it('maps "all" and "standard" keywords strictly to the 4 standard Helium modes (excluding paid Frontier deep_synthesis)', () => {
      const all = getAutoGenerateAssets({ AUTO_GENERATE_ASSETS: "all" });
      expect(all).toEqual([...STANDARD_ANALYSIS_ASSET_MODES]);
      expect(all).not.toContain("deep_synthesis");
      expect(all).toHaveLength(4);
      expect(getAutoGenerateAssets({ AUTO_GENERATE_ASSETS: "standard" })).toEqual([
        ...STANDARD_ANALYSIS_ASSET_MODES,
      ]);
    });

    it('supports combining "all" with explicit "deep_synthesis" or "frontier" opt-in (deep_synthesis always last)', () => {
      const allWithFrontier = getAutoGenerateAssets({
        AUTO_GENERATE_ASSETS: "all,deep_synthesis",
      });
      expect(allWithFrontier).toEqual([...ALL_ANALYSIS_ASSET_MODES]);
      expect(allWithFrontier[allWithFrontier.length - 1]).toBe("deep_synthesis");

      expect(parseAutoGenerateAssets("frontier,all")).toEqual([...ALL_ANALYSIS_ASSET_MODES]);
    });

    it("parses comma-separated strings, JSON array strings, and aliases while preserving canonical cache-warming order", () => {
      expect(
        getAutoGenerateAssets({
          AUTO_GENERATE_ASSETS: '"deep_synthesis, takeaways, summary, social, summary"',
        })
      ).toEqual(["summary", "key_takeaways", "social_media", "deep_synthesis"]);

      expect(parseAutoGenerateAssets('["chapters","frontier","summary"]')).toEqual([
        "summary",
        "chapters",
        "deep_synthesis",
      ]);

      expect(parseAutoGenerateAssets("summary,carbon")).toEqual(["summary", "deep_synthesis"]);
      expect(parseAutoGenerateAssets("summary,neon")).toEqual(["summary", "deep_synthesis"]);
    });

    it("ignores unknown tokens cleanly", () => {
      expect(parseAutoGenerateAssets(["summary", "unknown_mode", "chapters"])).toEqual([
        "summary",
        "chapters",
      ]);
      expect(parseAutoGenerateAssets("unknown_only")).toEqual([]);
    });
  });
});
