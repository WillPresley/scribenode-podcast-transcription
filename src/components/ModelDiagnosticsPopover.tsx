import React from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Cpu,
  Sparkles,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Layers,
} from "lucide-react";
import { ModelStatusInfo } from "../types";
import { formatModelDisplayName } from "../utils/transcript";

interface ModelDiagnosticsPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  modelStatus: ModelStatusInfo;
  onSelectModel: (model: string) => void;
  onResetCascade: () => void;
  allModels: string[];
  onOpenApiSetup: () => void;
  onOpenReleaseNotes: () => void;
}

export const ModelDiagnosticsPopover: React.FC<ModelDiagnosticsPopoverProps> = ({
  isOpen,
  onClose,
  modelStatus,
  onSelectModel,
  onResetCascade,
  allModels,
  onOpenApiSetup,
  onOpenReleaseNotes,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Mobile backdrop for outside tap dismissal */}
          <div
            className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs md:hidden"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="fixed top-16 right-3 left-3 z-50 mt-2 max-h-[85vh] w-auto max-w-[calc(100vw-24px)] overflow-y-auto rounded-2xl border border-slate-200/90 bg-white p-4 text-slate-800 shadow-2xl sm:absolute sm:top-full sm:right-0 sm:left-auto sm:w-[500px] sm:p-5 md:-right-24 md:max-h-none md:w-[740px] lg:right-0 lg:w-[780px] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
            role="dialog"
            aria-label="Gemini Model Orchestration & Health"
          >
            {/* Top Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="shrink-0 rounded-xl border border-blue-100/60 bg-blue-50 p-2 text-blue-600 dark:border-blue-800/60 dark:bg-blue-950/60 dark:text-blue-400">
                  <Cpu className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Gemini Model Orchestration
                    </h4>
                    <span className="xs:inline-flex hidden items-center gap-1 rounded-md border border-blue-200/60 bg-blue-50 px-2 py-0.5 text-[9px] font-extrabold tracking-wider text-blue-700 uppercase dark:border-blue-800/80 dark:bg-blue-950 dark:text-blue-300">
                      9-Tier Cascade
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Real-time model routing & multi-tier automatic failover cascade
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-hidden dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Close Model Orchestration Modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Main Body: 2-Column Grid on Desktop, Clean Stack on Mobile */}
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12 md:gap-5">
              {/* Left Column: Active Model & Model Selector (md:col-span-5) */}
              <div className="flex flex-col justify-between space-y-3 md:col-span-5 md:space-y-3.5 md:pr-1">
                {/* Active Loaded Model Card */}
                <div className="rounded-xl border border-blue-100 bg-gradient-to-br from-blue-50/80 via-slate-50/50 to-indigo-50/40 p-3.5 dark:border-blue-900/60 dark:from-blue-950/40 dark:via-slate-800/40 dark:to-indigo-950/40">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[10px] font-bold tracking-wider text-blue-700 uppercase dark:text-blue-400">
                      Active Loaded Model
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[9px] font-bold tracking-wider whitespace-nowrap uppercase ${
                        modelStatus.status === "optimal"
                          ? modelStatus.isFrontierSelection
                            ? "border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-800 dark:bg-purple-950/60 dark:text-purple-300"
                            : modelStatus.isDedicatedSpeechSelection ||
                                modelStatus.activeModel === "gemini-transcribe-1"
                              ? "border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : modelStatus.status === "fallback_active"
                            ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                            : "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
                      }`}
                    >
                      {modelStatus.status === "optimal"
                        ? modelStatus.isFrontierSelection
                          ? "Frontier Tier"
                          : modelStatus.isDedicatedSpeechSelection ||
                              modelStatus.activeModel === "gemini-transcribe-1"
                            ? "Dedicated ASR"
                            : "Optimal Tier"
                        : modelStatus.status === "fallback_active"
                          ? "Failover Engaged"
                          : "High Demand"}
                    </span>
                  </div>
                  <div className="truncate text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                    {formatModelDisplayName(modelStatus.activeModel)}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-500 select-all dark:text-slate-400">
                    {modelStatus.activeModel}
                  </div>
                </div>

                {/* Choose Primary Model Card */}
                <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-3.5 dark:border-slate-700/80 dark:bg-slate-800/60">
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="model-select-dropdown"
                      className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-700 uppercase dark:text-slate-300"
                    >
                      <Sparkles className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                      Prioritize Model
                    </label>
                    {(modelStatus.isCustomSelection ||
                      modelStatus.isFrontierSelection ||
                      modelStatus.isDedicatedSpeechSelection ||
                      modelStatus.activeModel !== modelStatus.primaryModel) && (
                      <button
                        type="button"
                        onClick={onResetCascade}
                        className="flex cursor-pointer items-center gap-1 text-[10px] font-bold text-blue-600 transition-colors hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
                        title="Reset to default Gemini 4 Hydrogen cascade"
                      >
                        <RotateCcw className="h-2.5 w-2.5" />
                        Reset to Default
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <select
                      id="model-select-dropdown"
                      value={modelStatus.activeModel}
                      onChange={(e) => onSelectModel(e.target.value)}
                      className="w-full cursor-pointer appearance-none rounded-lg border border-slate-300 bg-white py-2 pr-8 pl-2.5 text-xs font-semibold text-slate-800 shadow-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {allModels.map((m) => {
                        const isFrontier = m === "gemini-4-argon";
                        const isDedicatedSpeech = m === "gemini-transcribe-1";
                        const isPrimary = m === modelStatus.primaryModel;
                        return (
                          <option
                            key={m}
                            value={m}
                            className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                          >
                            {formatModelDisplayName(m)}{" "}
                            {isPrimary
                              ? "★ (Flagship Default)"
                              : isFrontier
                                ? "⚡ (Frontier Model - Paid Tier)"
                                : isDedicatedSpeech
                                  ? "— Dedicated ASR (Opt-In)"
                                  : ""}
                          </option>
                        );
                      })}
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  </div>
                  <p className="mt-1.5 text-[10px] leading-normal text-slate-500 dark:text-slate-400">
                    Prioritizes this model first. If high demand or rate limits occur, ScribeNode
                    cascades down the sequence.
                  </p>
                </div>

                {/* Notice / Reason banner if applicable */}
                {(modelStatus.isDedicatedSpeechSelection ||
                  modelStatus.activeModel === "gemini-transcribe-1") &&
                modelStatus.status === "optimal" ? (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/90 p-2.5 text-[11px] text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div className="min-w-0 leading-snug">
                      <div className="text-[11px] font-bold">Dedicated ASR Trade-Offs</div>
                      <div className="mt-1 space-y-1 text-[10px] text-slate-700 dark:text-slate-300">
                        <p>
                          <span className="font-semibold text-teal-800 dark:text-teal-300">
                            Best for:
                          </span>{" "}
                          Up to 8h audio, noisy/accented speech, word-level timestamps, and
                          1,000-term glossary biasing.
                        </p>
                        <p>
                          <span className="font-semibold text-amber-900 dark:text-amber-300">
                            Drawbacks:
                          </span>{" "}
                          Native speaker diarization only works on clips under 15 min, SMART mode
                          cannot combine with timestamps/diarization, and ScribeNode runs a 2nd LLM
                          pass for Markdown & host names (extra latency & output tokens). Keep{" "}
                          <span className="font-semibold">Gemini 4 Hydrogen</span> for most
                          podcasts.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  modelStatus.lastFallbackReason && (
                    <div
                      className={`flex items-start gap-2 rounded-xl border p-2.5 text-[11px] ${
                        modelStatus.status === "degraded"
                          ? "border-red-200 bg-red-50/90 text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                          : modelStatus.isFrontierSelection
                            ? "border-purple-200 bg-purple-50/90 text-purple-900 dark:border-purple-900/60 dark:bg-purple-950/40 dark:text-purple-300"
                            : modelStatus.isCustomSelection
                              ? "border-indigo-200 bg-indigo-50/90 text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300"
                              : "border-amber-200 bg-amber-50/90 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                      }`}
                    >
                      <AlertCircle
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                          modelStatus.status === "degraded"
                            ? "text-red-600 dark:text-red-400"
                            : modelStatus.isFrontierSelection
                              ? "text-purple-600 dark:text-purple-400"
                              : modelStatus.isCustomSelection
                                ? "text-indigo-600 dark:text-indigo-400"
                                : "text-amber-600 dark:text-amber-400"
                        }`}
                      />
                      <div className="min-w-0 leading-snug">
                        <div className="text-[11px] font-bold">
                          {modelStatus.status === "degraded"
                            ? "High Demand Notice"
                            : modelStatus.isFrontierSelection
                              ? "Frontier Priority Active"
                              : modelStatus.isCustomSelection
                                ? "Custom Priority Active"
                                : "Failover Status"}
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-700 dark:text-slate-300">
                          {modelStatus.lastFallbackReason}
                        </div>
                      </div>
                    </div>
                  )
                )}

                {/* Footer Links in Left Column on Desktop */}
                <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenApiSetup();
                    }}
                    className="cursor-pointer font-semibold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Google Cloud API Guide ➔
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenReleaseNotes();
                    }}
                    className="cursor-pointer text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    Release Notes
                  </button>
                </div>
              </div>

              {/* Right Column: 9-Tier Fallback Chain List (md:col-span-7) */}
              <div className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 sm:p-3.5 md:col-span-7 dark:border-slate-800 dark:bg-slate-950/50">
                <div>
                  <div className="mb-2 flex items-center justify-between border-b border-slate-200/60 pb-1.5 dark:border-slate-800">
                    <span className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                      <Layers className="h-3 w-3 text-slate-400" />
                      Automatic Failover Pipeline Topology
                    </span>
                    <span className="font-mono text-[9px] text-slate-400 dark:text-slate-500">
                      High-Priority ➔ Low-Demand
                    </span>
                  </div>

                  <div className="max-h-[290px] space-y-1.5 overflow-y-auto pr-1">
                    {modelStatus.fallbackModels.map((m, idx) => {
                      const isActive = m === modelStatus.activeModel;
                      const isDefaultPrimary = m === modelStatus.primaryModel;
                      const modelError = modelStatus.modelErrors?.[m];

                      return (
                        <div
                          key={m}
                          onClick={() => {
                            if (!isActive) onSelectModel(m);
                          }}
                          className={`rounded-lg border p-2 text-xs transition-all ${
                            isActive
                              ? "border-blue-400 bg-white shadow-2xs ring-1 ring-blue-500/20 dark:border-blue-600 dark:bg-slate-800"
                              : "cursor-pointer border-slate-200/70 bg-white/70 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-slate-700 dark:hover:bg-slate-800/80"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${
                                  isActive
                                    ? "bg-blue-600 text-white"
                                    : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`truncate text-[11px] font-semibold ${isActive ? "text-blue-900 dark:text-blue-200" : "text-slate-800 dark:text-slate-200"}`}
                                  >
                                    {formatModelDisplayName(m)}
                                  </span>
                                  {isDefaultPrimary && (
                                    <span className="py-0.2 rounded bg-blue-100 px-1 text-[8px] font-bold text-blue-700 uppercase dark:bg-blue-950 dark:text-blue-300">
                                      Primary Default
                                    </span>
                                  )}
                                  {m === "gemini-4-argon" && (
                                    <span className="py-0.2 rounded border border-purple-200/60 bg-purple-100 px-1 text-[8px] font-bold text-purple-700 uppercase dark:border-purple-800 dark:bg-purple-950 dark:text-purple-300">
                                      Frontier
                                    </span>
                                  )}
                                  {m === "gemini-transcribe-1" && (
                                    <span className="py-0.2 rounded border border-teal-200/60 bg-teal-100 px-1 text-[8px] font-bold text-teal-700 uppercase dark:border-teal-800 dark:bg-teal-950 dark:text-teal-300">
                                      Dedicated ASR
                                    </span>
                                  )}
                                </div>
                                <div className="truncate font-mono text-[9px] text-slate-400 dark:text-slate-500">
                                  {m}
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              {isActive ? (
                                <span className="flex items-center gap-1 text-[10px] font-bold whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                                  <CheckCircle2 className="h-3 w-3 text-emerald-500" /> Active #1
                                </span>
                              ) : (
                                <span className="text-[10px] font-medium whitespace-nowrap text-slate-400 transition-colors hover:text-blue-600 dark:hover:text-blue-400">
                                  Prioritize ↗
                                </span>
                              )}
                            </div>
                          </div>
                          {modelError && (
                            <div className="mt-1 flex items-center gap-1 pl-6 text-[10px] leading-snug font-normal text-amber-800 dark:text-amber-300">
                              <AlertCircle className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
                              <span>{modelError.friendlyMessage}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
