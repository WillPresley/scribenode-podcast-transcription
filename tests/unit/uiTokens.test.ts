import { describe, it, expect } from "vitest";
import {
  DEDICATED_ASR_THEME_TOKENS,
  FRONTIER_THEME_TOKENS,
  HEADER_CONTROL_TOKENS,
  MODEL_ACCENT_THEMES,
  NEON_THEME_TOKENS,
  resolveModelAccent,
  type ModelAccentTier,
} from "../../src/utils/uiTokens";
import {
  ALL_AUTO_ASSET_MODES,
  DEFAULT_AUTO_ASSET_MODES,
  STANDARD_AUTO_ASSET_MODES,
} from "../../src/components/AutoAssetsSelector";

describe("UI Consistency Tokens (HEADER_CONTROL_TOKENS)", () => {
  it("enforces a uniform height across header controls", () => {
    expect(HEADER_CONTROL_TOKENS.height).toBe("h-8");
  });

  it("enforces a uniform shadow elevation across header controls", () => {
    expect(HEADER_CONTROL_TOKENS.shadow).toBe("shadow-xs");
  });

  it("enforces a uniform corner radius across header controls", () => {
    expect(HEADER_CONTROL_TOKENS.radius).toBe("rounded-lg");
  });

  it("enforces square dimensions for header icon buttons", () => {
    expect(HEADER_CONTROL_TOKENS.iconButtonSize).toBe("h-8 w-8");
  });

  it("provides composite classes that embed height, radius, and shadow", () => {
    expect(HEADER_CONTROL_TOKENS.baseControl).toContain("h-8");
    expect(HEADER_CONTROL_TOKENS.baseControl).toContain("rounded-lg");
    expect(HEADER_CONTROL_TOKENS.baseControl).toContain("shadow-xs");

    expect(HEADER_CONTROL_TOKENS.baseIconButton).toContain("h-8 w-8");
    expect(HEADER_CONTROL_TOKENS.baseIconButton).toContain("rounded-lg");
  });
});

describe("Frontier Carbon Tier Theme Tokens (FRONTIER_THEME_TOKENS)", () => {
  it("uses purple semantic styling across every Frontier Carbon surface and includes paired dark: theme variants", () => {
    for (const [tokenName, classList] of Object.entries(FRONTIER_THEME_TOKENS)) {
      expect(classList, `${tokenName} must include purple light-mode styling`).toMatch(/purple-/);
      expect(classList, `${tokenName} must include dark: theme overrides`).toMatch(/dark:/);
      expect(classList, `${tokenName} must include purple dark-mode styling`).toMatch(
        /dark:[^ ]*purple-/
      );
    }
  });

  it("provides distinct active and inactive styles for Frontier opt-in toggles in both light and dark modes", () => {
    expect(FRONTIER_THEME_TOKENS.toggleActive).not.toBe(FRONTIER_THEME_TOKENS.toggleInactive);
    expect(FRONTIER_THEME_TOKENS.toggleActive).toContain("border-purple-500");
    expect(FRONTIER_THEME_TOKENS.toggleActive).toContain("dark:border-purple-400");
    expect(FRONTIER_THEME_TOKENS.toggleInactive).toContain("border-purple-200");
    expect(FRONTIER_THEME_TOKENS.toggleInactive).toContain("dark:border-purple-900");
  });

  it("provides accessible Frontier CTA button and focus ring styling", () => {
    expect(FRONTIER_THEME_TOKENS.ctaButton).toContain("bg-purple-600");
    expect(FRONTIER_THEME_TOKENS.ctaButton).toContain("text-white");
    expect(FRONTIER_THEME_TOKENS.ctaButton).toContain("focus-visible:ring-purple-500");
  });
});

describe("Frontier Neon Tier Theme Tokens (NEON_THEME_TOKENS)", () => {
  it("uses electric cyan semantic styling across every Neon surface with paired dark: variants and no purple/orange overlap", () => {
    for (const [tokenName, classList] of Object.entries(NEON_THEME_TOKENS)) {
      expect(classList, `${tokenName} must include cyan light-mode styling`).toMatch(/cyan-/);
      expect(classList, `${tokenName} must include dark: theme overrides`).toMatch(/dark:/);
      expect(classList, `${tokenName} must include cyan dark-mode styling`).toMatch(
        /dark:[^ ]*cyan-/
      );
      expect(classList, `${tokenName} must not collide with Carbon purple`).not.toMatch(/purple-/);
      expect(classList, `${tokenName} must not collide with ASR orange`).not.toMatch(/orange-/);
    }
  });

  it("provides accessible Neon CTA button (cyan-700 for WCAG AA white-text contrast) and focus ring styling", () => {
    expect(NEON_THEME_TOKENS.ctaButton).toContain("bg-cyan-700");
    expect(NEON_THEME_TOKENS.ctaButton).toContain("dark:bg-cyan-700");
    expect(NEON_THEME_TOKENS.ctaButton).toContain("text-white");
    expect(NEON_THEME_TOKENS.ctaButton).toContain("focus-visible:ring-cyan-500");
  });
});

