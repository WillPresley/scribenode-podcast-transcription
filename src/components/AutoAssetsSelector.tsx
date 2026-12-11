import React from "react";
import { Check, CheckCircle2, Clock, FileText, RotateCcw, Share2, Sparkles } from "lucide-react";
import { AnalysisMode } from "../types";

export const ALL_AUTO_ASSET_MODES: AnalysisMode[] = [
  "summary",
  "key_takeaways",
  "chapters",
  "social_media",
  "deep_synthesis",
];

export const DEFAULT_AUTO_ASSET_MODES: AnalysisMode[] = ["summary", "key_takeaways"];

const ASSET_OPTIONS: Array<{
  mode: AnalysisMode;
  label: string;
  title: string;
  isFrontier?: boolean;
}> = [
  {
    mode: "summary",
    label: "Summary",
    title: "Auto-generate Executive Summary after transcription",
  },
  {
    mode: "key_takeaways",
    label: "Takeaways",
    title: "Auto-generate Key Takeaways after transcription",
  },
  {
    mode: "chapters",
    label: "Chapters",
    title: "Auto-generate Episode Chapters with timestamps",
  },
  {
    mode: "social_media",
    label: "Social",
    title: "Auto-generate listener sharing drafts",
  },
  {
    mode: "deep_synthesis",
    label: "Frontier",
    title: "Auto-generate Deep Synthesis using Gemini 4 Argon (higher frontier model cost)",
    isFrontier: true,
  },
];

interface AutoAssetsSelectorProps {
  selected: AnalysisMode[];
  serverDefaults: AnalysisMode[];
  isCustomOverride: boolean;
  onChange: (next: AnalysisMode[]) => void;
  onResetToDefaults: () => void;
}

export function AutoAssetsSelector({
  selected,
  serverDefaults,
  isCustomOverride,
  onChange,
  onResetToDefaults,
}: AutoAssetsSelectorProps) {
  const toggleMode = (mode: AnalysisMode) => {
    const exists = selected.includes(mode);
    const nextSet = new Set(selected);
    if (exists) {
      nextSet.delete(mode);
    } else {
      nextSet.add(mode);
    }
    // Preserve canonical prime-then-run order (standard Hydrogen tabs first, deep_synthesis last)
    onChange(ALL_AUTO_ASSET_MODES.filter((m) => nextSet.has(m)));
  };

  const standardSelectedCount = selected.filter((m) => m !== "deep_synthesis").length;
  const hasFrontier = selected.includes("deep_synthesis");
  const differsFromDefaults =
    isCustomOverride ||
    selected.length !== serverDefaults.length ||
    selected.some((m, idx) => serverDefaults[idx] !== m);

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200/90 bg-slate-50/80 p-3.5 dark:border-slate-700/80 dark:bg-slate-800/50">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
              Auto-Generate Insights
            </span>
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              {selected.length === 0
                ? "Off · Transcript only"
                : `${selected.length} of ${ALL_AUTO_ASSET_MODES.length} enabled`}
            </span>
          </div>
        </div>

        {/* Quick presets */}
        <div className="flex items-center gap-2 text-[10px] font-bold">
          <button
            type="button"
            onClick={() => onChange([...ALL_AUTO_ASSET_MODES])}
            disabled={selected.length === ALL_AUTO_ASSET_MODES.length}
            className="cursor-pointer text-slate-500 transition-colors hover:text-blue-600 disabled:cursor-default disabled:opacity-40 dark:text-slate-400 dark:hover:text-blue-400"
          >
            All
          </button>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>
          <button
            type="button"
            onClick={() => onChange([])}
            disabled={selected.length === 0}
            className="cursor-pointer text-slate-500 transition-colors hover:text-blue-600 disabled:cursor-default disabled:opacity-40 dark:text-slate-400 dark:hover:text-blue-400"
          >
            None
          </button>
          {differsFromDefaults && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
              <button
                type="button"
                onClick={onResetToDefaults}
                className="inline-flex cursor-pointer items-center gap-1 text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                title="Reset to server default AUTO_GENERATE_ASSETS configuration"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Defaults
              </button>
            </>
          )}
        </div>
      </div>

      {/* Interactive Toggle Controls */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        {ASSET_OPTIONS.map(({ mode, label, title, isFrontier }) => {
          const isActive = selected.includes(mode);
          return (
            <button
              key={mode}
              type="button"
              aria-pressed={isActive}
              onClick={() => toggleMode(mode)}
              title={title}
              className={`flex cursor-pointer items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-left text-[11px] font-bold transition-all focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-hidden ${
                isActive
                  ? isFrontier
                    ? "border-purple-500 bg-purple-50/70 text-purple-800 shadow-2xs dark:border-purple-500/80 dark:bg-purple-950/40 dark:text-purple-200"
                    : "border-blue-500 bg-blue-50/70 text-blue-800 shadow-2xs dark:border-blue-500/80 dark:bg-blue-950/40 dark:text-blue-200"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:bg-slate-800"
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                {mode === "summary" && (
                  <FileText
                    className={`h-3.5 w-3.5 shrink-0 ${isActive ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-slate-500"}`}
                  />
                )}
                {mode === "key_takeaways" && (
                  <CheckCircle2
                    className={`h-3.5 w-3.5 shrink-0 ${isActive ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-slate-500"}`}
                  />
                )}
                {mode === "chapters" && (
                  <Clock
                    className={`h-3.5 w-3.5 shrink-0 ${isActive ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-slate-500"}`}
                  />
                )}
                {mode === "social_media" && (
                  <Share2
                    className={`h-3.5 w-3.5 shrink-0 ${isActive ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-slate-500"}`}
                  />
                )}
                {mode === "deep_synthesis" && (
                  <Sparkles
                    className={`h-3.5 w-3.5 shrink-0 ${isActive ? "text-purple-600 dark:text-purple-400" : "text-slate-400 dark:text-slate-500"}`}
                  />
                )}
                <span className="truncate">{label}</span>
              </span>
              {isActive && (
                <Check
                  className={`h-3 w-3 shrink-0 ${isFrontier ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"}`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Concise helper explanation */}
      <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
        {selected.length === 0 ? (
          "Transcript only — you can still generate any insight manually from the Insights Hub afterward."
        ) : standardSelectedCount >= 2 ? (
          <>
            Runs sequentially right after transcription so follow-up insights reuse Gemini 4&apos;s
            5-min prefix cache (95% read discount).
            {hasFrontier && (
              <span className="ml-1 font-semibold text-purple-700 dark:text-purple-300">
                Frontier uses Gemini 4 Argon (higher paid cost, cache writes off).
              </span>
            )}
          </>
        ) : standardSelectedCount === 1 ? (
          <>
            Generates automatically after transcription and pre-warms Gemini 4&apos;s 5-min cache
            for additional manual tabs.
            {hasFrontier && (
              <span className="ml-1 font-semibold text-purple-700 dark:text-purple-300">
                Frontier uses Gemini 4 Argon (higher paid cost, cache writes off).
              </span>
            )}
          </>
        ) : (
          <span className="font-semibold text-purple-700 dark:text-purple-300">
            Frontier Deep Synthesis runs on Gemini 4 Argon after transcription (higher paid cost,
            cache writes off).
          </span>
        )}
      </p>
    </div>
  );
}
