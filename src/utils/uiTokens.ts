/**
 * Design Tokens for UI Consistency
 *
 * Enforces uniform dimensions, corner radii, elevation/shadows, and model-aware
 * semantic color accents across Light and Dark themes.
 */

export type ModelAccentTier = "standard" | "frontier" | "asr";

export const HEADER_CONTROL_TOKENS = {
  /** Unified height for all main header controls (32px / 2rem) */
  height: "h-8",
  /** Unified corner radius for header interactive items */
  radius: "rounded-lg",
  /** Unified shadow elevation for header buttons and controls */
  shadow: "shadow-xs",
  /** Unified square dimensions for icon-only header buttons (32px x 32px) */
  iconButtonSize: "h-8 w-8",
  /** Composite class for header interactive controls */
  baseControl: "h-8 rounded-lg shadow-xs",
  /** Composite class for header icon buttons */
  baseIconButton: "h-8 w-8 rounded-lg flex items-center justify-center shrink-0",
} as const;

export interface ModelAccentTheme {
  tier: ModelAccentTier;
  /** Top header model selector button styling */
  headerTrigger: string;
  /** Header ping dot outer ring */
  pingOuter: string;
  /** Header ping dot solid center */
  pingInner: string;
  /** Compact tier / model badge */
  badge: string;
  /** Active Loaded Model card surface in Model Orchestration modal */
  activeCard: string;
  /** Active row in Fallback Cascade list */
  cascadeRowActive: string;
  /** Inactive highlighted row in Fallback Cascade list */
  cascadeRowInactive: string;
  /** Callout / notice surface */
  callout: string;
  /** Primary icon color */
  icon: string;
  /** Primary text accent */
  accentText: string;
  /** Hover text accent */
  hoverText: string;
  /** Active segmented tab text (on white/dark surface) */
  segmentedTabActive: string;
  /** Active underline tab (border + text) */
  underlineTabActive: string;
  /** Focus ring utility */
  focusRing: string;
  /** Primary solid CTA button */
  ctaButton: string;
  /** Soft pill / counter badge (e.g. Recommended, Speaker count) */
  softBadge: string;
  /** Solid count pill */
  solidBadge: string;
  /** Active selectable card (e.g. Formatting Workflow preset) */
  cardSelected: string;
  /** Active compact toggle button (e.g. Compression Profile) */
  chipSelected: string;
  /** Drag-and-drop active zone */
  dropzoneDragActive: string;
  /** Drag-and-drop hover border */
  dropzoneHoverBorder: string;
  /** Checkbox accent + ring */
  checkbox: string;
  /** Progress ring hex stroke color */
  progressStrokeHex: string;
  /** Progress ping background */
  progressHalo: string;
  /** Spinner border */
  spinnerBorder: string;
  /** Solid progress bar fill */
  progressBarFill: string;
  /** Active playing transcript paragraph container */
  activeParagraph: string;
  /** Active playing transcript paragraph inner border/bg */
  activeParagraphInner: string;
  /** Clickable timestamp pill inside transcript */
  timestampButton: string;
  /** Play icon fill/text inside timestamp pill */
  timestampPlayIcon: string;
  /** Active Audio Player toggle button */
  audioToggleActive: string;
  /** Active Audio Player icon tint */
  audioToggleActiveIcon: string;
  /** Queue selected row accent */
  queueRowSelected: string;
  /** Quick Preview active filename badge (on dark preview panel) */
  darkPreviewBadge: string;
  /** Re-run Combined button highlight */
  rerunHighlight: string;
  /** Mobile review icon wrapper */
  reviewIconBox: string;
}

/**
 * Dedicated Frontier Tier (Gemini 4 Argon / Neon / Deep Synthesis) Theme Tokens
 *
 * Reserves purple exclusively for higher-cost paid Frontier models and
 * Deep Synthesis controls across both Light and Dark themes.
 */
