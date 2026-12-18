import fs from "fs";
import path from "path";

export interface BasicAuthCredentials {
  enabled: boolean;
  user: string;
  pass: string;
  reason: string;
}

export const getAppVersion = (): string => {
  try {
    const pkgPath = path.join(process.cwd(), "package.json");
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
      if (pkg.version) return pkg.version;
    }
  } catch {}
  return "1.8.1";
};

export const cleanEnvString = (val: string | undefined): string => {
  if (!val) return "";
  let s = val.trim();
  while ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  return s;
};

export const parseBooleanEnv = (val: string | undefined, defaultVal = false): boolean => {
  if (!val) return defaultVal;
  const raw = cleanEnvString(val).toLowerCase();
  if (["true", "1", "yes", "enabled", "on"].includes(raw)) return true;
  if (["false", "0", "no", "disabled", "off"].includes(raw)) return false;
  return defaultVal;
};

export const isDisableDefaultItems = (env = process.env): boolean => {
  return parseBooleanEnv(env.DISABLE_DEFAULT_ITEMS, false);
};

export const DEFAULT_MAX_UPLOAD_SIZE_MB = 100;

export const getMaxUploadSizeMB = (env = process.env): number => {
  const raw = cleanEnvString(
    env.MAX_UPLOAD_SIZE_MB ||
      env.MAX_FILE_SIZE_MB ||
      env.MAX_UPLOAD_SIZE ||
      env.MAX_UPLOAD_MB ||
      env.MAX_FILE_MB
  );
  if (!raw) return DEFAULT_MAX_UPLOAD_SIZE_MB;

  const parsed = parseInt(raw, 10);
  if (isNaN(parsed) || parsed <= 0) {
    return DEFAULT_MAX_UPLOAD_SIZE_MB;
  }
  return parsed;
};

export const getMaxUploadSizeBytes = (env = process.env): number => {
  return getMaxUploadSizeMB(env) * 1024 * 1024;
};

export const getBasicAuthCredentials = (env = process.env): BasicAuthCredentials => {
  const rawEnableFlag = cleanEnvString(
    env.BASIC_AUTH_ENABLED || env.ENABLE_BASIC_AUTH
  ).toLowerCase();
  const rawDisableFlag = cleanEnvString(env.DISABLE_BASIC_AUTH).toLowerCase();

  // 1. Explicit disable flag
  if (["true", "1", "yes", "enabled", "on"].includes(rawDisableFlag)) {
    return { enabled: false, user: "", pass: "", reason: "DISABLE_BASIC_AUTH is set to true" };
  }

  // 2. Strict Opt-In requirement: BASIC_AUTH_ENABLED must be explicitly set to 'true'
  const isExplicitlyEnabled = ["true", "1", "yes", "enabled", "on"].includes(rawEnableFlag);
  if (!isExplicitlyEnabled) {
    return {
      enabled: false,
      user: "",
      pass: "",
      reason: "BASIC_AUTH_ENABLED is not set to 'true' (defaults to FULLY DISABLED)",
    };
  }

  // 3. Validate user and password credentials
  const user = cleanEnvString(env.BASIC_AUTH_USER);
  const pass = cleanEnvString(env.BASIC_AUTH_PASS);

  if (!user || !pass) {
    return {
      enabled: false,
      user: "",
      pass: "",
      reason:
        "BASIC_AUTH_ENABLED is 'true', but BASIC_AUTH_USER or BASIC_AUTH_PASS is missing or empty",
    };
  }

  const invalidTokens = [
    "",
    "null",
    "undefined",
    "none",
    "disabled",
    "false",
    "off",
    "0",
    "unset",
    "$basic_auth_user",
    "${basic_auth_user}",
    "$basic_auth_pass",
    "${basic_auth_pass}",
    "your_secure_password_here",
  ];

  if (invalidTokens.includes(user.toLowerCase()) || invalidTokens.includes(pass.toLowerCase())) {
    return {
      enabled: false,
      user: "",
      pass: "",
      reason: `Placeholder or invalid token detected ("${user}" / "${pass}")`,
    };
  }

  return { enabled: true, user, pass, reason: "Explicitly enabled via BASIC_AUTH_ENABLED=true" };
};

export const formatDockerTag = (tag = "latest", rawSha = ""): string => {
  if (!rawSha) return tag;
  const trimmed = rawSha.trim();
  if (trimmed.startsWith("sha256:")) {
    return `${tag} (${trimmed.substring(0, 19)})`;
  } else if (/^[a-f0-9]{64}$/i.test(trimmed)) {
    return `${tag} (sha256: ${trimmed.substring(0, 12)})`;
  } else if (/^[a-f0-9]{40}$/i.test(trimmed)) {
    return `${tag} (sha: ${trimmed.substring(0, 8)})`;
  }
  return `${tag} (${trimmed})`;
};

export const DEFAULT_APP_NAME = "ScribeNode — AI Speech & Transcript Engine";
export const DEFAULT_APP_SHORT_NAME = "ScribeNode";
export const DEFAULT_GEMINI_USER_AGENT = "aistudio-build";
export const DEFAULT_GOOGLE_GENAI_API_VERSION = "v1beta";
export const DEFAULT_GEMINI_ANALYSIS_CACHE_WRITES = true;

export const STANDARD_ANALYSIS_ASSET_MODES = [
  "summary",
  "key_takeaways",
  "chapters",
  "social_media",
] as const;

export const ALL_ANALYSIS_ASSET_MODES = [
  ...STANDARD_ANALYSIS_ASSET_MODES,
  "deep_synthesis",
] as const;

