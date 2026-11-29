import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Cpu,
  Key,
  Zap,
  ShieldCheck,
  Archive,
  GitBranch,
  ExternalLink,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  History,
} from "lucide-react";
import { ModelStatusInfo } from "../types";
import { formatModelDisplayName } from "../utils/transcript";
import { parseChangelog } from "../utils/changelog";
import changelogMarkdown from "../../CHANGELOG.md?raw";

export type AboutModalTab = "overview" | "api_setup" | "release_notes";

interface AboutReleaseNotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: AboutModalTab;
  modelStatus: ModelStatusInfo;
  onOpenBackupRestoreModal: () => void;
}

export const AboutReleaseNotesModal: React.FC<AboutReleaseNotesModalProps> = ({
  isOpen,
  onClose,
  initialTab = "overview",
  modelStatus,
  onOpenBackupRestoreModal,
}) => {
  const [activeTab, setActiveTab] = useState<AboutModalTab>(initialTab);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);
  const [showFullChangelog, setShowFullChangelog] = useState(false);

  const releases = useMemo(() => parseChangelog(changelogMarkdown), []);
  const latestRelease = releases[0];
  const recentReleases = releases.slice(1, 4);
  const olderReleases = releases.slice(4);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setShowFullChangelog(false);
    }
  }, [isOpen, initialTab]);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippet(id);
    setTimeout(() => setCopiedSnippet(null), 2000);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.2 }}
            className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl transition-colors dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Modal Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-800 bg-slate-900 p-4 text-white sm:p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 p-2 shadow-sm">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-full w-full"
                  >
                    <path
                      d="M4 11V13M8 7V17M12 3V21M16 6V18M20 10V14"
                      stroke="white"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <circle cx="12" cy="3" r="2" fill="white" />
                    <circle cx="16" cy="18" r="2" fill="white" />
                  </svg>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold tracking-tight text-white sm:text-lg">
                      Scribe<span className="text-blue-300">Node</span>
                    </h2>
                    <span className="rounded-full border border-blue-400/30 bg-blue-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-300">
                      v{latestRelease?.version || "1.7.0"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">AI Speech & Transcript Engine</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-hidden"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Tab Switcher */}
            <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50/80 px-4 pt-2 dark:border-slate-800 dark:bg-slate-950/60">
              <button
                type="button"
                onClick={() => setActiveTab("overview")}
                className={`flex cursor-pointer items-center gap-1.5 rounded-t-lg border-x border-t px-3 py-2 text-xs font-bold whitespace-nowrap transition-all ${
                  activeTab === "overview"
                    ? "-mb-[1px] border-slate-200 bg-white text-blue-600 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-blue-400"
                    : "border-transparent bg-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200"
                }`}
              >
                <Cpu className="h-3.5 w-3.5" />
                <span>Overview</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("api_setup")}
                className={`flex cursor-pointer items-center gap-1.5 rounded-t-lg border-x border-t px-3 py-2 text-xs font-bold whitespace-nowrap transition-all ${
                  activeTab === "api_setup"
                    ? "-mb-[1px] border-slate-200 bg-white text-blue-600 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-blue-400"
                    : "border-transparent bg-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200"
                }`}
              >
                <Key className="h-3.5 w-3.5 text-blue-500" />
                <span>API & Cloud Setup</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("release_notes")}
                className={`flex cursor-pointer items-center gap-1.5 rounded-t-lg border-x border-t px-3 py-2 text-xs font-bold whitespace-nowrap transition-all ${
                  activeTab === "release_notes"
                    ? "-mb-[1px] border-slate-200 bg-white text-blue-600 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-blue-400"
                    : "border-transparent bg-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200"
                }`}
              >
                <Zap className="h-3.5 w-3.5 text-amber-500" />
                <span>What's New v{latestRelease?.version || "1.7.0"}</span>
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="space-y-6 overflow-y-auto p-5 text-xs leading-relaxed text-slate-700 sm:p-6 dark:text-slate-300">
              {/* TAB 1: SYSTEM OVERVIEW */}
              {activeTab === "overview" && (
                <div className="space-y-6">
                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-900 uppercase dark:text-slate-100">
                      <Cpu className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      Speech Intelligence Engine
                    </h3>
                    <p className="mb-3 text-slate-600 dark:text-slate-400">
                      ScribeNode is an AI-powered speech intelligence engine built for processing
                      podcasts, interviews, and audio recordings into publication-ready transcripts
                      with speaker diarization, timestamps, and multi-format content pipelines.
                    </p>
                    <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 font-mono text-[11px] dark:border-slate-700/80 dark:bg-slate-800/50">
                      <div>
                        <span className="block text-[10px] text-slate-400 dark:text-slate-500">
                          CORE AI MODEL
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {formatModelDisplayName(modelStatus.activeModel)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400 dark:text-slate-500">
                          SERVER FRAMEWORK
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          Express 5.3 / Node 26
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400 dark:text-slate-500">
                          BUILD ENGINE
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          Vite 8 / React 19
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400 dark:text-slate-500">
                          THEME SYSTEM
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          Light / Dark / Auto OS
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quick API Callout Banner */}
                  <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/80 p-3.5 dark:border-blue-900/60 dark:bg-blue-950/40">
                    <Key className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                    <div className="space-y-1">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        Custom Google Cloud & Gemini API Key:
                      </span>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        Using your own Gemini key? Make sure the{" "}
                        <strong className="text-slate-900 dark:text-white">
                          Generative Language API
                        </strong>{" "}
                        is activated on your Google Cloud project.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab("api_setup")}
                        className="mt-1 inline-flex cursor-pointer items-center gap-1 font-bold text-blue-700 hover:text-blue-800 hover:underline dark:text-blue-400 dark:hover:text-blue-300"
                      >
                        View Google Cloud Setup Guide ➔
                      </button>
                    </div>
                  </div>

                  {/* Privacy & Storage */}
                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-900 uppercase dark:text-slate-100">
                      <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      Privacy & Local Storage
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400">
                      Audio files are processed via secure server-side Gemini API proxy calls. Audio
                      files are retained locally in persistent Docker storage for playback and
                      scrubbing, while transcripts remain saved locally in volume persistence.
                    </p>
                  </div>

                  {/* Homelab Backup Banner */}
                  <div className="flex items-start gap-3 rounded-xl border border-indigo-200 bg-indigo-50/80 p-3.5 dark:border-indigo-900/60 dark:bg-indigo-950/40">
                    <Archive className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <div className="space-y-1">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        Homelab & Docker Backup / Restore:
                      </span>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        Easily export your transcripts, notes, and audio into dated ZIP snapshots,
                        or restore a previous installation with one click.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenBackupRestoreModal();
                        }}
                        className="mt-1 inline-flex cursor-pointer items-center gap-1 font-bold text-indigo-700 hover:text-indigo-800 hover:underline dark:text-indigo-400 dark:hover:text-indigo-300"
                      >
                        Open Backup & Restore Center ➔
                      </button>
                    </div>
                  </div>

                  {/* Open Source Repository */}
                  <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
                    <a
                      href="https://github.com/WillPresley/scribenode-podcast-transcription"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center justify-between rounded-xl border border-slate-200/90 bg-slate-50 p-3.5 text-slate-800 transition-all hover:border-blue-300 hover:bg-blue-50/70 dark:border-slate-700/80 dark:bg-slate-800/40 dark:text-slate-200 dark:hover:border-blue-700 dark:hover:bg-slate-800/80"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white shadow-2xs transition-colors group-hover:bg-blue-600 dark:bg-slate-800">
                          <GitBranch className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-slate-900 group-hover:text-blue-700 dark:text-white dark:group-hover:text-blue-400">
                              WillPresley/scribenode-podcast-transcription
                            </span>
                            <span className="py-0.2 rounded bg-slate-200 px-1.5 font-mono text-[9px] font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                              GitHub
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            Explore source code, self-hosted Docker instructions, and CI/CD
                            pipelines
                          </p>
                        </div>
                      </div>
                      <ExternalLink className="ml-2 h-4 w-4 shrink-0 text-slate-400 transition-colors group-hover:text-blue-600 dark:group-hover:text-blue-400" />
                    </a>
                  </div>
                </div>
              )}

              {/* TAB 2: GOOGLE CLOUD & API SETUP */}
              {activeTab === "api_setup" && (
                <div className="space-y-6">
                  {/* Critical Requirement Header */}
                  <div className="space-y-2 rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 dark:border-blue-900/60 dark:from-blue-950/50 dark:to-indigo-950/50">
                    <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-blue-900 uppercase dark:text-blue-300">
                      <Key className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      <span>Required Google Cloud API</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                      ScribeNode uses Google's{" "}
                      <strong className="text-slate-900 dark:text-white">
                        Generative Language API
                      </strong>{" "}
                      (
                      <code className="rounded border border-blue-200 bg-white/80 px-1.5 py-0.5 font-mono text-[10px] text-blue-800 dark:border-blue-800 dark:bg-slate-900 dark:text-blue-300">
                        generativelanguage.googleapis.com
                      </code>
                      ) to transcribe audio tracks and generate structured podcast insights.
                    </p>
                  </div>

                  {/* Setup Pathways */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-bold tracking-wider text-slate-900 uppercase dark:text-slate-100">
                      How to Set Up Your API Key
                    </h4>

                    {/* Option A: Google AI Studio */}
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                            1
                          </span>
                          Option A: Google AI Studio (Recommended / Fastest)
                        </span>
                        <span className="rounded border border-emerald-200 bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800 uppercase dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          Auto-Enables API
                        </span>
                      </div>

                      <ol className="list-inside list-decimal space-y-1.5 pl-1 text-[11px] text-slate-600 dark:text-slate-400">
                        <li>
                          Open{" "}
                          <a
                            href="https://aistudio.google.com/app/apikey"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline dark:text-blue-400"
                          >
                            Google AI Studio API Keys <ExternalLink className="h-3 w-3" />
                          </a>
                        </li>
                        <li>
                          Sign in with your Google Account and click{" "}
                          <strong className="text-slate-800 dark:text-slate-200">
                            "Create API key"
                          </strong>
                          .
                        </li>
                        <li>
                          Select your Google Cloud project or allow AI Studio to provision a new
                          project.
                        </li>
                        <li>
                          <strong className="text-slate-800 dark:text-slate-200">Done!</strong> Keys
                          created via AI Studio automatically have the{" "}
                          <em className="font-semibold text-blue-700 not-italic dark:text-blue-300">
                            Generative Language API
                          </em>{" "}
                          enabled.
                        </li>
                      </ol>

                      <a
                        href="https://aistudio.google.com/app/apikey"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-blue-700"
                      >
                        <span>Open Google AI Studio Keys</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>

                    {/* Option B: Google Cloud Console */}
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-800 text-[10px] font-bold text-white dark:bg-slate-700">
                            2
                          </span>
                          Option B: Google Cloud Console (Custom GCP Projects)
                        </span>
                      </div>

                      <ol className="list-inside list-decimal space-y-1.5 pl-1 text-[11px] text-slate-600 dark:text-slate-400">
                        <li>
                          Go to{" "}
                          <a
                            href="https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline dark:text-blue-400"
                          >
                            Generative Language API in Google Cloud{" "}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                          .
                        </li>
                        <li>Select your target GCP project from the top dropdown.</li>
                        <li>
                          Click the blue{" "}
                          <strong className="text-slate-800 dark:text-slate-200">"ENABLE"</strong>{" "}
                          button.
                        </li>
                        <li>
                          Navigate to{" "}
                          <strong className="text-slate-800 dark:text-slate-200">
                            APIs & Services &gt; Credentials
                          </strong>{" "}
                          &rarr;{" "}
                          <strong className="text-slate-800 dark:text-slate-200">
                            Create Credentials &gt; API Key
                          </strong>
                          .
                        </li>
                        <li>
                          <em className="text-slate-500">Optional security:</em> Under API
                          restrictions, restrict the key to only the{" "}
                          <strong>Generative Language API</strong>.
                        </li>
                      </ol>

                      <a
                        href="https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600"
                      >
                        <span>Enable API in Cloud Console</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>

                  {/* Environment Variable Setup Block */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold tracking-wider text-slate-900 uppercase dark:text-slate-100">
                      Configuring ScribeNode (.env / Docker)
                    </h4>
                    <div className="relative rounded-xl border border-slate-800 bg-slate-900 p-3 font-mono text-[11px] text-slate-200 dark:bg-slate-950">
                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard('GEMINI_API_KEY="your-api-key-here"', "env-key")
                        }
                        className="absolute top-2.5 right-2.5 flex cursor-pointer items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[10px] text-slate-300 transition-colors hover:bg-slate-700"
                      >
                        {copiedSnippet === "env-key" ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedSnippet === "env-key" ? "Copied" : "Copy"}</span>
                      </button>
                      <div className="text-slate-500 select-none"># .env or docker-compose.yml</div>
                      <div className="text-emerald-400">
                        GEMINI_API_KEY<span className="text-white">=</span>
                        <span className="text-amber-300">"AIzaSy..."</span>
                      </div>
                    </div>
                  </div>

                  {/* Troubleshooting Common Errors */}
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold tracking-wider text-slate-900 uppercase dark:text-slate-100">
                      Common API Troubleshooting
                    </h4>
                    <div className="space-y-2">
                      <div className="rounded-lg border border-red-200/80 bg-red-50/70 p-3 text-[11px] dark:border-red-900/60 dark:bg-red-950/30">
                        <div className="mb-0.5 font-bold text-red-900 dark:text-red-300">
                          Error: "Generative Language API has not been used in project..."
                          (PERMISSION_DENIED / 403)
                        </div>
                        <p className="text-slate-600 dark:text-slate-400">
                          Your API key is valid, but the API is not enabled on that project. Click
                          the{" "}
                          <strong className="text-slate-800 dark:text-slate-200">
                            "Enable API in Cloud Console"
                          </strong>{" "}
                          button above to activate it.
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] dark:border-slate-700 dark:bg-slate-800/40">
                        <div className="mb-0.5 font-bold text-slate-900 dark:text-slate-200">
                          Error: "API_KEY_INVALID" (400)
                        </div>
                        <p className="text-slate-600 dark:text-slate-400">
                          Check for accidental spaces or quotes around the key in your{" "}
                          <code className="py-0.2 rounded bg-slate-200 px-1 font-mono text-[10px] dark:bg-slate-700">
                            .env
                          </code>{" "}
                          file, and restart the container.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: RELEASE NOTES */}
              {activeTab === "release_notes" && (
                <div className="space-y-6">
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-900 uppercase dark:text-slate-100">
                        <Zap className="h-4 w-4 text-amber-500" />
                        What's New in v{latestRelease?.version || "1.7.0"}
                      </h3>
                      {latestRelease?.date && (
                        <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
                          {latestRelease.date}
                        </span>
                      )}
                    </div>
                    <ul className="space-y-3 border-l-2 border-blue-200 pl-3.5 dark:border-blue-800">
                      {(latestRelease?.sections || []).flatMap((section) =>
                        section.items.map((item, itemIdx) => (
                          <li key={`${section.heading}-${itemIdx}`} className="relative">
                            {item.lead ? (
                              <>
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {item.lead}:
                                </span>
                                {item.detail && (
                                  <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                                    {item.detail}
                                  </p>
                                )}
                              </>
                            ) : (
                              <p className="text-slate-600 dark:text-slate-400">{item.detail}</p>
                            )}
                          </li>
                        ))
                      )}
                    </ul>
                  </div>

                  <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h4 className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                        <History className="h-3.5 w-3.5" />
                        Previous Milestones
                      </h4>
                      <a
                        href="https://github.com/WillPresley/scribenode-podcast-transcription/blob/main/CHANGELOG.md"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                      >
                        <span>CHANGELOG.md</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>
                    <div className="space-y-2">
                      {(showFullChangelog
                        ? [...recentReleases, ...olderReleases]
                        : recentReleases
                      ).map((rel) => (
                        <div
                          key={rel.version}
                          className="space-y-1.5 rounded-lg border border-slate-200/60 bg-slate-50 p-3 text-[11px] text-slate-600 dark:border-slate-700/60 dark:bg-slate-800/50 dark:text-slate-400"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-bold text-slate-800 dark:text-slate-200">
                              v{rel.version}
                              {rel.title ? ` — ${rel.title}` : ""}
                            </div>
                            {rel.date && (
                              <span className="shrink-0 font-mono text-[9px] text-slate-400 dark:text-slate-500">
                                {rel.date}
                              </span>
                            )}
                          </div>
                          <ul className="space-y-1 text-[10px] text-slate-500 dark:text-slate-400">
                            {rel.sections.flatMap((section) =>
                              section.items.map((item, idx) => (
                                <li
                                  key={`${rel.version}-${section.heading}-${idx}`}
                                  className="leading-snug"
                                >
                                  {item.lead ? (
                                    <>
                                      <strong className="font-semibold text-slate-700 dark:text-slate-300">
                                        {item.lead}:
                                      </strong>{" "}
                                      {item.detail}
                                    </>
                                  ) : (
                                    item.detail
                                  )}
                                </li>
                              ))
                            )}
                          </ul>
                        </div>
                      ))}
                    </div>

                    {olderReleases.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowFullChangelog((prev) => !prev)}
                        className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {showFullChangelog ? (
                          <>
                            <ChevronUp className="h-3.5 w-3.5" />
                            <span>Hide Older Versions</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-3.5 w-3.5" />
                            <span>
                              View Full Changelog ({olderReleases.length} earlier{" "}
                              {olderReleases.length === 1 ? "release" : "releases"} back to v
                              {releases[releases.length - 1]?.version || "1.0.0"})
                            </span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Open Source Repository */}
                  <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
                    <a
                      href="https://github.com/WillPresley/scribenode-podcast-transcription"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center justify-between rounded-xl border border-slate-200/90 bg-slate-50 p-3.5 text-slate-800 transition-all hover:border-blue-300 hover:bg-blue-50/70 dark:border-slate-700/80 dark:bg-slate-800/40 dark:text-slate-200 dark:hover:border-blue-700 dark:hover:bg-slate-800/80"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white shadow-2xs transition-colors group-hover:bg-blue-600 dark:bg-slate-800">
                          <GitBranch className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-slate-900 group-hover:text-blue-700 dark:text-white dark:group-hover:text-blue-400">
                              WillPresley/scribenode-podcast-transcription
                            </span>
                            <span className="py-0.2 rounded bg-slate-200 px-1.5 font-mono text-[9px] font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                              GitHub
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            Explore source code, self-hosted Docker instructions, and CI/CD
                            pipelines
                          </p>
                        </div>
                      </div>
                      <ExternalLink className="ml-2 h-4 w-4 shrink-0 text-slate-400 transition-colors group-hover:text-blue-600 dark:group-hover:text-blue-400" />
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex shrink-0 items-center justify-between border-t border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/80">
              <a
                href="https://github.com/WillPresley/scribenode-podcast-transcription"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 transition-colors hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
              >
                <GitBranch className="h-3.5 w-3.5" />
                <span>View on GitHub</span>
                <ExternalLink className="h-3 w-3 text-slate-400" />
              </a>
              <div className="flex items-center gap-2">
                {activeTab !== "api_setup" && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("api_setup")}
                    className="flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-slate-800"
                  >
                    <Key className="h-3 w-3" />
                    API Setup Guide
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="cursor-pointer rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700"
                >
                  Close
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