export const FRONTIER_THEME_TOKENS = {
  /** Top header model selector button when a Frontier model is prioritized */
  headerTrigger:
    "border-purple-300/90 bg-purple-50/80 text-purple-900 hover:border-purple-400 hover:bg-purple-100/70 focus-visible:ring-purple-500 dark:border-purple-700/80 dark:bg-purple-950/50 dark:text-purple-100 dark:hover:border-purple-600 dark:hover:bg-purple-950/80",
  /** Compact Frontier / Argon badge */
  badge:
    "border-purple-200/80 bg-purple-100 text-purple-800 dark:border-purple-800/80 dark:bg-purple-950 dark:text-purple-200",
  /** Active Loaded Model card surface when a Frontier model is active */
  activeCard:
    "border-purple-200/90 bg-gradient-to-br from-purple-50/90 via-fuchsia-50/40 to-slate-50/50 dark:border-purple-800/70 dark:from-purple-950/50 dark:via-slate-900/60 dark:to-fuchsia-950/30",
  /** Active Frontier row in Fallback Cascade list */
  cascadeRowActive:
    "border-purple-300 bg-purple-50/90 font-bold text-purple-950 shadow-2xs dark:border-purple-700 dark:bg-purple-950/70 dark:text-purple-100",
  /** Pre-transcription Frontier opt-in toggle when enabled */
  toggleActive:
    "border-purple-500 bg-purple-50/90 text-purple-900 shadow-2xs ring-1 ring-purple-500/30 dark:border-purple-400/90 dark:bg-purple-950/60 dark:text-purple-100 dark:ring-purple-400/20",
  /** Pre-transcription Frontier opt-in toggle when inactive (subtle purple cue distinguishes from standard slate buttons) */
  toggleInactive:
    "border-purple-200/90 bg-purple-50/30 text-purple-800/80 hover:border-purple-300 hover:bg-purple-50/70 dark:border-purple-900/70 dark:bg-purple-950/20 dark:text-purple-300/80 dark:hover:border-purple-700/80 dark:hover:bg-purple-950/40",
  /** Frontier icon tint */
  icon: "text-purple-600 dark:text-purple-400",
  /** Frontier status/notice callout */
  callout:
    "border-purple-200/80 bg-purple-50/90 text-purple-900 dark:border-purple-800/80 dark:bg-purple-950/40 dark:text-purple-200",
  /** Frontier text note */
  accentText: "text-purple-700 dark:text-purple-300",
  /** Primary Frontier action button */
  ctaButton:
    "bg-purple-600 text-white hover:bg-purple-700 focus-visible:ring-purple-500 dark:bg-purple-600 dark:hover:bg-purple-500",
  /** Compact asset availability icon in job queue rows */
  miniIcon:
    "border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-800 dark:bg-purple-950/70 dark:text-purple-300",
} as const;

/**
 * Dedicated ASR Tier (Gemini Transcribe 1) Theme Tokens
 *
 * Uses warm burnt orange across Light and Dark themes to clearly distinguish
 * dedicated speech-to-text mode from standard Hydrogen (blue), Frontier (purple),
 * and yellow-tinted warning/fallback badges (amber).
 */