describe("Dedicated ASR Tier Theme Tokens (DEDICATED_ASR_THEME_TOKENS)", () => {
  it("uses warm orange semantic styling across every ASR surface and includes paired dark: theme variants", () => {
    for (const [tokenName, classList] of Object.entries(DEDICATED_ASR_THEME_TOKENS)) {
      expect(classList, `${tokenName} must include orange light-mode styling`).toMatch(/orange-/);
      expect(classList, `${tokenName} must include dark: theme overrides`).toMatch(/dark:/);
      expect(classList, `${tokenName} must include orange dark-mode styling`).toMatch(
        /dark:[^ ]*orange-/
      );
      expect(classList, `${tokenName} must not regress to teal`).not.toMatch(/teal-/);
    }
  });

  it("provides accessible Dedicated ASR CTA button and focus ring styling", () => {
    expect(DEDICATED_ASR_THEME_TOKENS.ctaButton).toContain("bg-orange-600");
    expect(DEDICATED_ASR_THEME_TOKENS.ctaButton).toContain("text-white");
    expect(DEDICATED_ASR_THEME_TOKENS.ctaButton).toContain("focus-visible:ring-orange-500");
  });
});

describe("Model-Aware Accent Themes (MODEL_ACCENT_THEMES)", () => {
  const tiers: ModelAccentTier[] = ["standard", "frontier", "neon", "asr"];

  it("defines identical theme token keys and valid hex progress strokes across all 4 tiers", () => {
    const standardKeys = Object.keys(MODEL_ACCENT_THEMES.standard).sort();
    for (const tier of tiers) {
      expect(Object.keys(MODEL_ACCENT_THEMES[tier]).sort()).toEqual(standardKeys);
      expect(MODEL_ACCENT_THEMES[tier].tier).toBe(tier);
      expect(MODEL_ACCENT_THEMES[tier].progressStrokeHex).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(MODEL_ACCENT_THEMES.standard.progressStrokeHex).toBe("#2563eb");
    expect(MODEL_ACCENT_THEMES.frontier.progressStrokeHex).toBe("#9333ea");
    expect(MODEL_ACCENT_THEMES.neon.progressStrokeHex).toBe("#0891b2");
    expect(MODEL_ACCENT_THEMES.asr.progressStrokeHex).toBe("#ea580c");
  });

  it("maps standard -> blue, frontier -> purple, neon -> cyan, and asr -> orange with dark mode variants on interactive/surface tokens", () => {
    const nonDarkVariantKeys = new Set([
      "tier",
      "progressStrokeHex",
      "pingOuter",
      "pingInner",
      "focusRing",
      "darkPreviewBadge",
    ]);

    const colorByTier: Record<ModelAccentTier, RegExp> = {
      standard: /blue-/,
      frontier: /purple-/,
      neon: /cyan-/,
      asr: /orange-/,
    };

    for (const tier of tiers) {
      const theme = MODEL_ACCENT_THEMES[tier];
      for (const [key, value] of Object.entries(theme)) {
        if (key === "tier" || key === "progressStrokeHex") continue;
        // Standard header ping dot intentionally stays emerald "ready" green
        if (tier === "standard" && (key === "pingOuter" || key === "pingInner")) {
          expect(value).toMatch(/emerald-/);
          continue;
        }
        expect(value, `${tier}.${key} must use ${tier} accent hue`).toMatch(colorByTier[tier]);
        if (!nonDarkVariantKeys.has(key)) {
          expect(value, `${tier}.${key} must include dark: theme overrides`).toMatch(/dark:/);
        }
      }
    }
  });
});

describe("resolveModelAccent", () => {
  it("resolves Gemini 4 Neon to 'neon' even when isFrontier is true", () => {
    expect(resolveModelAccent("gemini-4-neon")).toBe("neon");
    expect(resolveModelAccent("gemini-4-neon", { isFrontier: true })).toBe("neon");
  });

  it("resolves Frontier Carbon/Argon models and explicit isFrontier flags to 'frontier'", () => {
    expect(resolveModelAccent("gemini-4-argon")).toBe("frontier");
    expect(resolveModelAccent("gemini-4-carbon")).toBe("frontier");
    expect(resolveModelAccent("custom-model", { isFrontier: true })).toBe("frontier");
  });

  it("resolves Dedicated ASR models and explicit isDedicatedSpeech flags to 'asr'", () => {
    expect(resolveModelAccent("gemini-transcribe-1")).toBe("asr");
    expect(resolveModelAccent("gemini-3.5-transcribe")).toBe("asr");
    expect(resolveModelAccent("custom-asr-engine")).toBe("asr");
    expect(resolveModelAccent("custom-model", { isDedicatedSpeech: true })).toBe("asr");
  });

  it("defaults standard Helium, Hydrogen, Flash, and missing model IDs to 'standard'", () => {
    expect(resolveModelAccent("gemini-helium")).toBe("standard");
    expect(resolveModelAccent("gemini-4-helium")).toBe("standard");
    expect(resolveModelAccent("gemini-4-hydrogen")).toBe("standard");
    expect(resolveModelAccent("gemini-3.8-flash")).toBe("standard");
    expect(resolveModelAccent("gemini-flash-latest")).toBe("standard");
    expect(resolveModelAccent("")).toBe("standard");
    expect(resolveModelAccent(undefined)).toBe("standard");
    expect(resolveModelAccent(null)).toBe("standard");
  });
});

describe("AutoAssetsSelector Mode Presets", () => {
  it("keeps STANDARD_AUTO_ASSET_MODES restricted to the 4 Gemini Helium tabs (excluding Frontier deep_synthesis)", () => {
    expect(STANDARD_AUTO_ASSET_MODES).toEqual([
      "summary",
      "key_takeaways",
      "chapters",
      "social_media",
    ]);
    expect(STANDARD_AUTO_ASSET_MODES).not.toContain("deep_synthesis");
    expect(ALL_AUTO_ASSET_MODES).toEqual([...STANDARD_AUTO_ASSET_MODES, "deep_synthesis"]);
  });

  it("defaults to summary and key_takeaways only", () => {
    expect(DEFAULT_AUTO_ASSET_MODES).toEqual(["summary", "key_takeaways"]);
  });
});