export type AnalysisAssetMode = (typeof ALL_ANALYSIS_ASSET_MODES)[number];

export const DEFAULT_AUTO_GENERATE_ASSETS: AnalysisAssetMode[] = ["summary", "key_takeaways"];

const ANALYSIS_ASSET_ALIASES: Record<string, AnalysisAssetMode> = {
  summary: "summary",
  executive_summary: "summary",
  key_takeaways: "key_takeaways",
  takeaways: "key_takeaways",
  chapters: "chapters",
  social_media: "social_media",
  social: "social_media",
  deep_synthesis: "deep_synthesis",
  frontier: "deep_synthesis",
  argon: "deep_synthesis",
  carbon: "deep_synthesis",
  neon: "deep_synthesis",
};

/**
 * Parses and normalizes an auto-generate analysis assets setting from either
 * an environment string (e.g. "summary,key_takeaways", "all", "none"), a JSON
 * array string from multipart FormData, or a string[] from JSON request bodies.
 *
 * Note: "all" (or "standard") expands strictly to the 4 standard Gemini Helium
 * assets so higher-cost Frontier (`deep_synthesis` / `gemini-4-carbon` / `gemini-4-neon`)
 * is never enabled accidentally. Combine `"all,deep_synthesis"` to opt into all 5 explicitly.
 *
 * Always deduplicates and returns assets in canonical prime-then-run order:
 * standard Gemini Helium tabs first (to warm the 5-minute prefix cache),
 * followed by `deep_synthesis` last.
 */
export const parseAutoGenerateAssets = (
  raw: unknown,
  fallback: AnalysisAssetMode[] = DEFAULT_AUTO_GENERATE_ASSETS
): AnalysisAssetMode[] => {
  if (raw === undefined || raw === null) {
    return [...fallback];
  }

  let tokens: string[] = [];

  if (Array.isArray(raw)) {
    tokens = raw
      .map((item) =>
        String(item ?? "")
          .trim()
          .toLowerCase()
      )
      .filter(Boolean);
  } else if (typeof raw === "string") {
    const cleaned = cleanEnvString(raw);
    const lower = cleaned.toLowerCase();

    if (cleaned === "" || ["none", "off", "false", "0", "disabled", "null"].includes(lower)) {
      return [];
    }

    if (lower === "all" || lower === "standard") {
      return [...STANDARD_ANALYSIS_ASSET_MODES];
    }

    if (cleaned.startsWith("[") && cleaned.endsWith("]")) {
      try {
        const parsed = JSON.parse(cleaned);
        if (Array.isArray(parsed)) {
          return parseAutoGenerateAssets(parsed, []);
        }
      } catch {
        // Fall through to delimiter split
      }
    }

    tokens = cleaned
      .split(/[,;\s]+/)
      .map((t) => cleanEnvString(t).toLowerCase())
      .filter(Boolean);
  } else {
    return [...fallback];
  }

  if (tokens.length === 0) {
    return [];
  }

  if (tokens.includes("none") || tokens.includes("off") || tokens.includes("false")) {
    return [];
  }

  const resolvedSet = new Set<AnalysisAssetMode>();
  for (const token of tokens) {
    if (token === "all" || token === "standard") {
      for (const standardMode of STANDARD_ANALYSIS_ASSET_MODES) {
        resolvedSet.add(standardMode);
      }
      continue;
    }
    const mapped = ANALYSIS_ASSET_ALIASES[token];
    if (mapped) {
      resolvedSet.add(mapped);
    }
  }

  // Return in canonical order (standard Gemini Helium tabs first, deep_synthesis last)
  return ALL_ANALYSIS_ASSET_MODES.filter((mode) => resolvedSet.has(mode));
};

export const getAutoGenerateAssets = (env = process.env): AnalysisAssetMode[] => {
  if (env.AUTO_GENERATE_ASSETS === undefined) {
    return [...DEFAULT_AUTO_GENERATE_ASSETS];
  }
  return parseAutoGenerateAssets(env.AUTO_GENERATE_ASSETS, DEFAULT_AUTO_GENERATE_ASSETS);
};

export const getGoogleGenAIApiVersion = (env = process.env): string => {
  const custom = cleanEnvString(env.GOOGLE_GENAI_API_VERSION);
  return custom || DEFAULT_GOOGLE_GENAI_API_VERSION;
};

export const isGeminiAnalysisCacheWritesEnabled = (env = process.env): boolean => {
  return parseBooleanEnv(env.GEMINI_ANALYSIS_CACHE_WRITES, DEFAULT_GEMINI_ANALYSIS_CACHE_WRITES);
};

export const getGeminiUserAgent = (env = process.env): string => {
  const custom = cleanEnvString(env.GEMINI_USER_AGENT || env.USER_AGENT);
  return custom || DEFAULT_GEMINI_USER_AGENT;
};

export const getAppName = (env = process.env): string => {
  const custom = cleanEnvString(env.APP_NAME || env.VITE_APP_NAME || env.APP_TITLE);
  return custom || DEFAULT_APP_NAME;
};

export const getAppShortName = (env = process.env): string => {
  const customShort = cleanEnvString(env.APP_SHORT_NAME || env.VITE_APP_SHORT_NAME);
  if (customShort) return customShort;
  const customName = cleanEnvString(env.APP_NAME || env.VITE_APP_NAME || env.APP_TITLE);
  if (customName) {
    const split = customName.split(/[-—–:]/)[0]?.trim();
    if (split) return split;
  }
  return DEFAULT_APP_SHORT_NAME;
};