export const DEDICATED_ASR_THEME_TOKENS = {
  /** Top header model selector button when Dedicated ASR is prioritized */
  headerTrigger:
    "border-orange-300/90 bg-orange-50/85 text-orange-950 hover:border-orange-400 hover:bg-orange-100/70 focus-visible:ring-orange-500 dark:border-orange-700/80 dark:bg-orange-950/50 dark:text-orange-100 dark:hover:border-orange-600 dark:hover:bg-orange-950/80",
  /** Compact Dedicated ASR badge */
  badge:
    "border-orange-200/90 bg-orange-100 text-orange-800 dark:border-orange-800/80 dark:bg-orange-950 dark:text-orange-200",
  /** Active Loaded Model card surface when Dedicated ASR is active */
  activeCard:
    "border-orange-200/90 bg-gradient-to-br from-orange-50/90 via-amber-50/40 to-slate-50/50 dark:border-orange-800/70 dark:from-orange-950/50 dark:via-slate-900/60 dark:to-amber-950/25",
  /** Active Dedicated ASR row in Fallback Cascade list */
  cascadeRowActive:
    "border-orange-300 bg-orange-50/90 font-bold text-orange-950 shadow-2xs dark:border-orange-700 dark:bg-orange-950/70 dark:text-orange-100",
  /** Dedicated ASR icon tint */
  icon: "text-orange-600 dark:text-orange-400",
  /** Dedicated ASR notice/trade-off callout */
  callout:
    "border-orange-200/90 bg-orange-50/90 text-orange-950 dark:border-orange-800/80 dark:bg-orange-950/45 dark:text-orange-200",
  /** Dedicated ASR text note */
  accentText: "text-orange-700 dark:text-orange-300",
  /** Primary Dedicated ASR action button */
  ctaButton:
    "bg-orange-600 text-white hover:bg-orange-700 focus-visible:ring-orange-500 dark:bg-orange-600 dark:hover:bg-orange-500",
} as const;

/**
 * Complete Model-Aware Accent Theme Map
 *
 * Drives workflow and per-transcript UI accents without altering ScribeNode
 * application branding or global status colors (emerald/amber/red).
 */
export const MODEL_ACCENT_THEMES: Record<ModelAccentTier, ModelAccentTheme> = {
  standard: {
    tier: "standard",
    headerTrigger:
      "border-slate-200/90 bg-slate-50/90 text-slate-700 hover:border-slate-300 hover:bg-slate-100/90 focus-visible:ring-blue-500 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800",
    pingOuter: "bg-emerald-400",
    pingInner: "bg-emerald-500",
    badge:
      "border-blue-200/60 bg-blue-100 text-blue-700 dark:border-blue-800/80 dark:bg-blue-950 dark:text-blue-300",
    activeCard:
      "border-blue-100 bg-gradient-to-br from-blue-50/80 via-slate-50/50 to-indigo-50/40 dark:border-blue-900/60 dark:from-blue-950/40 dark:via-slate-800/40 dark:to-indigo-950/40",
    cascadeRowActive:
      "border-blue-200 bg-blue-50/90 font-bold text-blue-900 shadow-2xs dark:border-blue-800 dark:bg-blue-950/80 dark:text-blue-200",
    cascadeRowInactive:
      "border-slate-200/70 bg-slate-50/50 text-slate-700 hover:border-blue-200 hover:bg-blue-50/50 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:border-blue-800 dark:hover:bg-blue-950/40",
    callout:
      "border-blue-200/80 bg-blue-50/90 text-blue-900 dark:border-blue-800/80 dark:bg-blue-950/40 dark:text-blue-200",
    icon: "text-blue-600 dark:text-blue-400",
    accentText: "text-blue-600 dark:text-blue-400",
    hoverText: "hover:text-blue-600 dark:hover:text-blue-400",
    segmentedTabActive: "bg-white text-blue-700 shadow-sm dark:bg-slate-900 dark:text-blue-400",
    underlineTabActive:
      "border-blue-600 bg-white text-blue-600 dark:border-blue-500 dark:bg-slate-900 dark:text-blue-400",
    focusRing: "focus:ring-blue-500 focus-visible:ring-blue-500",
    ctaButton:
      "bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-500 dark:bg-blue-600 dark:hover:bg-blue-500",
    softBadge:
      "border-blue-200/60 bg-blue-100 text-blue-800 dark:border-blue-800/80 dark:bg-blue-950 dark:text-blue-300",
    solidBadge: "bg-blue-600 text-white dark:bg-blue-500",
    cardSelected:
      "border-blue-500 bg-blue-50/15 ring-1 ring-blue-500 dark:border-blue-500/90 dark:bg-blue-950/30 dark:ring-blue-500/70",
    chipSelected:
      "border-blue-500 bg-blue-50/35 font-bold text-blue-700 dark:border-blue-500/90 dark:bg-blue-950/50 dark:text-blue-300",
    dropzoneDragActive: "border-blue-500 bg-blue-50/40 dark:border-blue-400 dark:bg-blue-950/40",
    dropzoneHoverBorder:
      "border-slate-200 hover:border-blue-400 hover:bg-slate-50/50 dark:border-slate-700 dark:hover:border-blue-500 dark:hover:bg-slate-800/40",
    checkbox: "accent-blue-600 text-blue-600 focus:ring-blue-500 dark:accent-blue-500",
    progressStrokeHex: "#2563eb",
    progressHalo: "bg-blue-50 dark:bg-blue-950/40",
    spinnerBorder: "border-blue-600 dark:border-blue-400",
    progressBarFill: "bg-blue-600 dark:bg-blue-500",
    activeParagraph:
      "border border-blue-200/80 bg-blue-50/80 shadow-xs ring-1 ring-blue-300/30 dark:border-blue-800/80 dark:bg-blue-950/40",
    activeParagraphInner:
      "rounded-r-lg border-l-blue-600 bg-blue-50/40 dark:border-l-blue-500 dark:bg-blue-950/30",
    timestampButton:
      "border-blue-200/80 bg-blue-50/90 text-blue-700 hover:bg-blue-100 hover:text-blue-800 focus-visible:ring-blue-500 dark:border-blue-800 dark:bg-blue-950/80 dark:text-blue-300 dark:hover:bg-blue-900 dark:hover:text-blue-200",
    timestampPlayIcon: "fill-blue-600 text-blue-600 dark:fill-blue-400 dark:text-blue-400",
    audioToggleActive:
      "border-slate-900 bg-slate-900 text-white dark:border-blue-600 dark:bg-blue-600 dark:text-white",
    audioToggleActiveIcon: "text-blue-400 dark:text-blue-200",
    queueRowSelected: "border-blue-500 bg-blue-50/50 shadow-sm dark:bg-blue-950/40",
    darkPreviewBadge: "border-blue-500/20 bg-blue-500/15 text-blue-400",
    rerunHighlight:
      "border-slate-200/60 bg-white text-blue-700 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400 dark:hover:bg-slate-800",
    reviewIconBox: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
  },
  frontier: {
    tier: "frontier",
    headerTrigger: FRONTIER_THEME_TOKENS.headerTrigger,
    pingOuter: "bg-purple-400",
    pingInner: "bg-purple-500",
    badge: FRONTIER_THEME_TOKENS.badge,
    activeCard: FRONTIER_THEME_TOKENS.activeCard,
    cascadeRowActive: FRONTIER_THEME_TOKENS.cascadeRowActive,
    cascadeRowInactive:
      "border-purple-200/80 bg-purple-50/30 text-slate-700 hover:border-purple-300 hover:bg-purple-50/70 dark:border-purple-900/70 dark:bg-purple-950/20 dark:text-slate-200 dark:hover:border-purple-700 dark:hover:bg-purple-950/40",
    callout: FRONTIER_THEME_TOKENS.callout,
    icon: FRONTIER_THEME_TOKENS.icon,
    accentText: FRONTIER_THEME_TOKENS.accentText,
    hoverText: "hover:text-purple-700 dark:hover:text-purple-300",
    segmentedTabActive: "bg-white text-purple-700 shadow-sm dark:bg-slate-900 dark:text-purple-300",
    underlineTabActive:
      "border-purple-600 bg-white text-purple-700 dark:border-purple-400 dark:bg-slate-900 dark:text-purple-300",
    focusRing: "focus:ring-purple-500 focus-visible:ring-purple-500",
    ctaButton: FRONTIER_THEME_TOKENS.ctaButton,
    softBadge:
      "border-purple-200/80 bg-purple-100 text-purple-800 dark:border-purple-800/80 dark:bg-purple-950 dark:text-purple-200",
    solidBadge: "bg-purple-600 text-white dark:bg-purple-500",
    cardSelected:
      "border-purple-500 bg-purple-50/25 ring-1 ring-purple-500 dark:border-purple-400/90 dark:bg-purple-950/35 dark:ring-purple-400/70",
    chipSelected:
      "border-purple-500 bg-purple-50/50 font-bold text-purple-800 dark:border-purple-400/90 dark:bg-purple-950/55 dark:text-purple-200",
    dropzoneDragActive:
      "border-purple-500 bg-purple-50/45 dark:border-purple-400 dark:bg-purple-950/45",
    dropzoneHoverBorder:
      "border-slate-200 hover:border-purple-400 hover:bg-purple-50/30 dark:border-slate-700 dark:hover:border-purple-500 dark:hover:bg-purple-950/25",
    checkbox: "accent-purple-600 text-purple-600 focus:ring-purple-500 dark:accent-purple-500",
    progressStrokeHex: "#9333ea",
    progressHalo: "bg-purple-50 dark:bg-purple-950/45",
    spinnerBorder: "border-purple-600 dark:border-purple-400",
    progressBarFill: "bg-purple-600 dark:bg-purple-500",
    activeParagraph:
      "border border-purple-200/80 bg-purple-50/80 shadow-xs ring-1 ring-purple-300/30 dark:border-purple-800/80 dark:bg-purple-950/40",
    activeParagraphInner:
      "rounded-r-lg border-l-purple-600 bg-purple-50/45 dark:border-l-purple-400 dark:bg-purple-950/35",
    timestampButton:
      "border-purple-200/80 bg-purple-50/90 text-purple-700 hover:bg-purple-100 hover:text-purple-800 focus-visible:ring-purple-500 dark:border-purple-800 dark:bg-purple-950/80 dark:text-purple-300 dark:hover:bg-purple-900 dark:hover:text-purple-200",
    timestampPlayIcon: "fill-purple-600 text-purple-600 dark:fill-purple-400 dark:text-purple-400",
    audioToggleActive:
      "border-purple-700 bg-purple-700 text-white dark:border-purple-600 dark:bg-purple-600 dark:text-white",
    audioToggleActiveIcon: "text-purple-200 dark:text-purple-100",
    queueRowSelected: "border-purple-500 bg-purple-50/50 shadow-sm dark:bg-purple-950/40",
    darkPreviewBadge: "border-purple-500/30 bg-purple-500/20 text-purple-300",
    rerunHighlight:
      "border-purple-200/70 bg-white text-purple-700 hover:bg-purple-50 dark:border-purple-800/80 dark:bg-slate-900 dark:text-purple-300 dark:hover:bg-purple-950/50",
    reviewIconBox: "bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300",
  },
  asr: {
    tier: "asr",
    headerTrigger: DEDICATED_ASR_THEME_TOKENS.headerTrigger,
    pingOuter: "bg-orange-400",
    pingInner: "bg-orange-500",
    badge: DEDICATED_ASR_THEME_TOKENS.badge,
    activeCard: DEDICATED_ASR_THEME_TOKENS.activeCard,
    cascadeRowActive: DEDICATED_ASR_THEME_TOKENS.cascadeRowActive,
    cascadeRowInactive:
      "border-orange-200/80 bg-orange-50/30 text-slate-700 hover:border-orange-300 hover:bg-orange-50/70 dark:border-orange-900/70 dark:bg-orange-950/20 dark:text-slate-200 dark:hover:border-orange-700 dark:hover:bg-orange-950/40",
    callout: DEDICATED_ASR_THEME_TOKENS.callout,
    icon: DEDICATED_ASR_THEME_TOKENS.icon,
    accentText: DEDICATED_ASR_THEME_TOKENS.accentText,
    hoverText: "hover:text-orange-700 dark:hover:text-orange-300",
    segmentedTabActive: "bg-white text-orange-700 shadow-sm dark:bg-slate-900 dark:text-orange-300",
    underlineTabActive:
      "border-orange-600 bg-white text-orange-700 dark:border-orange-400 dark:bg-slate-900 dark:text-orange-300",
    focusRing: "focus:ring-orange-500 focus-visible:ring-orange-500",
    ctaButton: DEDICATED_ASR_THEME_TOKENS.ctaButton,
    softBadge:
      "border-orange-200/90 bg-orange-100 text-orange-800 dark:border-orange-800/80 dark:bg-orange-950 dark:text-orange-200",
    solidBadge: "bg-orange-600 text-white dark:bg-orange-500",
    cardSelected:
      "border-orange-500 bg-orange-50/25 ring-1 ring-orange-500 dark:border-orange-400/90 dark:bg-orange-950/35 dark:ring-orange-400/70",
    chipSelected:
      "border-orange-500 bg-orange-50/50 font-bold text-orange-800 dark:border-orange-400/90 dark:bg-orange-950/55 dark:text-orange-200",
    dropzoneDragActive:
      "border-orange-500 bg-orange-50/45 dark:border-orange-400 dark:bg-orange-950/45",
    dropzoneHoverBorder:
      "border-slate-200 hover:border-orange-400 hover:bg-orange-50/30 dark:border-slate-700 dark:hover:border-orange-500 dark:hover:bg-orange-950/25",
    checkbox: "accent-orange-600 text-orange-600 focus:ring-orange-500 dark:accent-orange-500",
    progressStrokeHex: "#ea580c",
    progressHalo: "bg-orange-50 dark:bg-orange-950/45",
    spinnerBorder: "border-orange-600 dark:border-orange-400",
    progressBarFill: "bg-orange-600 dark:bg-orange-500",
    activeParagraph:
      "border border-orange-200/80 bg-orange-50/80 shadow-xs ring-1 ring-orange-300/30 dark:border-orange-800/80 dark:bg-orange-950/40",
    activeParagraphInner:
      "rounded-r-lg border-l-orange-600 bg-orange-50/45 dark:border-l-orange-400 dark:bg-orange-950/35",
    timestampButton:
      "border-orange-200/80 bg-orange-50/90 text-orange-700 hover:bg-orange-100 hover:text-orange-800 focus-visible:ring-orange-500 dark:border-orange-800 dark:bg-orange-950/80 dark:text-orange-300 dark:hover:bg-orange-900 dark:hover:text-orange-200",
    timestampPlayIcon: "fill-orange-600 text-orange-600 dark:fill-orange-400 dark:text-orange-400",
    audioToggleActive:
      "border-orange-700 bg-orange-700 text-white dark:border-orange-600 dark:bg-orange-600 dark:text-white",
    audioToggleActiveIcon: "text-orange-200 dark:text-orange-100",
    queueRowSelected: "border-orange-500 bg-orange-50/50 shadow-sm dark:bg-orange-950/40",
    darkPreviewBadge: "border-orange-500/30 bg-orange-500/20 text-orange-300",
    rerunHighlight:
      "border-orange-200/70 bg-white text-orange-700 hover:bg-orange-50 dark:border-orange-800/80 dark:bg-slate-900 dark:text-orange-300 dark:hover:bg-orange-950/50",
    reviewIconBox: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
  },
};

const FRONTIER_MODEL_PATTERNS = ["argon", "neon", "carbon"];

/**
 * Resolves the UI accent tier ("standard" | "frontier" | "asr") for any Gemini model ID.
 * Supports explicit flags from ModelStatusInfo as well as persisted `job.modelUsed` strings.
 */
export function resolveModelAccent(
  modelId?: string | null,
  flags?: { isFrontier?: boolean; isDedicatedSpeech?: boolean }
): ModelAccentTier {
  const normalized = (modelId || "").trim().toLowerCase();
  if (flags?.isDedicatedSpeech || normalized.includes("transcribe") || normalized.includes("asr")) {
    return "asr";
  }
  if (
    flags?.isFrontier ||
    FRONTIER_MODEL_PATTERNS.some((keyword) => normalized.includes(keyword))
  ) {
    return "frontier";
  }
  return "standard";
}
