import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  FileAudio,
  UploadCloud,
  Upload,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Search,
  Copy,
  Download,
  Sparkles,
  Clock,
  User,
  FileText,
  RotateCcw,
  BookOpen,
  Share2,
  ListRestart,
  Mic,
  ArrowRight,
  Menu,
  ChevronRight,
  Filter,
  Plus,
  Trash2,
  Archive,
  Layers,
  ChevronUp,
  ChevronDown,
  X,
  Cpu,
  ShieldCheck,
  Zap,
  Info,
  ExternalLink,
  GitBranch,
  Headphones,
  Radio,
  Play,
  Volume2,
  Key,
  Check,
  Globe,
  Edit3,
  Users,
} from "lucide-react";
import {
  JobStatus,
  PromptStyle,
  AnalysisMode,
  TranscribeJob,
  AnalysisResults,
  ModelStatusInfo,
  RssEpisode,
} from "./types";
import {
  inferPodcastTitle,
  inferSpeakers,
  stripExistingHeader,
  cleanMarkdownHeaders,
  stripMarkdown,
  boldSpeakerNamesInMarkdown,
  formatExportContent,
  getPreviewLines,
  convertTranscriptToVtt,
  convertTranscriptToSrt,
  formatModelDisplayName,
  parseTranscriptSegments,
  findActiveSegmentIndex,
  parseTimestampSeconds,
  TranscriptSegment,
  EXCLUDED_SPEAKER_KEYWORDS,
} from "./utils/transcript";
import { formatDuration } from "./utils/audio";
import { AudioPlayer } from "./components/AudioPlayer";
import { RssFeedPicker } from "./components/RssFeedPicker";
import { GlossaryInput } from "./components/GlossaryInput";
import {
  AutoAssetsSelector,
  ALL_AUTO_ASSET_MODES,
  DEFAULT_AUTO_ASSET_MODES,
  STANDARD_AUTO_ASSET_MODES,
} from "./components/AutoAssetsSelector";
import { SpeakerRenameModal } from "./components/SpeakerRenameModal";
import { TranscriptEditor } from "./components/TranscriptEditor";
import { usePwa } from "./utils/usePwa";
import { PwaBanner } from "./components/PwaBanner";
import { BackupRestoreModal } from "./components/BackupRestoreModal";
import { AboutReleaseNotesModal, AboutModalTab } from "./components/AboutReleaseNotesModal";
import { ThemeToggle } from "./components/ThemeToggle";
import { type ThemeMode } from "./types";
import { getStoredTheme, setStoredTheme, applyTheme, watchSystemTheme } from "./utils/theme";
import {
  DEDICATED_ASR_THEME_TOKENS,
  FRONTIER_THEME_TOKENS,
  HEADER_CONTROL_TOKENS,
  MODEL_ACCENT_THEMES,
  NEON_THEME_TOKENS,
  resolveModelAccent,
} from "./utils/uiTokens";

const ScribeNodeLogo = ({
  className = "w-9 h-9",
  innerPadding = "p-1.5",
  rounded = "rounded-xl",
}: {
  className?: string;
  innerPadding?: string;
  rounded?: string;
}) => (
  <div
    className={`flex items-center justify-center ${rounded} shrink-0 bg-blue-600 shadow-xs ${innerPadding} ${className}`}
  >
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-full w-full overflow-visible"
    >
      <path
        d="M2.5 10.5V13.5M7.25 5.5V18.5M12 1.75V22.25M16.75 4.5V19.5M21.5 9.5V14.5"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="12" cy="1.75" r="1.8" fill="white" />
      <circle cx="16.75" cy="19.5" r="1.8" fill="white" />
    </svg>
  </div>
);

const DEFAULT_FLAGSHIP_MODELS: string[] = [
  "gemini-helium",
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-flash-latest",
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
  "gemini-3.7-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
];

const FRONTIER_MODELS: string[] = ["gemini-4-carbon", "gemini-4-neon"];

const DEDICATED_SPEECH_MODELS: string[] = ["gemini-transcribe-1"];

const ALL_TRANSCRIPTION_MODELS: string[] = [
  ...DEFAULT_FLAGSHIP_MODELS,
  ...FRONTIER_MODELS,
  ...DEDICATED_SPEECH_MODELS,
];

const SAMPLE_JOBS: Record<string, TranscribeJob> = {
  "sample-sarah": {
    id: "sample-sarah",
    filename: "Interview_Sarah_Drabner_Final.mp3",
    fileSize: 43200000,
    status: "completed",
    progress: 100,
    createdAt: Date.now() - 7200000,
    modelUsed: "gemini-3.7-flash",
    transcript: `[00:12] SPEAKER A: Welcome to the Product Mindset podcast. Today we're diving deep into the architecture of modern SaaS applications and how engineering teams can leverage AI models to automate workflows. I'm joined today by Sarah Drabner, VP of Product Engineering. Welcome, Sarah.

[00:34] SPEAKER B: Thanks for having me! It's fascinating because the barrier to entry has never been lower, but the barrier to excellence has never been higher. When we talk about building with APIs, specifically Gemini 3.7 Flash, it completely changes how we approach multimodal processing of large audio, video, and text streams.

[01:15] SPEAKER A: Absolutely. We've seen teams struggle with latency and cost. How do you balance transcription quality with rapid content generation?

[01:45] SPEAKER B: The key is multi-stage workflows. First, use a highly capable reasoning model like Gemini 3.7 Flash for direct audio-to-text alignment, which maintains speaker identity and captures verbal nuances. Once you have that high-fidelity transcript, you feed it into downstream summarization and chaptering pipelines. That keeps things highly cost-efficient and incredibly fast.`,
  },
  "sample-brief": {
    id: "sample-brief",
    filename: "Marketing_Brief_Sync.mp3",
    fileSize: 12687770,
    status: "archived",
    progress: 100,
    createdAt: Date.now() - 86400000,
    modelUsed: "gemini-3.7-flash",
    transcript: `[00:01] SPEAKER A: Let's quickly sync on the Q3 marketing campaigns. The podcast adoption rates are looking fantastic. Our automated workflow has processed over one thousand hours.

[00:45] SPEAKER B: Yes, we need to focus on streamlining social asset creation. Creating snippets for LinkedIn and Twitter makes a huge difference in driving engagement back to the core episodes.`,
  },
};

async function getAudioDuration(file: File): Promise<number> {
  // Fast track: try using lightweight HTML5 Audio metadata extraction
  try {
    const dur = await new Promise<number>((resolve) => {
      const url = URL.createObjectURL(file);
      const audio = new Audio(url);

      const cleanUp = () => {
        try {
          audio.pause();
          URL.revokeObjectURL(url);
        } catch (e) {}
      };

      audio.addEventListener("loadedmetadata", () => {
        const d = audio.duration;
        cleanUp();
        if (d && !isNaN(d) && d > 0) {
          resolve(d);
        } else {
          resolve(0);
        }
      });

      audio.addEventListener("error", () => {
        cleanUp();
        resolve(0);
      });

      // Timeout safety: 3 seconds max for loading metadata
      setTimeout(() => {
        cleanUp();
        resolve(0);
      }, 3000);
    });
    if (dur > 0) return dur;
  } catch (err) {
    console.warn("Fast audio duration check failed:", err);
  }

  // Fallback: try decoding with Web Audio API (more heavy, but fully reliable in all browsers)
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      const audioCtx = new AudioContextClass();
      const arrayBuffer = await file.arrayBuffer();
      const buffer = await audioCtx.decodeAudioData(arrayBuffer);
      const dur = buffer.duration;
      audioCtx.close();
      return dur;
    }
  } catch (err) {
    console.warn("Fallback Web Audio API duration check failed:", err);
  }

  return 0;
}

async function transcodeAudioToWav(
  file: File,
  profile: "high" | "standard" | "compact" | "auto" = "auto",
  onProgress?: (msg: string) => void
): Promise<File> {
  if (onProgress) onProgress("Reading original file...");
  const arrayBuffer = await file.arrayBuffer();

  if (onProgress) onProgress("Decoding audio frames...");
  const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioContextClass) {
    throw new Error("Web Audio API is not supported in this browser.");
  }
  const audioCtx = new AudioContextClass();

  let originalBuffer: AudioBuffer;
  try {
    originalBuffer = await audioCtx.decodeAudioData(arrayBuffer);
  } catch (err) {
    console.error("Audio decoding failed:", err);
    throw new Error("Failed to decode audio. Format might not be supported client-side.");
  } finally {
    audioCtx.close();
  }

  // Determine target sample rate and bit depth based on profile
  let targetSampleRate = 16000;
  let targetBitDepth: 8 | 16 = 16;
  const duration = originalBuffer.duration;

  if (profile === "high") {
    targetSampleRate = 16000;
    targetBitDepth = 16;
  } else if (profile === "standard") {
    targetSampleRate = 12000;
    targetBitDepth = 16;
  } else if (profile === "compact") {
    targetSampleRate = 8000;
    targetBitDepth = 8;
  } else {
    // 'auto' mode: calculate duration and keep file size under 25MB
    const targetMaxSizeBytes = 25 * 1024 * 1024; // 25MB safe limit
    if (duration * 16000 * 2 <= targetMaxSizeBytes) {
      targetSampleRate = 16000;
      targetBitDepth = 16;
    } else if (duration * 16000 * 1 <= targetMaxSizeBytes) {
      targetSampleRate = 16000;
      targetBitDepth = 8;
    } else if (duration * 12000 * 1 <= targetMaxSizeBytes) {
      targetSampleRate = 12000;
      targetBitDepth = 8;
    } else {
      targetSampleRate = 8000;
      targetBitDepth = 8;
    }
  }

  const depthStr = `${targetBitDepth}-bit`;
  const rateStr = `${(targetSampleRate / 1000).toFixed(1)}kHz`;
  if (onProgress) onProgress(`Resampling to ${rateStr} Mono...`);

  const OfflineContextClass =
    window.OfflineAudioContext || (window as any).webkitOfflineAudioContext;
  if (!OfflineContextClass) {
    throw new Error("Offline Audio Context is not supported in this browser.");
  }

  const offlineCtx = new OfflineContextClass(
    1,
    Math.ceil(targetSampleRate * duration),
    targetSampleRate
  );

  const sourceNode = offlineCtx.createBufferSource();
  sourceNode.buffer = originalBuffer;
  sourceNode.connect(offlineCtx.destination);
  sourceNode.start(0);

  const renderedBuffer = await offlineCtx.startRendering();

  if (onProgress) onProgress(`Encoding to voice-optimized ${depthStr} WAV...`);
  const wavBlob = bufferToWav(renderedBuffer, targetBitDepth);

  const originalBaseName = file.name.substring(0, file.name.lastIndexOf(".")) || file.name;
  return new File([wavBlob], `${originalBaseName}_optimized.wav`, {
    type: "audio/wav",
  });
}

function bufferToWav(buffer: AudioBuffer, bitDepth: 8 | 16 = 16): Blob {
  const sampleRate = buffer.sampleRate;
  const samples = buffer.getChannelData(0);
  const bytesPerSample = bitDepth / 8;
  const dataSize = samples.length * bytesPerSample;
  const resultBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(resultBuffer);

  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM = 1
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, bitDepth, true);
  writeString(view, 36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  if (bitDepth === 16) {
    for (let i = 0; i < samples.length; i++, offset += 2) {
      let s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
  } else {
    // 8-bit PCM is unsigned: values are 0-255 with 128 as silence/midpoint
    for (let i = 0; i < samples.length; i++, offset++) {
      let s = Math.max(-1, Math.min(1, samples[i]));
      let val = Math.floor((s + 1.0) * 127.5);
      view.setUint8(offset, Math.max(0, Math.min(255, val)));
    }
  }

  return new Blob([view], { type: "audio/wav" });
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

export default function App() {
  const { isInstallable, isOffline, promptInstall } = usePwa();
  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [promptStyle, setPromptStyle] = useState<PromptStyle>("clean");
  const [customPrompt, setCustomPrompt] = useState<string>("");
  const [isPending, setIsPending] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");

  // Audio Ingestion Source, Domain Vocabulary & Auto-Generated Analysis Assets
  const [inputSource, setInputSource] = useState<"upload" | "rss" | "url">("upload");
  const [glossary, setGlossary] = useState<string>("");
  const [directAudioUrl, setDirectAudioUrl] = useState<string>("");
  const [directEpisodeTitle, setDirectEpisodeTitle] = useState<string>("");

  const AUTO_ASSETS_STORAGE_KEY = "scribenode_auto_generate_assets";
  const [serverDefaultAutoAssets, setServerDefaultAutoAssets] =
    useState<AnalysisMode[]>(DEFAULT_AUTO_ASSET_MODES);
  const [hasCustomAutoAssetsOverride, setHasCustomAutoAssetsOverride] = useState<boolean>(() => {
    try {
      return (
        typeof window !== "undefined" && localStorage.getItem(AUTO_ASSETS_STORAGE_KEY) !== null
      );
    } catch {
      return false;
    }
  });
  const [autoGenerateAssets, setAutoGenerateAssets] = useState<AnalysisMode[]>(() => {
    try {
      if (typeof window !== "undefined") {
        const stored = localStorage.getItem(AUTO_ASSETS_STORAGE_KEY);
        if (stored !== null) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            // Keep paid Frontier (deep_synthesis) explicit per-session opt-in rather than sticky across reloads
            return STANDARD_AUTO_ASSET_MODES.filter((m) => parsed.includes(m));
          }
        }
      }
    } catch {}
    return DEFAULT_AUTO_ASSET_MODES;
  });

  const handleAutoGenerateAssetsChange = (next: AnalysisMode[]) => {
    const ordered = ALL_AUTO_ASSET_MODES.filter((m) => next.includes(m));
    setAutoGenerateAssets(ordered);
    setHasCustomAutoAssetsOverride(true);
    try {
      // Only persist standard Hydrogen tabs; Frontier remains an explicit per-session opt-in unless set in .env
      const persistedStandard = ordered.filter((m) => m !== "deep_synthesis");
      localStorage.setItem(AUTO_ASSETS_STORAGE_KEY, JSON.stringify(persistedStandard));
    } catch {}
  };

  const handleResetAutoGenerateAssets = () => {
    setAutoGenerateAssets([...serverDefaultAutoAssets]);
    setHasCustomAutoAssetsOverride(false);
    try {
      localStorage.removeItem(AUTO_ASSETS_STORAGE_KEY);
    } catch {}
  };

  // Inline Quick Edit & Speaker Renaming states
  const [isEditingTranscript, setIsEditingTranscript] = useState<boolean>(false);
  const [showRenameModal, setShowRenameModal] = useState<boolean>(false);

  // Job and polling states
  const [job, setJob] = useState<TranscribeJob | null>(null);
  const [jobsList, setJobsList] = useState<TranscribeJob[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeMatchIndex, setActiveMatchIndex] = useState<number>(0);
  const [optimizeAudio, setOptimizeAudio] = useState<boolean>(true);
  const [audioOptimizationProfile, setAudioOptimizationProfile] = useState<
    "high" | "standard" | "compact" | "auto"
  >("auto");
  const [optimizationStatus, setOptimizationStatus] = useState<string>("");

  // Mobile responsive views & drawer states
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [mobileWorkspaceTab, setMobileWorkspaceTab] = useState<"transcript" | "insights">(
    "transcript"
  );
  const [mobileDashboardTab, setMobileDashboardTab] = useState<"queue" | "preview">("queue");

  const [showAboutModal, setShowAboutModal] = useState<boolean>(false);
  const [aboutModalTab, setAboutModalTab] = useState<"overview" | "api_setup" | "release_notes">(
    "overview"
  );
  const [showBackupModal, setShowBackupModal] = useState<boolean>(false);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);

  // Theme Management (Light, Dark, and System Sync)
  const [themeMode, setThemeMode] = useState<ThemeMode>(getStoredTheme);

  useEffect(() => {
    applyTheme(themeMode);
    if (themeMode === "system") {
      const unwatch = watchSystemTheme(() => {
        applyTheme("system");
      });
      return unwatch;
    }
  }, [themeMode]);

  const handleThemeChange = (mode: ThemeMode) => {
    setThemeMode(mode);
    setStoredTheme(mode);
    applyTheme(mode);
  };

  const openBackupRestoreModal = () => {
    setShowBackupModal(true);
  };

  const openApiSetupGuide = () => {
    setAboutModalTab("api_setup");
    setShowAboutModal(true);
  };

  const openReleaseNotes = () => {
    setAboutModalTab("release_notes");
    setShowAboutModal(true);
  };

  const openOverview = () => {
    setAboutModalTab("overview");
    setShowAboutModal(true);
  };

  const copyToClipboardWithFeedback = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippet(id);
    setTimeout(() => setCopiedSnippet(null), 2000);
  };
  const [selectedPreviewId, setSelectedPreviewId] = useState<string | null>(null);

  const latestCompletedJob = jobsList.find(
    (j) =>
      (j.status === "completed" || j.status === "archived" || j.status === "generating_assets") &&
      j.transcript
  );
  const activeCount = jobsList.filter(
    (j) =>
      j.status === "uploading" ||
      j.status === "processing_audio" ||
      j.status === "transcribing" ||
      j.status === "generating_assets"
  ).length;
  const completedCount = jobsList.filter(
    (j) => j.status === "completed" || j.status === "archived"
  ).length;
  const previewJob =
    (selectedPreviewId ? jobsList.find((j) => j.id === selectedPreviewId) : null) ||
    latestCompletedJob;
  const parsedLines = previewJob ? getPreviewLines(previewJob.transcript || "") : [];
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);
  const [maxUploadSizeMB, setMaxUploadSizeMB] = useState<number>(100);

  // Audio Playback & Transcript Sync States
  const [showAudioPlayer, setShowAudioPlayer] = useState<boolean>(false);
  const [playbackCurrentTime, setPlaybackCurrentTime] = useState<number>(0);
  const [playbackDuration, setPlaybackDuration] = useState<number>(0);
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);
  const [followTranscript, setFollowTranscript] = useState<boolean>(true);
  const [seekTargetTime, setSeekTargetTime] = useState<number | null>(null);

  // Model Orchestration & Failover status
  const [modelStatus, setModelStatus] = useState<ModelStatusInfo>({
    primaryModel: "gemini-helium",
    activeModel: "gemini-helium",
    fallbackModels: [
      "gemini-helium",
      "gemini-4-hydrogen",
      "gemini-3.8-flash",
      "gemini-3.6-flash",
      "gemini-flash-latest",
      "gemini-flash-lite-latest",
      "gemini-3.1-flash-lite",
      "gemini-3.7-flash",
      "gemini-3.5-flash",
      "gemini-3.5-flash-lite",
    ],
    status: "optimal",
  });
  const [showModelPopover, setShowModelPopover] = useState<boolean>(false);
  const modelPopoverRef = useRef<HTMLDivElement>(null);

  // Marketing / Analysis states
  const [analysisResults, setAnalysisResults] = useState<AnalysisResults>({});
  const [loadingAnalysis, setLoadingAnalysis] = useState<Record<AnalysisMode, boolean>>({
    summary: false,
    key_takeaways: false,
    chapters: false,
    social_media: false,
    deep_synthesis: false,
  });
  const [analysisErrors, setAnalysisErrors] = useState<Record<AnalysisMode, string | null>>({
    summary: null,
    key_takeaways: null,
    chapters: null,
    social_media: null,
    deep_synthesis: null,
  });
  const [activeAnalysisTab, setActiveAnalysisTab] = useState<AnalysisMode>("summary");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollTimerRef = useRef<NodeJS.Timeout | null>(null);

  const fetchJobsList = async () => {
    try {
      const res = await fetch("/api/jobs");
      if (res.ok) {
        const data = await res.json();
        setJobsList(data);
      }
    } catch (err) {
      console.error("Failed to fetch jobs list:", err);
    }
  };

  const fetchModelStatus = async (options?: { refresh?: boolean }) => {
    try {
      const url = options?.refresh ? "/api/model-status?refresh=true" : "/api/model-status";
      const res = await fetch(url);
      if (res.ok) {
        const data: ModelStatusInfo = await res.json();
        setModelStatus(data);
      }
    } catch (err) {
      console.error("Failed to fetch model status:", err);
    }
  };

  const handleSelectModel = async (modelId: string) => {
    const isFrontier = FRONTIER_MODELS.includes(modelId);
    const isDedicatedSpeech = DEDICATED_SPEECH_MODELS.includes(modelId);
    const isCustom = modelId !== modelStatus.primaryModel;
    const reordered = [modelId, ...DEFAULT_FLAGSHIP_MODELS.filter((m) => m !== modelId)];

    setModelStatus((prev) => ({
      ...prev,
      activeModel: modelId,
      fallbackModels: reordered,
      isCustomSelection: isCustom,
      isFrontierSelection: isFrontier,
      isDedicatedSpeechSelection: isDedicatedSpeech,
      status: "optimal",
      lastFallbackReason: isCustom
        ? isDedicatedSpeech
          ? `Dedicated ASR active (${formatModelDisplayName(modelId)}): up to 8h audio, word timestamps, noisy/accented speech & 1,000-term glossary biasing. Trade-offs: native speaker diarization is capped at <15 min clips, SMART mode cannot combine with timestamps/diarization, and ScribeNode runs a 2nd LLM pass for Markdown/host formatting (added latency & output tokens).`
          : isFrontier
            ? `Frontier model prioritized (${formatModelDisplayName(modelId)}). High-reasoning deep analysis enabled; automatic fallback to Gemini Helium cascade if unavailable.`
            : `Custom selection: ${formatModelDisplayName(modelId)} prioritized first with automatic fallback cascade.`
        : undefined,
    }));

    try {
      const res = await fetch("/api/model-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: modelId }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.modelStatus) {
          setModelStatus(data.modelStatus);
        }
      }
    } catch (err) {
      console.error("Failed to update active model:", err);
    }
  };

  const handleResetModelCascade = async () => {
    setModelStatus((prev) => ({
      ...prev,
      activeModel: prev.primaryModel,
      fallbackModels: [...DEFAULT_FLAGSHIP_MODELS],
      isCustomSelection: false,
      isFrontierSelection: false,
      isDedicatedSpeechSelection: false,
      status: "optimal",
      lastFallbackReason: undefined,
    }));

    try {
      const res = await fetch("/api/model-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reset: true }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.modelStatus) {
          setModelStatus(data.modelStatus);
        }
      }
    } catch (err) {
      console.error("Failed to reset model status:", err);
    }
  };

  const fetchConfig = async () => {
    try {
      const res = await fetch("/api/config");
      if (res.ok) {
        const data = await res.json();
        if (data && data.appTitle) {
          document.title = data.appTitle;
        }
        if (data && data.modelStatus) {
          setModelStatus(data.modelStatus);
        }
        if (data && typeof data.maxUploadSizeMB === "number" && data.maxUploadSizeMB > 0) {
          setMaxUploadSizeMB(data.maxUploadSizeMB);
        }
        if (data && Array.isArray(data.defaultAutoGenerateAssets)) {
          const validDefaults = ALL_AUTO_ASSET_MODES.filter((m) =>
            data.defaultAutoGenerateAssets.includes(m)
          );
          setServerDefaultAutoAssets(validDefaults);
          let hasLocalOverride = false;
          try {
            hasLocalOverride = localStorage.getItem(AUTO_ASSETS_STORAGE_KEY) !== null;
          } catch {}
          if (!hasLocalOverride) {
            setAutoGenerateAssets(validDefaults);
          }
        }
      }
    } catch (err) {
      document.title = "ScribeNode – Transcription Engine";
    }
  };

  // Close model popover on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (modelPopoverRef.current && !modelPopoverRef.current.contains(e.target as Node)) {
        setShowModelPopover(false);
      }
    };
    if (showModelPopover) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showModelPopover]);

  // Clear polling and fetch jobs/config on mount with periodic model-status refresh
  useEffect(() => {
    fetchJobsList();
    fetchConfig();
    fetchModelStatus();

    // Periodically sync model status to detect dynamic failover changes (e.g. rate limits/service transitions)
    const modelStatusInterval = setInterval(() => {
      fetchModelStatus();
    }, 10000);

    return () => {
      clearInterval(modelStatusInterval);
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  // Poll job status
  const startPolling = (jobId: string) => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);

    pollTimerRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/jobs/${jobId}`);
        if (!res.ok) throw new Error("Failed to fetch job status");

        const data: TranscribeJob = await res.json();
        setJob(data);

        // Sync completed assets & any non-fatal auto-asset warnings as they arrive live
        setAnalysisResults((prev) => ({
          ...prev,
          ...(data.summary ? { summary: data.summary } : {}),
          ...(data.key_takeaways ? { key_takeaways: data.key_takeaways } : {}),
          ...(data.chapters ? { chapters: data.chapters } : {}),
          ...(data.social_media ? { social_media: data.social_media } : {}),
          ...(data.deep_synthesis ? { deep_synthesis: data.deep_synthesis } : {}),
        }));
        if (data.autoAssetsProgress?.failed) {
          setAnalysisErrors((prev) => ({
            ...prev,
            ...(data.autoAssetsProgress?.failed || {}),
          }));
        }

        // Refresh the jobs list and model status to reflect the current job status and active model
        fetchJobsList();
        fetchModelStatus();

        if (data.status === "completed" || data.status === "failed") {
          if (pollTimerRef.current) {
            clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
          }
          setIsPending(false);
          if (data.status === "failed") {
            setErrorMessage(data.error || "Transcription job failed.");
          }
        }
      } catch (err: any) {
        console.error("Polling error:", err);
        setErrorMessage("Network error while polling job status.");
        if (pollTimerRef.current) {
          clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
        }
        setIsPending(false);
      }
    }, 2500);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      const validExtensions = [".mp3", ".wav", ".m4a", ".ogg", ".aac", ".flac", ".opus", ".webm"];
      const hasValidExt = validExtensions.some((ext) =>
        droppedFile.name.toLowerCase().endsWith(ext)
      );
      if (droppedFile.type.startsWith("audio/") || hasValidExt) {
        if (droppedFile.size > maxUploadSizeMB * 1024 * 1024) {
          setErrorMessage(
            `Selected file (${(droppedFile.size / (1024 * 1024)).toFixed(1)}MB) exceeds the maximum allowed upload size of ${maxUploadSizeMB}MB.`
          );
          return;
        }
        setFile(droppedFile);
        setErrorMessage("");
      } else {
        setErrorMessage("Please drop a valid audio file (e.g. MP3, WAV, M4A, OGG, FLAC).");
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (selectedFile.size > maxUploadSizeMB * 1024 * 1024) {
        setErrorMessage(
          `Selected file (${(selectedFile.size / (1024 * 1024)).toFixed(1)}MB) exceeds the maximum allowed upload size of ${maxUploadSizeMB}MB.`
        );
        return;
      }
      setFile(selectedFile);
      setErrorMessage("");
    }
  };

  const handleStartTranscription = async () => {
    if (!file) {
      setErrorMessage("Please select or drop an audio file first.");
      return;
    }

    setIsPending(true);
    setErrorMessage("");
    setJob(null);
    setAnalysisResults({});
    setOptimizationStatus("Initializing audio capture...");

    try {
      let fileToSend = file;

      // Determine audio duration
      let durationStr = "--:--";
      try {
        const durationSec = await getAudioDuration(file);
        if (durationSec > 0) {
          durationStr = formatDuration(durationSec);
        }
      } catch (durErr) {
        console.warn("Could not determine audio duration:", durErr);
      }

      if (optimizeAudio) {
        try {
          fileToSend = await transcodeAudioToWav(file, audioOptimizationProfile, (status) => {
            setOptimizationStatus(status);
          });
        } catch (transcodeErr: any) {
          console.warn(
            "Client-side audio optimization failed, falling back to original upload:",
            transcodeErr
          );
          // If transcode fails (e.g. Safari block or memory), gracefully fall back to original file upload
        }
      }
      setOptimizationStatus("");

      const formData = new FormData();
      formData.append("file", fileToSend);
      formData.append("promptStyle", promptStyle);
      formData.append("duration", durationStr);
      if (promptStyle === "custom") {
        formData.append("customPrompt", customPrompt);
      }
      if (glossary.trim()) {
        formData.append("glossary", glossary.trim());
      }
      formData.append("autoGenerateAssets", JSON.stringify(autoGenerateAssets));

      const response = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        let errMsg = "Failed to start transcription.";
        try {
          const contentType = response.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            const errorData = await response.json();
            errMsg = errorData.error || errMsg;
          } else {
            const textMsg = await response.text();
            const titleMatch = textMsg.match(/<title>(.*?)<\/title>/i);
            if (titleMatch && titleMatch[1]) {
              errMsg = titleMatch[1];
            } else {
              errMsg = textMsg.slice(0, 150) || `Error ${response.status}`;
            }
          }
        } catch (parseErr) {
          errMsg = `Server error ${response.status}`;
        }
        throw new Error(errMsg);
      }

      const data = await response.json();

      // Initialize local job state as uploading
      setJob({
        id: data.jobId,
        filename: file.name,
        fileSize: fileToSend.size, // Show optimized file size
        status: "uploading",
        progress: 10,
        createdAt: Date.now(),
        modelUsed: modelStatus.activeModel || "gemini-helium",
        duration: durationStr,
        glossary: glossary.trim() || undefined,
      });

      startPolling(data.jobId);
    } catch (err: any) {
      console.error("Upload error:", err);
      setErrorMessage(err.message || "An unexpected error occurred during upload.");
      setOptimizationStatus("");
      setIsPending(false);
    }
  };

  const handleSelectRssEpisode = async (episode: RssEpisode, feedTitle: string) => {
    setIsPending(true);
    setErrorMessage("");
    try {
      const response = await fetch("/api/transcribe-remote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: episode.audioUrl,
          audioUrl: episode.audioUrl,
          episodeTitle: episode.title,
          feedTitle,
          duration: episode.duration || undefined,
          promptStyle,
          customPrompt: promptStyle === "custom" ? customPrompt : undefined,
          glossary: glossary.trim() || undefined,
          autoGenerateAssets,
        }),
      });

      if (!response.ok) {
        let errMsg = "Failed to start RSS episode transcription.";
        try {
          const errorData = await response.json();
          errMsg = errorData.error || errMsg;
        } catch (e) {
          errMsg = `Server error ${response.status}`;
        }
        throw new Error(errMsg);
      }

      const data = await response.json();
      setJob({
        id: data.jobId,
        filename: episode.title,
        fileSize: episode.fileSize || 0,
        status: "uploading",
        progress: 10,
        createdAt: Date.now(),
        modelUsed: modelStatus.activeModel || "gemini-helium",
        duration: episode.duration,
        sourceType: "rss",
        sourceUrl: episode.audioUrl,
        feedTitle,
        episodeTitle: episode.title,
        glossary: glossary.trim() || undefined,
      });

      startPolling(data.jobId);
    } catch (err: any) {
      console.error("RSS Ingest Error:", err);
      setErrorMessage(err.message || "Failed to start remote RSS transcription.");
      setIsPending(false);
    }
  };

  const handleStartDirectUrlTranscription = async () => {
    if (!directAudioUrl.trim()) {
      setErrorMessage("Please enter an audio file URL.");
      return;
    }

    setIsPending(true);
    setErrorMessage("");
    try {
      const response = await fetch("/api/transcribe-remote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: directAudioUrl.trim(),
          audioUrl: directAudioUrl.trim(),
          episodeTitle: directEpisodeTitle.trim() || undefined,
          promptStyle,
          customPrompt: promptStyle === "custom" ? customPrompt : undefined,
          glossary: glossary.trim() || undefined,
          autoGenerateAssets,
        }),
      });

      if (!response.ok) {
        let errMsg = "Failed to start remote audio transcription.";
        try {
          const errorData = await response.json();
          errMsg = errorData.error || errMsg;
        } catch (e) {
          errMsg = `Server error ${response.status}`;
        }
        throw new Error(errMsg);
      }

      const data = await response.json();
      const derivedName =
        directEpisodeTitle.trim() ||
        directAudioUrl.split("/").pop()?.split("?")[0] ||
        "Remote Audio";
      setJob({
        id: data.jobId,
        filename: derivedName,
        fileSize: 0,
        status: "uploading",
        progress: 10,
        createdAt: Date.now(),
        modelUsed: modelStatus.activeModel || "gemini-helium",
        duration: "--:--",
        sourceType: "url",
        sourceUrl: directAudioUrl.trim(),
        glossary: glossary.trim() || undefined,
      });

      startPolling(data.jobId);
    } catch (err: any) {
      console.error("Direct URL Ingest Error:", err);
      setErrorMessage(err.message || "Failed to start remote audio transcription.");
      setIsPending(false);
    }
  };

  const handleSaveTranscript = async (newText: string) => {
    if (!job) return;
    const res = await fetch(`/api/jobs/${job.id}/transcript`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript: newText }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Failed to save transcript.");
    }
    const updated = await res.json();
    setJob(updated);
    setIsEditingTranscript(false);
    fetchJobsList();
  };

  const handleRenameSpeaker = async (oldName: string, newName: string) => {
    if (!job) return;
    const res = await fetch(`/api/jobs/${job.id}/rename-speaker`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ oldName, newName }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Failed to rename speaker.");
    }
    const updated = await res.json();
    setJob(updated);
    fetchJobsList();
  };

  const generateAnalysis = async (mode: AnalysisMode) => {
    if (
      !job ||
      (job.status !== "completed" &&
        job.status !== "archived" &&
        job.status !== "generating_assets")
    ) {
      return;
    }

    setLoadingAnalysis((prev) => ({ ...prev, [mode]: true }));
    setAnalysisErrors((prev) => ({ ...prev, [mode]: null }));

    try {
      const response = await fetch(`/api/jobs/${job.id}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });

      const contentType = response.headers.get("content-type") || "";
      let data: any = null;
      let rawText = "";

      if (contentType.includes("application/json")) {
        try {
          data = await response.json();
        } catch {
          data = null;
        }
      } else {
        rawText = await response.text();
      }

      if (!response.ok) {
        let msg = data?.error;
        if (!msg) {
          if (
            response.status === 504 ||
            response.status === 502 ||
            rawText.includes("504") ||
            rawText.includes("Gateway") ||
            rawText.includes("timeout")
          ) {
            msg =
              "Insights generation timed out while waiting for AI models. Model failover has been accelerated—please retry.";
          } else if (rawText.includes("<!doctype") || rawText.includes("<html")) {
            msg = `Server returned an unexpected response (HTTP ${response.status}). Please try again.`;
          } else {
            msg = rawText || `Insights generation failed with HTTP ${response.status}.`;
          }
        }
        throw new Error(msg);
      }

      if (!data) {
        if (rawText.includes("<!doctype") || rawText.includes("<html")) {
          throw new Error(
            "Received an unexpected HTML response instead of JSON. The server may have timed out. Please retry."
          );
        }
        try {
          data = JSON.parse(rawText);
        } catch {
          throw new Error("Unable to parse server response as JSON. Please try again.");
        }
      }

      if (!data.result) {
        throw new Error(data.error || "No content was returned by the AI model. Please retry.");
      }

      setAnalysisResults((prev) => ({ ...prev, [mode]: data.result }));
      setJob((prev) =>
        prev
          ? {
              ...prev,
              [mode]: data.result,
              ...(mode === "deep_synthesis" && data.modelUsed
                ? { deep_synthesis_model: data.modelUsed }
                : {}),
            }
          : null
      );
      setAnalysisErrors((prev) => ({ ...prev, [mode]: null }));
      fetchJobsList();
      fetchModelStatus();
    } catch (err: any) {
      console.error("Analysis generation failed:", err);
      const friendlyMsg = err?.message || "Failed to generate insights.";
      setAnalysisErrors((prev) => ({ ...prev, [mode]: friendlyMsg }));
    } finally {
      setLoadingAnalysis((prev) => ({ ...prev, [mode]: false }));
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const downloadFile = (text: string, ext: "txt" | "md", suffix: string) => {
    const processedText = formatExportContent(text, ext, job?.filename || "", suffix);
    const blob = new Blob([processedText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${job?.filename?.replace(/\.[^/.]+$/, "") || "transcript"}_${suffix}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleReset = () => {
    setFile(null);
    setJob(null);
    setAnalysisResults({});
    setAnalysisErrors({
      summary: null,
      key_takeaways: null,
      chapters: null,
      social_media: null,
      deep_synthesis: null,
    });
    setErrorMessage("");
    setCustomPrompt("");
    setPromptStyle("clean");
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    fetchJobsList();
  };

  const handleDeleteJob = (jobId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingJobId(jobId);
  };

  const confirmDeleteJob = async (jobId: string) => {
    try {
      const res = await fetch(`/api/jobs/${jobId}`, { method: "DELETE" });
      if (res.ok) {
        setDeletingJobId(null);
        if (job?.id === jobId) {
          handleReset();
        } else {
          fetchJobsList();
        }
      }
    } catch (err) {
      console.error("Failed to delete job:", err);
    }
  };

  const handleRetranscribe = async (jobId: string, style: PromptStyle) => {
    setIsPending(true);
    setErrorMessage("");
    try {
      const res = await fetch(`/api/jobs/${jobId}/retranscribe`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ promptStyle: style, autoGenerateAssets }),
      });
      if (!res.ok) {
        let errMsg = "Failed to start re-transcription.";
        try {
          const contentType = res.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            const errorData = await res.json();
            errMsg = errorData.error || errMsg;
          } else {
            const textMsg = await res.text();
            const titleMatch = textMsg.match(/<title>(.*?)<\/title>/i);
            if (titleMatch && titleMatch[1]) {
              errMsg = titleMatch[1];
            } else {
              errMsg = textMsg.slice(0, 150) || `Error ${res.status}`;
            }
          }
        } catch (parseErr) {
          errMsg = `Server error ${res.status}`;
        }
        throw new Error(errMsg);
      }
      const data = await res.json();
      handleReset();
      startPolling(data.jobId);
    } catch (err: any) {
      console.error("Re-transcribe error:", err);
      setErrorMessage(err.message || "An unexpected error occurred during re-transcription.");
    } finally {
      setIsPending(false);
    }
  };

  const handleToggleArchive = async (jobId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/jobs/${jobId}/archive`, { method: "POST" });
      if (res.ok) {
        const updated = await res.json();
        if (job?.id === jobId) {
          setJob(updated);
        }
        fetchJobsList();
      }
    } catch (err) {
      console.error("Failed to toggle archive:", err);
    }
  };

  const handleSelectJob = async (jobId: string) => {
    try {
      const res = await fetch(`/api/jobs/${jobId}`);
      if (res.ok) {
        const selectedJob = await res.json();
        setJob(selectedJob);
        if (selectedJob.duration && selectedJob.duration !== "--:--") {
          const parsedSec = parseTimestampSeconds(selectedJob.duration);
          if (parsedSec > 0) {
            setPlaybackDuration(parsedSec);
          }
        }
        setAnalysisResults({
          summary: selectedJob.summary,
          key_takeaways: selectedJob.key_takeaways,
          chapters: selectedJob.chapters,
          social_media: selectedJob.social_media,
          deep_synthesis: selectedJob.deep_synthesis,
        });
        setAnalysisErrors({
          summary: selectedJob.autoAssetsProgress?.failed?.summary || null,
          key_takeaways: selectedJob.autoAssetsProgress?.failed?.key_takeaways || null,
          chapters: selectedJob.autoAssetsProgress?.failed?.chapters || null,
          social_media: selectedJob.autoAssetsProgress?.failed?.social_media || null,
          deep_synthesis: selectedJob.autoAssetsProgress?.failed?.deep_synthesis || null,
        });
        setErrorMessage("");
        if (
          selectedJob.status === "uploading" ||
          selectedJob.status === "processing_audio" ||
          selectedJob.status === "transcribing" ||
          selectedJob.status === "generating_assets"
        ) {
          startPolling(selectedJob.id);
        }
      } else {
        setErrorMessage("Failed to load transcript details.");
      }
    } catch (err) {
      console.error("Failed to fetch job:", err);
    }
  };

  const handleReviewSample = (sampleKey: string) => {
    handleSelectJob(sampleKey);
  };

  // Structured Transcript Segments for Audio Sync
  const transcriptSegments: TranscriptSegment[] = useMemo(() => {
    return job?.transcript ? parseTranscriptSegments(job.transcript) : [];
  }, [job?.transcript]);

  // Detected Speakers for Quick Renaming
  const detectedSpeakers = useMemo(() => {
    return job?.transcript ? inferSpeakers(job.transcript) : [];
  }, [job?.transcript]);

  const activeSegmentIndex = useMemo(() => {
    if (!showAudioPlayer || transcriptSegments.length === 0) return -1;
    return findActiveSegmentIndex(transcriptSegments, playbackCurrentTime);
  }, [showAudioPlayer, transcriptSegments, playbackCurrentTime]);

  // Auto-scroll to active transcript paragraph during playback when follow mode is enabled
  useEffect(() => {
    if (showAudioPlayer && isAudioPlaying && followTranscript && activeSegmentIndex >= 0) {
      const el = document.getElementById(`transcript-paragraph-${activeSegmentIndex}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }
  }, [activeSegmentIndex, showAudioPlayer, isAudioPlaying, followTranscript]);

  const handleTimestampClick = (timeStr: string) => {
    const sec = parseTimestampSeconds(timeStr);
    setSeekTargetTime(sec);
    setShowAudioPlayer(true);
  };

  // Reset active search match index when query changes
  useEffect(() => {
    setActiveMatchIndex(0);
  }, [searchQuery]);

  const paragraphs = job?.transcript
    ? job.transcript
        .split("\n")
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  const searchMatches = searchQuery.trim()
    ? paragraphs.reduce<number[]>((acc, p, idx) => {
        if (p.toLowerCase().includes(searchQuery.toLowerCase())) {
          acc.push(idx);
        }
        return acc;
      }, [])
    : [];

  const handlePrevMatch = () => {
    if (searchMatches.length === 0) return;
    const nextIdx = (activeMatchIndex - 1 + searchMatches.length) % searchMatches.length;
    setActiveMatchIndex(nextIdx);
    scrollToParagraph(searchMatches[nextIdx]);
  };

  const handleNextMatch = () => {
    if (searchMatches.length === 0) return;
    const nextIdx = (activeMatchIndex + 1) % searchMatches.length;
    setActiveMatchIndex(nextIdx);
    scrollToParagraph(searchMatches[nextIdx]);
  };

  const scrollToParagraph = (pIdx: number) => {
    setTimeout(() => {
      const el = document.getElementById(`transcript-paragraph-${pIdx}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 50);
  };

  // Safe regex escaping
  const escapeRegExp = (str: string) => {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  };

  // Active model accent (drives workflow, upload, and model selector UI)
  const activeModelTier = resolveModelAccent(modelStatus.activeModel, {
    isFrontier: modelStatus.isFrontierSelection,
    isDedicatedSpeech: modelStatus.isDedicatedSpeechSelection,
  });
  const activeAccent = MODEL_ACCENT_THEMES[activeModelTier];

  // Per-transcript accent (drives transcript review UI based on the model that created the transcript)
  const jobModelTier = resolveModelAccent(job?.modelUsed || modelStatus.activeModel);
  const jobAccent = MODEL_ACCENT_THEMES[jobModelTier];

  // Deep Synthesis tab accent (Cyan for Gemini 4 Neon, Purple for Carbon / default)
  const deepSynthesisModelTier = resolveModelAccent(job?.deep_synthesis_model || "gemini-4-carbon");
  const deepSynthesisTheme =
    deepSynthesisModelTier === "neon" ? NEON_THEME_TOKENS : FRONTIER_THEME_TOKENS;
  const deepSynthesisBadgeLabel = deepSynthesisModelTier === "neon" ? "Neon" : "Carbon";

  // Search & Audio Synced highlighter component
  const HighlightedParagraph = ({
    text,
    idx,
    isActivePlaying,
    onTimestampClick,
  }: {
    text: string;
    idx: number;
    isActivePlaying: boolean;
    onTimestampClick: (ts: string) => void;
  }) => {
    // Skip rendering if line is an existing header or horizontal rule
    if (
      /^#\s+/.test(text) ||
      /^\*\*Hosts:\*\*/i.test(text) ||
      /^\s*Hosts:/i.test(text) ||
      /^\s*[-*_]{3,}\s*$/.test(text)
    ) {
      return null;
    }

    // Dynamic speaker colors helper
    const getSpeakerColors = (name: string) => {
      const clean = name.trim().toUpperCase();
      if (
        clean.includes("A") ||
        clean.includes("1") ||
        clean.includes("SARAH") ||
        clean.includes("HOST")
      ) {
        return {
          border: "border-blue-300 dark:border-blue-500",
          text: "text-blue-700 dark:text-blue-300 bg-blue-50/80 dark:bg-blue-950/80",
        };
      }
      if (
        clean.includes("B") ||
        clean.includes("2") ||
        clean.includes("GUEST") ||
        clean.includes("DRABNER")
      ) {
        return {
          border: "border-emerald-300 dark:border-emerald-500",
          text: "text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/80",
        };
      }
      // Simple deterministic mapping for other names
      let sum = 0;
      for (let i = 0; i < clean.length; i++) sum += clean.charCodeAt(i);
      if (sum % 3 === 0) {
        return {
          border: "border-violet-300 dark:border-violet-500",
          text: "text-violet-700 dark:text-violet-300 bg-violet-50/80 dark:bg-violet-950/80",
        };
      } else if (sum % 3 === 1) {
        return {
          border: "border-amber-300 dark:border-amber-500",
          text: "text-amber-700 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/80",
        };
      } else {
        return {
          border: "border-rose-300 dark:border-rose-500",
          text: "text-rose-700 dark:text-rose-300 bg-rose-50/80 dark:bg-rose-950/80",
        };
      }
    };

    // Parse options:
    const doubleMatch = text.match(/^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s*([^:]+):\s*(.*)/s);
    const tsOnlyMatch = text.match(/^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s*(.*)/s);
    const speakerOnlyMatch = text.match(/^([^:]+):\s*(.*)/s);

    let timestamp = "";
    let speaker = "";
    let speechText = text;

    if (doubleMatch) {
      timestamp = `[${doubleMatch[1]}]`;
      speaker = doubleMatch[2].trim();
      speechText = doubleMatch[3];
    } else if (tsOnlyMatch) {
      timestamp = `[${tsOnlyMatch[1]}]`;
      speechText = tsOnlyMatch[2];
    } else if (
      speakerOnlyMatch &&
      speakerOnlyMatch[1].trim().length < 35 &&
      !speakerOnlyMatch[1].includes("\n")
    ) {
      const candidate = speakerOnlyMatch[1].replace(/[*_#\[\]`]/g, "").trim();
      const words = candidate.split(/\s+/);
      const isKeyword = words.some((w) =>
        EXCLUDED_SPEAKER_KEYWORDS.test(w.replace(/[^a-zA-Z]/g, ""))
      );
      if (!isKeyword && !/[,?!]/.test(candidate)) {
        speaker = candidate;
        speechText = speakerOnlyMatch[2];
      }
    }

    const speakerColors = speaker
      ? getSpeakerColors(speaker)
      : { border: "border-slate-100 dark:border-slate-800", text: "" };

    const highlightText = (rawText: string) => {
      if (!searchQuery.trim()) return rawText;
      const regex = new RegExp(`(${escapeRegExp(searchQuery)})`, "gi");
      const parts = rawText.split(regex);
      return (
        <>
          {parts.map((part, i) =>
            part.toLowerCase() === searchQuery.toLowerCase() ? (
              <mark
                key={i}
                className="rounded bg-amber-100 px-0.5 font-medium text-amber-950 dark:bg-amber-900/60 dark:text-amber-200"
              >
                {part}
              </mark>
            ) : (
              part
            )
          )}
        </>
      );
    };

    return (
      <p
        className={`border-l-2 py-1.5 pl-3 leading-relaxed text-slate-700 transition-all hover:border-slate-300 sm:pl-4 dark:text-slate-300 dark:hover:border-slate-600 ${
          isActivePlaying
            ? jobAccent.activeParagraphInner
            : speaker
              ? speakerColors.border
              : "border-slate-100 dark:border-slate-800"
        }`}
      >
        {timestamp && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTimestampClick(timestamp);
            }}
            className={`group mr-2 inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-bold shadow-2xs transition-all select-none hover:scale-105 focus-visible:ring-2 focus-visible:outline-hidden active:scale-95 ${jobAccent.timestampButton}`}
            title={`Play audio from ${timestamp}`}
          >
            <Play
              className={`h-2.5 w-2.5 opacity-60 transition-opacity group-hover:opacity-100 ${jobAccent.timestampPlayIcon}`}
            />
            <span>{timestamp}</span>
          </button>
        )}
        {isActivePlaying && (
          <span
            className={`mr-2 inline-flex animate-pulse items-center gap-1 rounded px-1.5 py-0.5 font-sans text-[8px] font-extrabold tracking-wider uppercase shadow-2xs ${jobAccent.solidBadge}`}
          >
            <Radio className="h-2.5 w-2.5" />
            <span>PLAYING</span>
          </span>
        )}
        {speaker && (
          <span
            className={`mr-2 rounded px-2 py-0.5 font-sans text-[10px] font-bold tracking-wider uppercase select-none ${speakerColors.text}`}
          >
            {speaker}
          </span>
        )}
        <span className="font-sans text-xs leading-relaxed text-slate-800 dark:text-slate-100">
          {highlightText(speechText)}
        </span>
      </p>
    );
  };

  // Smooth scroll-to-top handler for mobile header brand mark
  const handleScrollToTop = () => {
    const dashboardEl = document.getElementById("dashboard-scroll-area");
    if (dashboardEl) {
      dashboardEl.scrollTo({ top: 0, behavior: "smooth" });
    }
    const transcriptEl = document.getElementById("transcript-scroll-area");
    if (transcriptEl) {
      transcriptEl.scrollTo({ top: 0, behavior: "smooth" });
    }
    const insightsEl = document.getElementById("insights-scroll-area");
    if (insightsEl) {
      insightsEl.scrollTo({ top: 0, behavior: "smooth" });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    document.documentElement.scrollTo({ top: 0, behavior: "smooth" });
    document.body.scrollTo({ top: 0, behavior: "smooth" });
  };

  const readyInsightsCount = (
    ["summary", "key_takeaways", "chapters", "social_media", "deep_synthesis"] as AnalysisMode[]
  ).filter((k) => !!(job && (job[k] || analysisResults[k]))).length;

  return (
    <div
      className="flex h-screen w-screen overflow-hidden bg-slate-50 font-sans text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100"
      id="app-root"
    >
      {/* Mobile Navigation Slide-Over Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            {/* Backdrop Blur Overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            />
            {/* Slide-out Sidebar */}
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 26, stiffness: 280 }}
              className="relative z-10 flex h-full w-4/5 max-w-xs flex-col border-r border-slate-800 bg-[#0F172A] text-slate-300 shadow-2xl select-none"
            >
              <div className="flex items-center justify-between border-b border-slate-800/80 p-4">
                <div
                  className="group flex cursor-pointer items-center gap-3"
                  onClick={() => {
                    handleReset();
                    setMobileMenuOpen(false);
                  }}
                >
                  <ScribeNodeLogo className="h-8 w-8" />
                  <div>
                    <h1 className="text-base leading-none font-bold tracking-tight text-white transition-colors group-hover:text-blue-200">
                      Scribe<span className="text-blue-300">Node</span>
                    </h1>
                    <p className="mt-1 text-[9px] font-medium tracking-wide text-slate-400">
                      AI Speech & Transcript Engine
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
                  aria-label="Close navigation menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="flex-1 space-y-2 overflow-y-auto p-4">
                <div className="mb-1 px-2 text-[9px] font-bold tracking-widest text-slate-500 uppercase">
                  Workflows
                </div>
                <button
                  onClick={() => {
                    handleReset();
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold transition-all ${
                    !job
                      ? "bg-slate-800 text-white shadow-xs"
                      : "text-slate-400 hover:bg-slate-800/50 hover:text-white"
                  }`}
                >
                  <span className="opacity-70">▤</span> Active Queue
                </button>

                <div className="mt-2 space-y-1 border-t border-slate-800/40 pt-2">
                  <div className="mb-1.5 px-2 text-[9px] font-bold tracking-widest text-slate-500 uppercase">
                    Recent Jobs
                  </div>
                  {jobsList
                    .filter((j) => j.status !== "archived")
                    .slice(0, 8)
                    .map((item) => {
                      const isSelected = job?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            handleSelectJob(item.id);
                            setMobileMenuOpen(false);
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                            isSelected
                              ? "bg-slate-800 text-white shadow-xs"
                              : "text-slate-400 hover:bg-slate-800/50 hover:text-white"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5 truncate pr-1 text-left">
                            <span className="shrink-0 opacity-70">▦</span>
                            <span className="truncate" title={item.filename}>
                              {item.filename}
                            </span>
                          </span>
                          {item.status !== "completed" && item.status !== "failed" && (
                            <span className="ml-1 h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-amber-500"></span>
                          )}
                        </button>
                      );
                    })}
                </div>

                {job && (
                  <button
                    onClick={() => {
                      handleReset();
                      setMobileMenuOpen(false);
                    }}
                    className="mt-3 flex w-full cursor-pointer items-center gap-1.5 border-t border-slate-800/40 px-3 py-2 pt-3 text-left text-[10px] font-bold tracking-wider text-blue-400 uppercase transition-colors hover:text-blue-300"
                  >
                    <span>➔</span> Go to Full Queue List
                  </button>
                )}
              </nav>

              <div className="flex flex-col gap-2 border-t border-slate-800 bg-slate-900/70 p-4 text-xs text-slate-400">
                <button
                  type="button"
                  onClick={() => {
                    openBackupRestoreModal();
                    setMobileMenuOpen(false);
                  }}
                  className="flex cursor-pointer items-center gap-2 font-medium text-slate-300 transition-colors hover:text-blue-300"
                >
                  <Archive className="h-3.5 w-3.5 text-blue-400" />
                  <span>Backup & Restore</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    openApiSetupGuide();
                    setMobileMenuOpen(false);
                  }}
                  className="flex cursor-pointer items-center gap-2 font-medium text-slate-300 transition-colors hover:text-blue-300"
                >
                  <Key className="h-3.5 w-3.5 text-blue-400" />
                  <span>Google Cloud & API Setup</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    openReleaseNotes();
                    setMobileMenuOpen(false);
                  }}
                  className="flex cursor-pointer items-center gap-2 font-medium text-slate-400 transition-colors hover:text-blue-300 hover:text-slate-200"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  <span>v1.9.0 Release Notes</span>
                </button>
                {isInstallable && (
                  <button
                    type="button"
                    onClick={() => {
                      promptInstall();
                      setMobileMenuOpen(false);
                    }}
                    className="flex cursor-pointer items-center gap-2 border-t border-slate-800/50 pt-1 font-medium text-blue-300 transition-colors hover:text-blue-200"
                  >
                    <Download className="h-3.5 w-3.5 text-blue-400" />
                    <span>Install App</span>
                  </button>
                )}
                <div className="border-t border-slate-800/60 pt-2">
                  <ThemeToggle
                    currentMode={themeMode}
                    onSelectMode={handleThemeChange}
                    variant="drawer"
                  />
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Left Sidebar: Desktop Navigation (Fixed) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800 bg-[#0F172A] text-slate-300 select-none lg:flex">
        <div className="flex flex-col border-b border-slate-800/80 p-4">
          <div className="group mb-1 flex cursor-pointer items-center gap-3" onClick={handleReset}>
            <ScribeNodeLogo className="h-9 w-9" />
            <div>
              <h1 className="text-lg leading-none font-bold tracking-tight text-white transition-colors group-hover:text-blue-200">
                Scribe<span className="text-blue-300">Node</span>
              </h1>
              <p className="mt-1 text-[10px] font-medium tracking-wide text-slate-400">
                AI Speech & Transcript Engine
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-4">
          <div className="mb-2 px-2 text-[9px] font-bold tracking-widest text-slate-500 uppercase">
            Workflows
          </div>
          <button
            onClick={handleReset}
            className={`flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-xs font-semibold transition-all ${
              !job
                ? "bg-slate-800 text-white"
                : "text-slate-400 hover:bg-slate-800/50 hover:text-white"
            }`}
          >
            <span className="opacity-70">▤</span> Active Queue
          </button>

          <div className="mt-1 space-y-1 border-t border-slate-800/30 pt-1">
            {jobsList
              .filter((j) => j.status !== "archived")
              .slice(0, 5)
              .map((item) => {
                const isSelected = job?.id === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelectJob(item.id)}
                    className={`group flex w-full cursor-pointer items-center justify-between rounded-md px-3 py-2 text-xs font-semibold transition-all ${
                      isSelected
                        ? "bg-slate-800 text-white"
                        : "text-slate-400 hover:bg-slate-800/50 hover:text-white"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5 truncate pr-1 text-left">
                      <span className="shrink-0 opacity-70">▦</span>
                      <span className="truncate" title={item.filename}>
                        {item.filename}
                      </span>
                    </span>
                    {item.status !== "completed" && item.status !== "failed" && (
                      <span className="ml-1 h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-amber-500"></span>
                    )}
                  </button>
                );
              })}
          </div>

          {job && (
            <button
              onClick={handleReset}
              className="mt-2 flex w-full cursor-pointer items-center gap-1.5 border-t border-slate-800/30 px-3 py-1.5 pt-2 text-left text-[10px] font-bold tracking-wider text-blue-400 uppercase transition-colors hover:text-blue-300"
            >
              <span>➔</span> Go to List
            </button>
          )}
        </nav>

        <div className="flex flex-col gap-2 border-t border-slate-800/80 bg-slate-900/70 p-3.5 text-xs">
          <button
            type="button"
            onClick={openBackupRestoreModal}
            className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800/40 hover:text-blue-300"
          >
            <Archive className="h-3.5 w-3.5 shrink-0 text-blue-400" />
            <span className="truncate">Backup & Restore</span>
          </button>
          <button
            type="button"
            onClick={openApiSetupGuide}
            className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800/40 hover:text-blue-300"
          >
            <Key className="h-3.5 w-3.5 shrink-0 text-blue-400" />
            <span className="truncate">Google Cloud & API Setup</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Header */}
        <header className="relative z-20 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-2.5 transition-colors select-none sm:gap-4 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3.5">
            {/* Mobile Navigation Drawer Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className={`lg:hidden ${HEADER_CONTROL_TOKENS.iconButtonSize} ${HEADER_CONTROL_TOKENS.radius} -ml-0.5 flex shrink-0 cursor-pointer items-center justify-center text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white`}
              aria-label="Open Navigation Menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Mobile ScribeNode Mark (Tapping scrolls to top) */}
            <button
              type="button"
              onClick={handleScrollToTop}
              className={`flex shrink-0 cursor-pointer items-center justify-center transition-transform active:scale-95 sm:hidden ${HEADER_CONTROL_TOKENS.iconButtonSize} ${HEADER_CONTROL_TOKENS.radius} focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-hidden`}
              title="Scroll to top"
              aria-label="Scroll to top of page"
            >
              <ScribeNodeLogo
                className="h-8 w-8"
                rounded={HEADER_CONTROL_TOKENS.radius}
                innerPadding="p-1"
              />
            </button>

            {/* Desktop Page Title */}
            <h2
              className="hidden min-w-0 truncate text-sm font-semibold text-slate-800 sm:block sm:text-base dark:text-slate-100"
              title={job?.status === "completed" ? job.filename : "Transcript Queue"}
            >
              {job?.status === "completed" ? `Review: ${job.filename}` : "Transcript Queue"}
            </h2>
          </div>

          <div className="xs:gap-1.5 flex shrink-0 items-center gap-1 sm:gap-2.5">
            {/* Active Model Indicator & Failover Pipeline Dropdown */}
            <div className="relative" ref={modelPopoverRef}>
              <button
                type="button"
                onClick={() => setShowModelPopover(!showModelPopover)}
                aria-live="polite"
                aria-atomic="true"
                className={`xs:px-2 flex items-center gap-1 px-1.5 sm:gap-2 sm:px-2.5 ${HEADER_CONTROL_TOKENS.height} ${HEADER_CONTROL_TOKENS.radius} ${HEADER_CONTROL_TOKENS.shadow} cursor-pointer border text-xs transition-all focus-visible:ring-2 focus-visible:outline-hidden ${
                  modelStatus.status === "optimal"
                    ? activeAccent.headerTrigger
                    : MODEL_ACCENT_THEMES.standard.headerTrigger
                }`}
                title="Click to view Gemini Model fallback chain & health status"
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span
                    className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                      modelStatus.status === "optimal"
                        ? activeAccent.pingOuter
                        : modelStatus.status === "fallback_active"
                          ? "bg-amber-400"
                          : "bg-red-400"
                    }`}
                  />
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      modelStatus.status === "optimal"
                        ? activeAccent.pingInner
                        : modelStatus.status === "fallback_active"
                          ? "bg-amber-500"
                          : "bg-red-500"
                    }`}
                  />
                </span>
                <div className="flex items-center gap-1 text-xs sm:gap-1.5">
                  <Sparkles
                    className={`h-3.5 w-3.5 shrink-0 ${
                      modelStatus.status === "optimal"
                        ? activeAccent.icon
                        : "text-blue-600 dark:text-blue-400"
                    }`}
                  />
                  <span className="hidden text-[11px] font-medium text-slate-500 md:inline dark:text-slate-400">
                    Model:
                  </span>
                  <span className="truncate text-[10px] font-bold text-slate-800 sm:text-[11px] dark:text-slate-100">
                    <span className="sm:hidden">
                      {formatModelDisplayName(modelStatus.activeModel).replace(/^Gemini\s+/i, "")}
                    </span>
                    <span className="hidden sm:inline">
                      {formatModelDisplayName(modelStatus.activeModel)}
                    </span>
                  </span>
                  {modelStatus.status === "fallback_active" ? (
                    <span className="rounded border border-amber-200 bg-amber-100 px-1.5 py-0.5 text-[8px] leading-none font-extrabold tracking-wide text-amber-800 uppercase sm:text-[9px] dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      Fallback
                    </span>
                  ) : modelStatus.status === "degraded" ? (
                    <span className="rounded border border-red-200 bg-red-100 px-1.5 py-0.5 text-[8px] leading-none font-extrabold tracking-wide text-red-800 uppercase sm:text-[9px] dark:border-red-800 dark:bg-red-950 dark:text-red-300">
                      High Demand
                    </span>
                  ) : activeModelTier === "frontier" || activeModelTier === "neon" ? (
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[8px] leading-none font-extrabold tracking-wide uppercase sm:text-[9px] ${activeAccent.badge}`}
                    >
                      Frontier
                    </span>
                  ) : activeModelTier === "asr" ? (
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[8px] leading-none font-extrabold tracking-wide uppercase sm:text-[9px] ${DEDICATED_ASR_THEME_TOKENS.badge}`}
                    >
                      Dedicated ASR
                    </span>
                  ) : modelStatus.isCustomSelection ||
                    modelStatus.activeModel !== modelStatus.primaryModel ? (
                    <span className="rounded border border-indigo-200 bg-indigo-100 px-1.5 py-0.5 text-[8px] leading-none font-extrabold tracking-wide text-indigo-800 uppercase sm:text-[9px] dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                      Custom Priority
                    </span>
                  ) : (
                    <span className="hidden rounded border border-blue-200/60 bg-blue-100 px-1.5 py-0.5 text-[9px] leading-none font-bold tracking-wider text-blue-700 uppercase xl:inline dark:border-blue-800/80 dark:bg-blue-950 dark:text-blue-300">
                      Next Task
                    </span>
                  )}
                </div>
                <ChevronDown className="ml-0.5 h-3 w-3 shrink-0 text-slate-400" />
              </button>

              {/* Popover / Modal */}
              <AnimatePresence>
                {showModelPopover && (
                  <>
                    {/* Mobile backdrop for outside tap dismissal */}
                    <div
                      className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs md:hidden"
                      onClick={() => setShowModelPopover(false)}
                      aria-hidden="true"
                    />

                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.98 }}
                      transition={{ duration: 0.15 }}
                      className="fixed top-16 right-3 left-3 z-50 mt-2 max-h-[85vh] w-auto max-w-[calc(100vw-24px)] overflow-y-auto rounded-2xl border border-slate-200/90 bg-white p-4 text-slate-800 shadow-2xl sm:absolute sm:top-full sm:right-0 sm:left-auto sm:w-[500px] sm:p-5 md:-right-24 md:max-h-none md:w-[740px] lg:right-0 lg:w-[780px] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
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
                                10-Tier Cascade
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Real-time model routing & multi-tier automatic failover cascade
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowModelPopover(false)}
                          className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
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
                          <div className={`rounded-xl border p-3.5 ${activeAccent.activeCard}`}>
                            <div className="mb-1 flex items-center justify-between">
                              <span
                                className={`text-[10px] font-bold tracking-wider uppercase ${activeAccent.accentText}`}
                              >
                                Active Loaded Model
                              </span>
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[9px] font-bold tracking-wider whitespace-nowrap uppercase ${
                                  modelStatus.status === "optimal"
                                    ? activeModelTier === "frontier" || activeModelTier === "neon"
                                      ? activeAccent.badge
                                      : activeModelTier === "asr"
                                        ? DEDICATED_ASR_THEME_TOKENS.badge
                                        : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                    : modelStatus.status === "fallback_active"
                                      ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                      : "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
                                }`}
                              >
                                {modelStatus.status === "optimal"
                                  ? activeModelTier === "frontier" || activeModelTier === "neon"
                                    ? "Frontier Active"
                                    : activeModelTier === "asr"
                                      ? "Dedicated ASR"
                                      : modelStatus.isCustomSelection
                                        ? "Custom Active"
                                        : "Optimal Ready"
                                  : modelStatus.status === "fallback_active"
                                    ? "Failover Active"
                                    : "All Models Busy"}
                              </span>
                            </div>
                            <div className="mt-1 flex items-center gap-1.5 text-base font-extrabold text-slate-900 dark:text-slate-100">
                              <span>{formatModelDisplayName(modelStatus.activeModel)}</span>
                              {modelStatus.activeModel === modelStatus.primaryModel && (
                                <span className="rounded border border-blue-200/60 bg-blue-100 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-blue-700 uppercase dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300">
                                  Flagship
                                </span>
                              )}
                              {(activeModelTier === "frontier" || activeModelTier === "neon") && (
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider uppercase ${activeAccent.badge}`}
                                >
                                  Frontier Tier
                                </span>
                              )}
                              {activeModelTier === "asr" && (
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider uppercase ${DEDICATED_ASR_THEME_TOKENS.badge}`}
                                >
                                  Dedicated ASR
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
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
                                  onClick={handleResetModelCascade}
                                  className="flex cursor-pointer items-center gap-1 text-[10px] font-bold text-blue-600 transition-colors hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
                                  title="Reset to default Gemini Helium cascade"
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
                                onChange={(e) => handleSelectModel(e.target.value)}
                                className="w-full cursor-pointer appearance-none rounded-lg border border-slate-300 bg-white py-2 pr-8 pl-2.5 text-xs font-semibold text-slate-800 shadow-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              >
                                {ALL_TRANSCRIPTION_MODELS.map((m) => {
                                  const isFrontier = FRONTIER_MODELS.includes(m);
                                  const isDedicatedSpeech = DEDICATED_SPEECH_MODELS.includes(m);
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
                              Prioritizes this model first. If high demand or rate limits occur,
                              ScribeNode cascades down the sequence.
                            </p>
                          </div>

                          {/* Notice / Reason banner if applicable */}
                          {activeModelTier === "asr" && modelStatus.status === "optimal" ? (
                            <div
                              className={`flex items-start gap-2 rounded-xl border p-2.5 text-[11px] ${DEDICATED_ASR_THEME_TOKENS.callout}`}
                            >
                              <AlertCircle
                                className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${DEDICATED_ASR_THEME_TOKENS.icon}`}
                              />
                              <div className="min-w-0 leading-snug">
                                <div className="text-[11px] font-bold">
                                  Dedicated ASR Trade-Offs
                                </div>
                                <div className="mt-1 space-y-1 text-[10px] text-slate-700 dark:text-slate-300">
                                  <p>
                                    <span
                                      className={`font-semibold ${DEDICATED_ASR_THEME_TOKENS.accentText}`}
                                    >
                                      Best for:
                                    </span>{" "}
                                    Up to 8h audio, noisy/accented speech, word-level timestamps,
                                    and 1,000-term glossary biasing.
                                  </p>
                                  <p>
                                    <span className="font-semibold text-amber-900 dark:text-amber-300">
                                      Drawbacks:
                                    </span>{" "}
                                    Native speaker diarization only works on clips under 15 min,
                                    SMART mode cannot combine with timestamps/diarization, and
                                    ScribeNode runs a 2nd LLM pass for Markdown & host names (extra
                                    latency & output tokens). Keep{" "}
                                    <span className="font-semibold">Gemini Helium</span> for most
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
                                    : activeModelTier === "frontier" ||
                                        activeModelTier === "neon" ||
                                        FRONTIER_MODELS.includes(modelStatus.activeModel)
                                      ? activeAccent.callout
                                      : modelStatus.isCustomSelection
                                        ? "border-indigo-200 bg-indigo-50/90 text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300"
                                        : "border-amber-200 bg-amber-50/90 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                                }`}
                              >
                                <AlertCircle
                                  className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                                    modelStatus.status === "degraded"
                                      ? "text-red-600 dark:text-red-400"
                                      : activeModelTier === "frontier" ||
                                          activeModelTier === "neon" ||
                                          FRONTIER_MODELS.includes(modelStatus.activeModel)
                                        ? activeAccent.icon
                                        : modelStatus.isCustomSelection
                                          ? "text-indigo-600 dark:text-indigo-400"
                                          : "text-amber-600 dark:text-amber-400"
                                  }`}
                                />
                                <div className="min-w-0 leading-snug">
                                  <div className="text-[11px] font-bold">
                                    {modelStatus.status === "degraded"
                                      ? "High Demand Notice"
                                      : modelStatus.isFrontierSelection ||
                                          FRONTIER_MODELS.includes(modelStatus.activeModel)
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
                          <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                            <button
                              type="button"
                              onClick={() => {
                                setShowModelPopover(false);
                                openApiSetupGuide();
                              }}
                              className="flex cursor-pointer items-center gap-1.5 font-bold text-blue-600 hover:text-blue-700 hover:underline"
                            >
                              <Key className="h-3.5 w-3.5 text-blue-500" /> API & Cloud Setup
                            </button>
                            <button
                              type="button"
                              onClick={() => fetchModelStatus({ refresh: true })}
                              className="flex cursor-pointer items-center gap-1 font-medium text-slate-500 hover:text-slate-700 hover:underline"
                            >
                              <RotateCcw className="h-3 w-3" /> Refresh
                            </button>
                          </div>
                        </div>

                        {/* Right Column: Full Fallback Execution Sequence (md:col-span-7) */}
                        <div className="flex flex-col md:col-span-7 md:border-l md:border-slate-100 md:pl-5 md:dark:border-slate-800">
                          <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-bold tracking-wider text-slate-700 uppercase dark:text-slate-300">
                                Fallback Cascade Sequence
                              </span>
                              {modelStatus.isCustomSelection ||
                              modelStatus.activeModel !== modelStatus.primaryModel ? (
                                <span className="rounded border border-indigo-200/60 bg-indigo-100 px-1.5 py-0.5 text-[8px] font-extrabold tracking-wide text-indigo-700 uppercase dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                                  Custom Order
                                </span>
                              ) : (
                                <span className="rounded border border-slate-200/60 bg-slate-100 px-1.5 py-0.5 text-[8px] font-bold tracking-wide text-slate-600 uppercase dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  Default Order
                                </span>
                              )}
                            </div>
                            {modelStatus.isCustomSelection ||
                            modelStatus.activeModel !== modelStatus.primaryModel ? (
                              <button
                                type="button"
                                onClick={handleResetModelCascade}
                                className="flex cursor-pointer items-center gap-1 text-[10px] font-bold text-blue-600 hover:text-blue-800 hover:underline dark:text-blue-400 dark:hover:text-blue-300"
                                title="Reset cascade to standard Gemini Helium hierarchy"
                              >
                                <RotateCcw className="h-2.5 w-2.5" /> Reset Cascade
                              </button>
                            ) : (
                              <span className="text-[10px] font-normal text-slate-400 dark:text-slate-500">
                                auto failover
                              </span>
                            )}
                          </div>

                          {/* Complete 10-Tier Sequence List */}
                          <div className="space-y-1.5 text-xs font-medium">
                            {modelStatus.fallbackModels.map((m, idx) => {
                              const isActive = modelStatus.activeModel === m;
                              const isPrimary = modelStatus.primaryModel === m;
                              const rowTier = resolveModelAccent(m);
                              const rowAccent = MODEL_ACCENT_THEMES[rowTier];
                              const modelError = modelStatus.modelErrors?.[m];
                              return (
                                <div
                                  key={m}
                                  onClick={() => !isActive && handleSelectModel(m)}
                                  title={
                                    isActive
                                      ? "Active primary model"
                                      : `Click to prioritize ${formatModelDisplayName(m)}`
                                  }
                                  className={`cursor-pointer rounded-lg border px-3 py-1.5 text-[11px] transition-all ${
                                    isActive
                                      ? rowAccent.cascadeRowActive
                                      : modelError
                                        ? "border-amber-200 bg-amber-50/40 text-slate-700 hover:bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/40 dark:text-slate-300 dark:hover:bg-amber-900/40"
                                        : rowAccent.cascadeRowInactive
                                  }`}
                                >
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2 truncate pr-2">
                                      <span
                                        className={`w-4 shrink-0 font-mono text-[10px] font-semibold ${
                                          isActive || rowTier !== "standard"
                                            ? rowAccent.icon
                                            : "text-slate-400 dark:text-slate-500"
                                        }`}
                                      >
                                        #{idx + 1}
                                      </span>
                                      <span className="truncate font-semibold">
                                        {formatModelDisplayName(m)}
                                      </span>
                                      {isPrimary && (
                                        <span className="py-0.2 shrink-0 rounded border border-blue-200/60 bg-blue-100 px-1.5 text-[8px] font-extrabold tracking-wider text-blue-700 uppercase dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300">
                                          Flagship
                                        </span>
                                      )}
                                      {(rowTier === "frontier" || rowTier === "neon") && (
                                        <span
                                          className={`py-0.2 shrink-0 rounded border px-1.5 text-[8px] font-extrabold tracking-wider uppercase ${rowAccent.badge}`}
                                        >
                                          Frontier
                                        </span>
                                      )}
                                      {rowTier === "asr" && (
                                        <span
                                          className={`py-0.2 shrink-0 rounded border px-1.5 text-[8px] font-extrabold tracking-wider uppercase ${DEDICATED_ASR_THEME_TOKENS.badge}`}
                                        >
                                          Dedicated ASR
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1.5">
                                      {modelError && (
                                        <span className="rounded border border-amber-300/80 bg-amber-100/90 px-1.5 py-0.5 text-[8px] font-bold tracking-tight text-amber-800 uppercase dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                          {modelError.shortBadge}
                                        </span>
                                      )}
                                      {isActive ? (
                                        <span className="flex items-center gap-1 text-[10px] font-bold whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                                          <CheckCircle2 className="h-3 w-3 text-emerald-500 dark:text-emerald-400" />{" "}
                                          Active #1
                                        </span>
                                      ) : (
                                        <span className="text-[10px] font-medium whitespace-nowrap text-slate-400 transition-colors hover:text-blue-600 dark:text-slate-500 dark:hover:text-blue-400">
                                          Prioritize ↗
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  {modelError && (
                                    <div className="mt-1 flex items-center gap-1 pl-6 text-[10px] leading-snug font-normal text-amber-800">
                                      <AlertCircle className="h-3 w-3 shrink-0 text-amber-600" />
                                      <span>{modelError.friendlyMessage}</span>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            <ThemeToggle
              currentMode={themeMode}
              onSelectMode={handleThemeChange}
              variant="header"
            />

            {job?.status === "completed" && (
              <button
                type="button"
                onClick={handleReset}
                title="Back to List"
                className={`xs:px-2.5 px-2 sm:px-3 ${HEADER_CONTROL_TOKENS.height} border border-slate-200/80 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 ${HEADER_CONTROL_TOKENS.radius} flex shrink-0 cursor-pointer items-center gap-1 text-xs font-bold transition-colors ${HEADER_CONTROL_TOKENS.shadow} focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-hidden`}
              >
                <RotateCcw className="h-3 w-3 shrink-0" />
                <span className="hidden xl:inline">Back to List</span>
                <span className="xl:hidden">List</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleReset}
              title="New Transcription"
              className={`xs:px-2.5 px-2 sm:px-3 ${HEADER_CONTROL_TOKENS.height} border border-blue-600 bg-blue-600 text-white hover:border-blue-700 hover:bg-blue-700 ${HEADER_CONTROL_TOKENS.radius} text-xs font-bold ${HEADER_CONTROL_TOKENS.shadow} flex shrink-0 cursor-pointer items-center gap-1 transition-colors focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-hidden`}
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden xl:inline">New Transcription</span>
              <span className="xl:hidden">New</span>
            </button>
          </div>
        </header>

        {/* Mobile Contextual Page Title Sub-header Bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200/80 bg-slate-100/90 px-3.5 py-2 text-xs shadow-2xs transition-colors sm:hidden dark:border-slate-800 dark:bg-slate-900/95">
          <div className="mr-2 flex min-w-0 flex-1 items-center gap-2">
            {job?.status === "completed" ? (
              <>
                <span className={`shrink-0 rounded-md p-1 ${jobAccent.reviewIconBox}`}>
                  <FileText className="h-3.5 w-3.5" />
                </span>
                <div className="flex min-w-0 items-baseline gap-1.5 truncate">
                  <span
                    className={`shrink-0 text-[10px] font-extrabold tracking-wider uppercase ${jobAccent.accentText}`}
                  >
                    Review:
                  </span>
                  <span
                    className="truncate text-xs font-bold text-slate-900 dark:text-slate-100"
                    title={job.filename}
                  >
                    {job.filename}
                  </span>
                </div>
              </>
            ) : (
              <>
                <span className="shrink-0 rounded-md bg-slate-200/80 p-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <Layers className="h-3.5 w-3.5" />
                </span>
                <div className="flex min-w-0 items-center gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Transcript Queue
                  </span>
                  <span className="py-0.2 rounded-full bg-slate-200/90 px-1.5 font-mono text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {jobsList.length} {jobsList.length === 1 ? "item" : "items"}
                  </span>
                </div>
              </>
            )}
          </div>

          {job?.status === "completed" ? (
            <button
              type="button"
              onClick={handleReset}
              className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-slate-200/80 bg-white px-2 py-1 text-[10px] font-bold shadow-2xs dark:border-slate-700 dark:bg-slate-800 ${jobAccent.accentText} ${jobAccent.hoverText}`}
            >
              <span>Queue</span>
              <ArrowRight className="h-2.5 w-2.5" />
            </button>
          ) : (
            <span className="shrink-0 text-[10px] font-medium text-slate-500 dark:text-slate-400">
              {jobsList.filter((j) => j.status === "completed").length} ready
            </span>
          )}
        </div>

        {/* PWA Offline & Install Notification Banner */}
        <PwaBanner isInstallable={isInstallable} isOffline={isOffline} onInstall={promptInstall} />

        {/* Content Body */}
        <div className="flex-1 overflow-hidden p-3 sm:p-6">
          <AnimatePresence mode="wait">
            {/* VIEW COMPLETED OR TRANSCRIPT-READY WORKSPACE */}
            {job &&
            (job.status === "completed" ||
              job.status === "archived" ||
              job.status === "generating_assets") &&
            job.transcript ? (
              <motion.div
                key="workspace-completed"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="flex h-full flex-col gap-3 overflow-hidden sm:gap-6 lg:grid lg:grid-cols-12"
              >
                {/* Mobile Segmented Switcher for Transcript vs Insights Hub */}
                <div className="flex shrink-0 rounded-xl border border-transparent bg-slate-200/80 p-1 shadow-inner lg:hidden dark:border-slate-700/80 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setMobileWorkspaceTab("transcript")}
                    className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all ${
                      mobileWorkspaceTab === "transcript"
                        ? `border border-slate-200/50 dark:border-slate-700 ${jobAccent.segmentedTabActive}`
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Transcript View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileWorkspaceTab("insights")}
                    className={`relative flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all ${
                      mobileWorkspaceTab === "insights"
                        ? `border border-slate-200/50 dark:border-slate-700 ${jobAccent.segmentedTabActive}`
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    <span>AI Insights Hub</span>
                    {readyInsightsCount > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] leading-none font-extrabold ${jobAccent.solidBadge}`}
                      >
                        {readyInsightsCount}/5
                      </span>
                    )}
                  </button>
                </div>

                {/* Left side: Scrollable text + controls */}
                <div
                  className={`col-span-12 h-full min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-colors lg:col-span-8 dark:border-slate-800 dark:bg-slate-900 ${
                    mobileWorkspaceTab === "transcript" ? "flex" : "hidden lg:flex"
                  }`}
                >
                  {/* File Metadata & Actions Header */}
                  <div className="flex shrink-0 flex-col gap-3 border-b border-slate-200 bg-slate-50 p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-950/60">
                    {/* Tier 1: Document Details (Left) + Export / Copy Actions (Right) */}
                    <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1 pr-2">
                        <div
                          className={`mb-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase ${jobAccent.accentText}`}
                        >
                          <span>ACTIVE TRANSCRIPT</span>
                          {job.sourceType === "rss" && (
                            <span className="flex items-center gap-1 rounded border border-amber-200 bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 dark:border-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                              <Radio className="h-2.5 w-2.5" /> PODCAST RSS
                            </span>
                          )}
                          {job.sourceType === "url" && (
                            <span className="flex items-center gap-1 rounded border border-indigo-200 bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300">
                              <Globe className="h-2.5 w-2.5" /> AUDIO STREAM
                            </span>
                          )}
                          {job.modelUsed && (
                            <span
                              className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase select-all ${
                                jobModelTier === "standard"
                                  ? "border-slate-300/60 bg-slate-200/90 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                  : jobAccent.badge
                              }`}
                            >
                              {job.modelUsed}
                            </span>
                          )}
                          {job.duration && job.duration !== "--:--" && (
                            <span className="font-mono text-[10px] font-medium text-slate-400 dark:text-slate-500">
                              · {job.duration}
                            </span>
                          )}
                        </div>
                        <div
                          className="truncate text-sm leading-snug font-bold text-slate-900 dark:text-white"
                          title={job.filename}
                        >
                          {job.filename}
                        </div>
                      </div>

                      {/* Export & Copy Cluster */}
                      <div className="flex shrink-0 items-center gap-1 self-start rounded-lg border border-slate-200 bg-white p-1 shadow-2xs sm:self-auto dark:border-slate-700 dark:bg-slate-800/90">
                        <button
                          type="button"
                          onClick={() =>
                            copyToClipboardWithFeedback(job.transcript || "", "transcript-top")
                          }
                          className={`flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold transition-all ${
                            copiedSnippet === "transcript-top"
                              ? "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : `text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700/60 ${jobAccent.hoverText}`
                          }`}
                          title="Copy full transcript text to clipboard"
                        >
                          {copiedSnippet === "transcript-top" ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3 text-slate-500 dark:text-slate-400" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-700" />
                        <button
                          type="button"
                          onClick={() => downloadFile(job.transcript || "", "txt", "transcript")}
                          className={`flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-slate-700 transition-all hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700/60 ${jobAccent.hoverText}`}
                          title="Download plain text (.txt)"
                        >
                          <Download className="h-3 w-3 text-slate-400" />
                          <span>TXT</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadFile(job.transcript || "", "md", "transcript")}
                          className={`flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-slate-700 transition-all hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700/60 ${jobAccent.hoverText}`}
                          title="Download formatted Markdown (.md)"
                        >
                          <Download className="h-3 w-3 text-slate-400" />
                          <span>MD</span>
                        </button>
                      </div>
                    </div>

                    {/* Tier 2: Studio Tools (Left) + Clean Re-Run Controller (Right) */}
                    <div className="flex flex-col justify-between gap-2.5 border-t border-slate-200/70 pt-2.5 lg:flex-row lg:items-center dark:border-slate-800">
                      {/* Left Side: Studio & Editing Tools */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {/* Quick Edit Toggle */}
                        <button
                          type="button"
                          onClick={() => setIsEditingTranscript((prev) => !prev)}
                          className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold shadow-2xs transition-all ${
                            isEditingTranscript
                              ? "border-amber-300 bg-amber-50 text-amber-800 ring-1 ring-amber-400/40 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                              : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-700/60"
                          }`}
                          title="Edit transcript text manually"
                        >
                          <Edit3
                            className={`h-3.5 w-3.5 ${isEditingTranscript ? "text-amber-600 dark:text-amber-400" : "text-amber-500"}`}
                          />
                          <span>{isEditingTranscript ? "Close Editor" : "Quick Edit"}</span>
                        </button>

                        {/* Speaker Rename Modal Trigger */}
                        {detectedSpeakers.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowRenameModal(true)}
                            className={`flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs transition-all hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-700/60 ${jobAccent.hoverText}`}
                            title="Rename speakers across the entire transcript"
                          >
                            <Users className={`h-3.5 w-3.5 ${jobAccent.icon}`} />
                            <span>Rename Speaker</span>
                            <span
                              className={`py-0.2 ml-0.5 rounded border px-1.5 font-mono text-[10px] font-bold ${jobAccent.softBadge}`}
                            >
                              {detectedSpeakers.length}
                            </span>
                          </button>
                        )}

                        {/* Audio Player Toggle */}
                        <button
                          type="button"
                          onClick={() => setShowAudioPlayer((prev) => !prev)}
                          className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold shadow-2xs transition-all ${
                            showAudioPlayer
                              ? jobAccent.audioToggleActive
                              : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-700/60"
                          }`}
                          title="Toggle Synced Audio Player"
                        >
                          <Headphones
                            className={`h-3.5 w-3.5 ${showAudioPlayer ? jobAccent.audioToggleActiveIcon : jobAccent.icon}`}
                          />
                          <span>{showAudioPlayer ? "Hide Audio" : "Audio Player"}</span>
                          {isAudioPlaying && (
                            <span className="ml-0.5 h-1.5 w-1.5 animate-ping rounded-full bg-emerald-400" />
                          )}
                        </button>
                      </div>

                      {/* Right Side: Re-run Segmented Preset Controller */}
                      <div className="flex flex-wrap items-center gap-1.5 self-start sm:flex-nowrap lg:self-auto">
                        <span className="flex shrink-0 items-center gap-1 text-[10px] font-extrabold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                          <RotateCcw className="h-3 w-3 text-slate-400 dark:text-slate-500" />
                          <span>Re-run:</span>
                        </span>
                        <div className="inline-flex rounded-lg border border-slate-300/60 bg-slate-200/80 p-0.5 shadow-2xs dark:border-slate-700/80 dark:bg-slate-800">
                          <button
                            type="button"
                            onClick={() => handleRetranscribe(job.id, "clean")}
                            className="cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-bold text-slate-700 transition-all hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700/70 dark:hover:text-white"
                            title="Re-run as Clean (No timestamps/speakers)"
                          >
                            Clean
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRetranscribe(job.id, "timestamped")}
                            className="cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-bold text-slate-700 transition-all hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700/70 dark:hover:text-white"
                            title="Re-run with Timestamps"
                          >
                            Timestamps
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRetranscribe(job.id, "verbatim")}
                            className="cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-bold text-slate-700 transition-all hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700/70 dark:hover:text-white"
                            title="Re-run with Speakers"
                          >
                            Speakers
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRetranscribe(job.id, "combined")}
                            className={`flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-bold shadow-2xs transition-all ${activeAccent.rerunHighlight}`}
                            title="Re-run with Combined format (Timestamps + Speakers)"
                          >
                            <Sparkles className="h-2.5 w-2.5 text-amber-500" />
                            <span>Combined</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Synced Native Audio Player Component */}
                  <AnimatePresence>
                    {showAudioPlayer && (
                      <div className="shrink-0 border-b border-slate-800 bg-slate-950/95 p-3 sm:p-4">
                        <AudioPlayer
                          job={job}
                          currentTime={playbackCurrentTime}
                          duration={playbackDuration}
                          isPlaying={isAudioPlaying}
                          onTimeUpdate={(t) => setPlaybackCurrentTime(t)}
                          onDurationChange={(d) => {
                            setPlaybackDuration(d);
                            if (job && (job.duration === "--:--" || !job.duration) && d > 0) {
                              const formatted = formatDuration(d);
                              setJob((prev) => (prev ? { ...prev, duration: formatted } : prev));
                              fetch(`/api/jobs/${job.id}/duration`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ duration: formatted }),
                              })
                                .then(() => fetchJobsList())
                                .catch(() => {});
                            }
                          }}
                          onPlayStateChange={(playing) => setIsAudioPlaying(playing)}
                          onClose={() => setShowAudioPlayer(false)}
                          followTranscript={followTranscript}
                          onToggleFollow={() => setFollowTranscript((prev) => !prev)}
                          seekTargetTime={seekTargetTime}
                          onSeekHandled={() => setSeekTargetTime(null)}
                        />
                      </div>
                    )}
                  </AnimatePresence>

                  {/* Inline Transcript Editor vs Read-only Paragraph List */}
                  {isEditingTranscript ? (
                    <div className="flex-1 overflow-hidden p-3 sm:p-4">
                      <TranscriptEditor
                        initialText={job.transcript || ""}
                        onSave={handleSaveTranscript}
                        onCancel={() => setIsEditingTranscript(false)}
                      />
                    </div>
                  ) : (
                    <>
                      {/* Search bar wrapper */}
                      <div className="shrink-0 border-b border-slate-100 bg-white px-3 py-2.5 sm:px-4 sm:py-3 dark:border-slate-800 dark:bg-slate-900">
                        <div className="relative">
                          <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search words within transcription..."
                            className={`w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-24 pl-9 text-xs text-slate-800 placeholder-slate-400 transition-all outline-none focus:ring-1 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder-slate-500 ${jobAccent.focusRing}`}
                          />
                          {searchQuery && (
                            <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1 rounded-md border border-slate-200/50 bg-slate-100/90 px-2 py-0.5 shadow-sm dark:border-slate-700/50 dark:bg-slate-800/90">
                              <span className="mr-1.5 shrink-0 font-mono text-[9px] font-bold text-slate-500 select-none dark:text-slate-400">
                                {searchMatches.length > 0
                                  ? `${activeMatchIndex + 1}/${searchMatches.length}`
                                  : "0/0"}
                              </span>
                              <button
                                onClick={handlePrevMatch}
                                disabled={searchMatches.length === 0}
                                className="flex cursor-pointer items-center justify-center rounded p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-700 focus-visible:ring-1 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                                title="Previous Match"
                              >
                                <ChevronUp className="h-3 w-3" />
                              </button>
                              <button
                                onClick={handleNextMatch}
                                disabled={searchMatches.length === 0}
                                className="flex cursor-pointer items-center justify-center rounded p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-700 focus-visible:ring-1 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                                title="Next Match"
                              >
                                <ChevronDown className="h-3 w-3" />
                              </button>
                              <div className="mx-0.5 h-2.5 w-[1px] bg-slate-300 dark:bg-slate-700" />
                              <button
                                onClick={() => setSearchQuery("")}
                                className="flex cursor-pointer items-center justify-center rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600 focus-visible:ring-1 focus-visible:ring-blue-500 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-300"
                                title="Clear search"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Real Transcript text lines */}
                      <div
                        className="flex-1 space-y-4 overflow-y-auto bg-white p-4 sm:p-5 dark:bg-slate-900"
                        id="transcript-scroll-area"
                      >
                        {(() => {
                          const title = inferPodcastTitle(job.filename, job.transcript);
                          const speakers = inferSpeakers(job.transcript);
                          return (
                            <div className="mb-3 border-b border-slate-200/80 pb-3 dark:border-slate-800">
                              <h2 className="text-sm font-bold tracking-tight text-slate-900 sm:text-base dark:text-white">
                                {title}
                              </h2>
                              {speakers.length > 0 && (
                                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                                  <span className="font-bold text-slate-800 dark:text-slate-200">
                                    Hosts:{" "}
                                  </span>
                                  <span className="text-slate-700 italic dark:text-slate-300">
                                    {speakers.join(", ")}
                                  </span>
                                </p>
                              )}
                            </div>
                          );
                        })()}

                        <div className="space-y-4">
                          {stripExistingHeader(job.transcript)
                            .split("\n")
                            .map((p) => p.trim())
                            .filter(Boolean)
                            .map((p, idx) => {
                              const isCurrentMatch =
                                searchQuery.trim() && searchMatches[activeMatchIndex] === idx;
                              const isActivePlaying = showAudioPlayer && activeSegmentIndex === idx;
                              return (
                                <div
                                  key={idx}
                                  id={`transcript-paragraph-${idx}`}
                                  className={`rounded-lg px-2 py-1 transition-all duration-300 ${
                                    isCurrentMatch
                                      ? "scale-[1.01] border border-amber-200 bg-amber-50 shadow-sm ring-1 ring-amber-300/30 dark:border-amber-800/80 dark:bg-amber-950/40"
                                      : isActivePlaying
                                        ? jobAccent.activeParagraph
                                        : "border border-transparent hover:bg-slate-50/50 dark:hover:bg-slate-800/40"
                                  }`}
                                >
                                  <HighlightedParagraph
                                    text={p}
                                    idx={idx}
                                    isActivePlaying={isActivePlaying}
                                    onTimestampClick={handleTimestampClick}
                                  />
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Right side: Insights tabs */}
                <div
                  className={`col-span-12 h-full min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-4 dark:border-slate-800 dark:bg-slate-900 ${
                    mobileWorkspaceTab === "insights" ? "flex" : "hidden lg:flex"
                  }`}
                >
                  {/* Insights hub header */}
                  <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 p-3 sm:p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                      <h3 className="text-xs font-bold tracking-wider text-slate-700 uppercase dark:text-slate-200">
                        Post-Production Insights Hub
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      {job.status === "generating_assets" && job.autoAssetsProgress && (
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                          <span className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent dark:border-blue-400" />
                          <span>
                            Auto{" "}
                            {Math.min(
                              job.autoAssetsProgress.completed.length + 1,
                              job.autoAssetsProgress.total
                            )}
                            /{job.autoAssetsProgress.total}
                          </span>
                        </span>
                      )}
                      {readyInsightsCount > 0 && (
                        <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[9px] font-bold text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300">
                          {readyInsightsCount}/5 Ready
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Tab list */}
                  <div className="flex shrink-0 overflow-x-auto border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                    {(
                      [
                        "summary",
                        "key_takeaways",
                        "chapters",
                        "social_media",
                        "deep_synthesis",
                      ] as AnalysisMode[]
                    ).map((tab) => (
                      <button
                        key={tab}
                        onClick={() => setActiveAnalysisTab(tab)}
                        className={`relative flex flex-1 shrink-0 cursor-pointer items-center justify-center gap-1 border-b-2 px-2 py-2.5 text-center text-[10px] font-bold tracking-wider whitespace-nowrap uppercase transition-all ${
                          activeAnalysisTab === tab
                            ? tab === "deep_synthesis"
                              ? deepSynthesisTheme.tabActive
                              : "border-blue-600 bg-blue-50/20 font-extrabold text-blue-700 dark:border-blue-500 dark:bg-blue-950/20 dark:text-blue-400"
                            : tab === "deep_synthesis"
                              ? deepSynthesisTheme.tabInactive
                              : "border-transparent text-slate-500 hover:bg-slate-50/50 hover:text-blue-700 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-blue-300"
                        }`}
                      >
                        {tab === "summary" && <FileText className="h-3 w-3" />}
                        {tab === "key_takeaways" && <CheckCircle2 className="h-3 w-3" />}
                        {tab === "chapters" && <Clock className="h-3 w-3" />}
                        {tab === "social_media" && <Share2 className="h-3 w-3" />}
                        {tab === "deep_synthesis" && (
                          <Sparkles className={`h-3 w-3 ${deepSynthesisTheme.icon}`} />
                        )}
                        <span>
                          {tab === "summary" && "Summary"}
                          {tab === "key_takeaways" && "Takeaways"}
                          {tab === "chapters" && "Chapters"}
                          {tab === "social_media" && "Social"}
                          {tab === "deep_synthesis" && "Frontier"}
                        </span>
                        {tab === "deep_synthesis" && (
                          <span
                            className={`py-0.2 hidden rounded border px-1 text-[7px] font-extrabold uppercase sm:inline-block ${deepSynthesisTheme.badge}`}
                          >
                            {deepSynthesisBadgeLabel}
                          </span>
                        )}
                        {job && (job[tab] || analysisResults[tab]) ? (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${tab === "deep_synthesis" ? deepSynthesisTheme.dot : "bg-blue-600 dark:bg-blue-400"} ml-0.5`}
                          />
                        ) : job?.status === "generating_assets" &&
                          job.autoAssetsProgress?.current === tab ? (
                          <span
                            className={`ml-0.5 h-1.5 w-1.5 animate-ping rounded-full ${tab === "deep_synthesis" ? deepSynthesisTheme.dotPing : "bg-blue-500"}`}
                            title="Auto-generating now"
                          />
                        ) : analysisErrors[tab] ? (
                          <span
                            className="ml-0.5 h-1.5 w-1.5 rounded-full bg-amber-500"
                            title="Generation notice"
                          />
                        ) : null}
                      </button>
                    ))}
                  </div>

                  {/* Sticky Assets Actions Row */}
                  {analysisResults[activeAnalysisTab] && !loadingAnalysis[activeAnalysisTab] && (
                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-slate-200/80 bg-slate-50 px-3 py-2 select-none sm:px-4 dark:border-slate-800 dark:bg-slate-900/90">
                      <span className="text-[9px] font-extrabold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                        Asset Actions:
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => generateAnalysis(activeAnalysisTab)}
                          className="flex cursor-pointer items-center gap-1 rounded border border-slate-200/60 bg-white px-2 py-1 text-[9px] font-bold text-slate-700 shadow-sm transition-colors hover:bg-slate-100 focus-visible:ring-1 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          title="Regenerate this insight"
                        >
                          <RefreshCw className="h-2.5 w-2.5 text-slate-500 dark:text-slate-400" />{" "}
                          Regenerate
                        </button>
                        <button
                          onClick={() => copyToClipboard(analysisResults[activeAnalysisTab] || "")}
                          className="flex cursor-pointer items-center gap-1 rounded border border-slate-200/60 bg-white px-2 py-1 text-[9px] font-bold text-slate-700 shadow-sm transition-colors hover:bg-slate-100 focus-visible:ring-1 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          title="Copy to Clipboard"
                        >
                          <Copy className="h-2.5 w-2.5 text-slate-500 dark:text-slate-400" /> Copy
                        </button>
                        <button
                          onClick={() =>
                            downloadFile(
                              analysisResults[activeAnalysisTab] || "",
                              "txt",
                              activeAnalysisTab
                            )
                          }
                          className="flex cursor-pointer items-center gap-1 rounded border border-slate-200/60 bg-white px-2 py-1 text-[9px] font-bold text-slate-700 shadow-sm transition-colors hover:bg-slate-100 focus-visible:ring-1 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          title="Download as TXT"
                        >
                          <Download className="h-2.5 w-2.5 text-slate-500 dark:text-slate-400" />{" "}
                          TXT
                        </button>
                        <button
                          onClick={() =>
                            downloadFile(
                              analysisResults[activeAnalysisTab] || "",
                              "md",
                              activeAnalysisTab
                            )
                          }
                          className="flex cursor-pointer items-center gap-1 rounded border border-slate-200/60 bg-white px-2 py-1 text-[9px] font-bold text-slate-700 shadow-sm transition-colors hover:bg-slate-100 focus-visible:ring-1 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          title="Download as Markdown"
                        >
                          <Download className="h-2.5 w-2.5 text-slate-500 dark:text-slate-400" /> MD
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Insights scrolling output */}
                  <div
                    className="relative flex-1 overflow-y-auto bg-white p-4 sm:p-5 dark:bg-slate-900"
                    id="insights-scroll-area"
                  >
                    <AnimatePresence mode="wait">
                      {analysisResults[activeAnalysisTab] ? (
                        <motion.div
                          key={activeAnalysisTab}
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          className="flex h-full flex-col space-y-4"
                        >
                          {activeAnalysisTab === "chapters" && analysisResults["chapters"] ? (
                            <div className="flex-1 space-y-1.5">
                              {analysisResults["chapters"].split("\n").map((line, lIdx) => {
                                const cleanLine = line.trim();
                                if (!cleanLine) return null;
                                const tsMatch = cleanLine.match(/(\[?\d{1,2}:\d{2}(?::\d{2})?\]?)/);
                                if (tsMatch) {
                                  const ts = tsMatch[1];
                                  const rest = cleanLine
                                    .replace(ts, "")
                                    .replace(/^[:\-–—\s]+/, "")
                                    .trim();
                                  return (
                                    <div
                                      key={lIdx}
                                      className="group flex items-start gap-2 rounded-lg border border-slate-100 p-1.5 transition-colors hover:border-blue-200 hover:bg-blue-50/50 sm:p-2 dark:border-slate-800 dark:hover:border-blue-800 dark:hover:bg-blue-950/40"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => handleTimestampClick(ts)}
                                        className="flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-blue-200/80 bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-700 shadow-2xs transition-all select-none hover:scale-105 hover:bg-blue-100 focus-visible:ring-1 focus-visible:ring-blue-500 dark:border-blue-800 dark:bg-blue-950/80 dark:text-blue-300 dark:hover:bg-blue-900"
                                        title={`Play audio from ${ts}`}
                                      >
                                        <Play className="h-2.5 w-2.5 fill-blue-600 text-blue-600 opacity-70 group-hover:opacity-100 dark:fill-blue-400 dark:text-blue-400" />
                                        <span>{ts.replace(/[[\]]/g, "")}</span>
                                      </button>
                                      <span className="text-xs leading-relaxed font-medium text-slate-800 dark:text-slate-200">
                                        {rest}
                                      </span>
                                    </div>
                                  );
                                }
                                return (
                                  <p
                                    key={lIdx}
                                    className="font-sans text-xs leading-relaxed text-slate-700 dark:text-slate-300"
                                  >
                                    {cleanLine}
                                  </p>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="flex flex-1 flex-col space-y-2">
                              {activeAnalysisTab === "deep_synthesis" && (
                                <div
                                  className={`flex items-center justify-between gap-2 rounded-lg border p-2 text-[11px] select-none ${deepSynthesisTheme.callout}`}
                                >
                                  <div className="flex min-w-0 items-center gap-1.5">
                                    <Sparkles
                                      className={`h-3.5 w-3.5 shrink-0 ${deepSynthesisTheme.icon}`}
                                    />
                                    <span className="truncate">
                                      Frontier Deep Synthesis · Model:{" "}
                                      <strong>
                                        {formatModelDisplayName(
                                          job?.deep_synthesis_model || "gemini-4-carbon"
                                        )}
                                      </strong>
                                    </span>
                                  </div>
                                  <span
                                    className={`shrink-0 rounded border px-1.5 py-0.5 text-[8px] font-bold uppercase ${deepSynthesisTheme.badge}`}
                                  >
                                    Frontier Tier
                                  </span>
                                </div>
                              )}
                              <div className="flex-1 font-sans text-xs leading-relaxed whitespace-pre-wrap text-slate-700 select-text dark:text-slate-300">
                                {analysisResults[activeAnalysisTab]}
                              </div>
                            </div>
                          )}
                        </motion.div>
                      ) : loadingAnalysis[activeAnalysisTab] ||
                        (job.status === "generating_assets" &&
                          job.autoGenerateAssets?.includes(activeAnalysisTab) &&
                          !job.autoAssetsProgress?.failed?.[activeAnalysisTab]) ? (
                        <motion.div
                          key="insight-loader"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="flex h-full flex-col items-center justify-center py-12"
                        >
                          <Sparkles
                            className={`mb-3 h-6 w-6 animate-spin ${
                              activeAnalysisTab === "deep_synthesis"
                                ? deepSynthesisTheme.icon
                                : "text-blue-500"
                            }`}
                          />
                          <div className="text-center">
                            <p className="text-xs font-bold tracking-wider text-slate-700 uppercase dark:text-slate-200">
                              {job.status === "generating_assets" &&
                              job.autoAssetsProgress?.current &&
                              job.autoAssetsProgress.current !== activeAnalysisTab
                                ? "Queued for Auto-Generation"
                                : "Generating Assets"}
                            </p>
                            <p className="mt-1 text-[10px] text-slate-400 dark:text-slate-500">
                              {job.status === "generating_assets" &&
                              job.autoAssetsProgress?.current &&
                              job.autoAssetsProgress.current !== activeAnalysisTab
                                ? "Waiting for previous asset to warm Gemini Helium's 5-min prefix cache..."
                                : activeAnalysisTab === "deep_synthesis"
                                  ? "Gemini 4 Carbon is synthesizing deep logic and thematic nuances..."
                                  : "Gemini is processing speech semantics..."}
                            </p>
                          </div>

                          <div className="mt-6 w-full space-y-2">
                            <div className="h-2 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                            <div className="h-2 w-5/6 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                            <div className="h-2 w-4/5 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="insight-empty"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="flex h-full flex-col items-center justify-center space-y-4 py-12 text-center"
                        >
                          {analysisErrors[activeAnalysisTab] ? (
                            <div className="mx-auto w-full max-w-md space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/90 p-4 text-left shadow-sm dark:border-amber-800/80 dark:bg-amber-950/40">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                                  <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                                    Insight Generation Notice
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAnalysisErrors((prev) => ({
                                      ...prev,
                                      [activeAnalysisTab]: null,
                                    }))
                                  }
                                  className="cursor-pointer rounded p-0.5 text-amber-500 hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-300"
                                  title="Dismiss notice"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <p className="font-sans text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                                {analysisErrors[activeAnalysisTab]}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => generateAnalysis(activeAnalysisTab)}
                                  className="flex cursor-pointer items-center gap-1.5 rounded bg-amber-600 px-3 py-1.5 text-[10px] font-bold tracking-wider text-white uppercase shadow-sm transition-colors hover:bg-amber-700 focus-visible:ring-1 focus-visible:ring-amber-500"
                                >
                                  <RefreshCw className="h-3 w-3" />
                                  Retry Generation
                                </button>
                                {activeAnalysisTab === "deep_synthesis" && (
                                  <button
                                    type="button"
                                    onClick={handleResetModelCascade}
                                    className="flex cursor-pointer items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-[10px] font-bold tracking-wider text-slate-700 uppercase shadow-sm transition-colors hover:bg-slate-100 focus-visible:ring-1 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                                    title="Reset to flagship Gemini Helium cascade"
                                  >
                                    <RotateCcw className="h-3 w-3 text-blue-500" />
                                    Reset to Flagship
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAnalysisErrors((prev) => ({
                                      ...prev,
                                      [activeAnalysisTab]: null,
                                    }))
                                  }
                                  className="cursor-pointer px-2 py-1 text-[10px] font-medium text-amber-700 hover:text-amber-900 dark:text-amber-400 dark:hover:text-amber-200"
                                >
                                  Dismiss
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div
                                className={`h-10 w-10 ${activeAnalysisTab === "deep_synthesis" ? deepSynthesisTheme.emptyIconBox : "bg-blue-50 text-blue-600 dark:bg-blue-950/80 dark:text-blue-400"} flex items-center justify-center rounded-full`}
                              >
                                <Sparkles className="h-5 w-5 animate-pulse" />
                              </div>
                              <div className="space-y-1">
                                <p className="text-xs font-bold tracking-wider text-slate-700 uppercase dark:text-slate-200">
                                  {activeAnalysisTab === "summary" && "Executive Summary"}
                                  {activeAnalysisTab === "key_takeaways" && "Actionable Takeaways"}
                                  {activeAnalysisTab === "chapters" && "Episode Chapters"}
                                  {activeAnalysisTab === "social_media" && "Social Share Snippets"}
                                  {activeAnalysisTab === "deep_synthesis" &&
                                    "Frontier Deep Synthesis"}
                                </p>
                                <p className="mx-auto max-w-xs text-[10px] leading-relaxed text-slate-400 dark:text-slate-500">
                                  {activeAnalysisTab === "summary" &&
                                    "Extract a polished overview of the core discussion and themes discussed in this file."}
                                  {activeAnalysisTab === "key_takeaways" &&
                                    "Extract top lessons, valuable definitions, and ideas from the episode."}
                                  {activeAnalysisTab === "chapters" &&
                                    "Logically structure the episode into time-coded outlines."}
                                  {activeAnalysisTab === "social_media" &&
                                    "Generate short, concise listener sharing drafts for Facebook, Threads, Mastodon, or Bluesky."}
                                  {activeAnalysisTab === "deep_synthesis" &&
                                    "Perform high-reasoning synthesis of core theses, counter-arguments, non-obvious intersections, and strategic implications."}
                                </p>
                                {activeAnalysisTab === "deep_synthesis" && (
                                  <div
                                    className={`mx-auto max-w-xs rounded-lg border p-2 text-left text-[10px] leading-relaxed ${deepSynthesisTheme.callout}`}
                                  >
                                    ⚡ <strong>Frontier Mode:</strong> Prioritizes Gemini 4 Carbon
                                    (with Gemini 4 Neon fallback) and automatically cascades to
                                    Gemini Helium if rate limits or billing constraints occur.
                                  </div>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => generateAnalysis(activeAnalysisTab)}
                                className={`${
                                  activeAnalysisTab === "deep_synthesis"
                                    ? deepSynthesisTheme.ctaButton
                                    : "bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-500"
                                } flex cursor-pointer items-center gap-1.5 rounded px-4 py-2 text-[10px] font-bold tracking-wider uppercase shadow-sm transition-colors focus-visible:ring-2`}
                              >
                                <Sparkles className="h-3.5 w-3.5" />
                                {activeAnalysisTab === "deep_synthesis"
                                  ? "Generate with Gemini 4 Carbon"
                                  : "Generate with Gemini"}
                              </button>
                            </>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            ) : (
              /* HIGH DENSITY QUEUE DASHBOARD GRID */
              <motion.div
                key="workspace-dashboard"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="flex h-full flex-col gap-4 overflow-y-auto sm:gap-6 lg:grid lg:grid-cols-12"
                id="dashboard-scroll-area"
              >
                {/* Mobile Segmented Switcher for Dashboard Queue vs Preview */}
                <div className="flex shrink-0 rounded-xl bg-slate-200/80 p-1 shadow-inner lg:hidden dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setMobileDashboardTab("queue")}
                    className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all ${
                      mobileDashboardTab === "queue"
                        ? activeAccent.segmentedTabActive
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload & Queue</span>
                    {jobsList.length > 0 && (
                      <span className="rounded-full bg-slate-200 px-1.5 py-0.5 font-mono text-[9px] leading-none font-extrabold text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                        {jobsList.length}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileDashboardTab("preview")}
                    className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all ${
                      mobileDashboardTab === "preview"
                        ? activeAccent.segmentedTabActive
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                    }`}
                  >
                    <FileAudio className={`h-3.5 w-3.5 ${activeAccent.icon}`} />
                    <span>Quick Preview</span>
                    {previewJob && <span className="h-2 w-2 rounded-full bg-emerald-500" />}
                  </button>
                </div>

                {/* Left Panel: Active Queue List OR Uploading Stream (col-span-8) */}
                <div
                  className={`col-span-12 flex-col gap-4 sm:gap-6 lg:col-span-8 ${
                    mobileDashboardTab === "queue" ? "flex" : "hidden lg:flex"
                  }`}
                >
                  {/* Conditionally show ACTIVE RUNNING PROGRESS or UPLOAD CARD */}
                  {job && job.status !== "completed" && job.status !== "failed" ? (
                    <div
                      aria-live="polite"
                      className="flex flex-col items-center justify-center space-y-6 rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900"
                    >
                      {/* Circle indicator */}
                      <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                        <div
                          className={`absolute inset-0 animate-ping rounded-full opacity-60 ${jobAccent.progressHalo}`}
                        />
                        <svg className="h-full w-full -rotate-90 transform">
                          <circle
                            cx="40"
                            cy="40"
                            r="34"
                            stroke="currentColor"
                            className="text-slate-100 dark:text-slate-800"
                            strokeWidth="5"
                            fill="transparent"
                          />
                          <circle
                            cx="40"
                            cy="40"
                            r="34"
                            stroke={jobAccent.progressStrokeHex}
                            strokeWidth="5"
                            fill="transparent"
                            strokeDasharray="213"
                            strokeDashoffset={213 - (213 * job.progress) / 100}
                            className="transition-all duration-700 ease-out"
                          />
                        </svg>
                        <span className="absolute font-mono text-sm font-bold text-slate-800 dark:text-slate-100">
                          {job.progress}%
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-sm font-bold tracking-wide text-slate-800 uppercase dark:text-slate-100">
                          Processing Transcription Pipeline
                        </h3>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          File: {job.filename}
                        </p>
                      </div>

                      {/* Line steps */}
                      <div className="w-full max-w-md space-y-3 rounded-lg border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-500 dark:text-slate-400">
                            1. Local file buffered
                          </span>
                          {job.progress >= 20 ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                          ) : (
                            <span
                              className={`h-3.5 w-3.5 animate-spin rounded-full border-2 border-t-transparent ${jobAccent.spinnerBorder}`}
                            />
                          )}
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span
                            className={`font-medium ${job.progress >= 20 ? "text-slate-800 dark:text-slate-100" : "text-slate-400 dark:text-slate-500"}`}
                          >
                            2. {formatModelDisplayName(job.modelUsed || modelStatus.activeModel)}{" "}
                            Encoding
                          </span>
                          {job.progress >= 70 ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                          ) : job.progress >= 20 ? (
                            <span
                              className={`h-3.5 w-3.5 animate-spin rounded-full border-2 border-t-transparent ${jobAccent.spinnerBorder}`}
                            />
                          ) : (
                            <div className="h-1.5 w-1.5 rounded-full bg-slate-200 dark:bg-slate-700" />
                          )}
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span
                            className={`font-medium ${job.progress >= 70 ? "text-slate-800 dark:text-slate-100" : "text-slate-400 dark:text-slate-500"}`}
                          >
                            3. Formatting Transcript Paragraphs
                          </span>
                          {job.progress >= 100 ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                          ) : job.progress >= 70 ? (
                            <span
                              className={`h-3.5 w-3.5 animate-spin rounded-full border-2 border-t-transparent ${jobAccent.spinnerBorder}`}
                            />
                          ) : (
                            <div className="h-1.5 w-1.5 rounded-full bg-slate-200 dark:bg-slate-700" />
                          )}
                        </div>
                      </div>

                      <p className="max-w-xs text-[11px] leading-relaxed text-slate-400 italic dark:text-slate-500">
                        {job.status === "processing_audio" &&
                          "Encoding audio wavelengths and segmenting speakers... (~10-30 seconds)"}
                        {job.status === "transcribing" &&
                          "Formatting high-fidelity textual transcript..."}
                        {job.status === "uploading" && "Securely passing stream payload..."}
                      </p>
                    </div>
                  ) : isPending && !job ? (
                    <div
                      aria-live="polite"
                      className="flex min-h-[350px] flex-col items-center justify-center space-y-6 rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="relative flex h-16 w-16 items-center justify-center">
                        <div
                          className={`absolute inset-0 animate-ping rounded-full opacity-60 ${activeAccent.progressHalo}`}
                        />
                        <div
                          className={`relative h-10 w-10 animate-spin rounded-full border-4 border-t-transparent ${activeAccent.spinnerBorder}`}
                        />
                      </div>
                      <div className="space-y-2">
                        <h3 className="text-sm font-bold tracking-wide text-slate-800 uppercase dark:text-slate-100">
                          {optimizationStatus
                            ? "Optimizing & Compressing Audio"
                            : "Uploading Audio Payload"}
                        </h3>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {optimizationStatus || "Sending audio to transcription pipeline..."}
                        </p>
                      </div>
                      <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-1.5 animate-pulse rounded-full ${activeAccent.progressBarFill}`}
                          style={{ width: "100%" }}
                        />
                      </div>
                      <p className="max-w-xs text-[10px] leading-normal text-slate-400 italic dark:text-slate-500">
                        This processes your file locally using the Web Audio API to resample,
                        downmix, and compress the voice stream.
                      </p>
                    </div>
                  ) : (
                    /* UPLOAD & CONFIGURATION CARD */
                    <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                      {/* INGESTION SOURCE TAB SWITCHER */}
                      <div className="-mx-5 -mt-5 mb-5 flex overflow-hidden rounded-t-xl border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/80">
                        <button
                          type="button"
                          onClick={() => setInputSource("upload")}
                          className={`flex flex-1 cursor-pointer items-center justify-center gap-2 border-b-2 px-3 py-3 text-xs font-bold transition-all ${
                            inputSource === "upload"
                              ? activeAccent.underlineTabActive
                              : "border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          }`}
                        >
                          <UploadCloud className="h-4 w-4" />
                          <span>Upload File</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setInputSource("rss")}
                          className={`flex flex-1 cursor-pointer items-center justify-center gap-2 border-b-2 px-3 py-3 text-xs font-bold transition-all ${
                            inputSource === "rss"
                              ? activeAccent.underlineTabActive
                              : "border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          }`}
                        >
                          <Radio className="h-4 w-4 text-amber-500" />
                          <span>Podcast RSS Feed</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setInputSource("url")}
                          className={`flex flex-1 cursor-pointer items-center justify-center gap-2 border-b-2 px-3 py-3 text-xs font-bold transition-all ${
                            inputSource === "url"
                              ? activeAccent.underlineTabActive
                              : "border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          }`}
                        >
                          <Globe className="h-4 w-4 text-emerald-500" />
                          <span>Direct Audio URL</span>
                        </button>
                      </div>

                      {errorMessage && (
                        <div
                          aria-live="polite"
                          className="flex flex-col justify-between gap-3 rounded-lg border border-red-200/80 bg-red-50 p-3 text-xs text-red-700 sm:flex-row sm:items-center dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                        >
                          <div className="flex items-start gap-2.5">
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                            <div>
                              <span className="font-bold">Workflow Error:</span> {errorMessage}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={openApiSetupGuide}
                            className="flex shrink-0 cursor-pointer items-center gap-1 self-start rounded border border-red-300 bg-red-100 px-2.5 py-1 text-[10px] font-bold tracking-wider text-red-800 uppercase transition-colors hover:bg-red-200 focus-visible:ring-1 focus-visible:ring-red-500 sm:self-auto dark:border-red-800 dark:bg-red-900/60 dark:text-red-200 dark:hover:bg-red-900"
                          >
                            <Key className="h-3 w-3" />
                            API Setup Guide
                          </button>
                        </div>
                      )}

                      {/* INGESTION BODY BY SOURCE */}
                      {inputSource === "rss" ? (
                        <div className="space-y-4">
                          <RssFeedPicker
                            onSelectEpisode={handleSelectRssEpisode}
                            isPending={isPending}
                          />

                          {/* Formatting & Glossary below RSS */}
                          <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-2 md:grid-cols-2">
                            {/* Formatting Workflow */}
                            <div className="space-y-2">
                              <label className="text-[10px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                                Formatting Preset
                              </label>
                              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                <button
                                  type="button"
                                  onClick={() => setPromptStyle("clean")}
                                  className={`cursor-pointer rounded-lg border p-2.5 text-left transition-all focus-visible:ring-2 focus-visible:outline-hidden ${activeAccent.focusRing} ${
                                    promptStyle === "clean"
                                      ? activeAccent.cardSelected
                                      : "dark:hover:bg-slate-750 border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                                  }`}
                                >
                                  <FileText
                                    className={`mb-1 h-4.5 w-4.5 ${promptStyle === "clean" ? activeAccent.icon : "text-slate-400 dark:text-slate-500"}`}
                                  />
                                  <div className="text-[10px] font-bold text-slate-800 dark:text-slate-100">
                                    Clean
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPromptStyle("timestamped")}
                                  className={`cursor-pointer rounded-lg border p-2.5 text-left transition-all focus-visible:ring-2 focus-visible:outline-hidden ${activeAccent.focusRing} ${
                                    promptStyle === "timestamped"
                                      ? activeAccent.cardSelected
                                      : "dark:hover:bg-slate-750 border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                                  }`}
                                >
                                  <Clock
                                    className={`mb-1 h-4.5 w-4.5 ${promptStyle === "timestamped" ? activeAccent.icon : "text-slate-400 dark:text-slate-500"}`}
                                  />
                                  <div className="text-[10px] font-bold text-slate-800 dark:text-slate-100">
                                    Timestamps
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPromptStyle("verbatim")}
                                  className={`cursor-pointer rounded-lg border p-2.5 text-left transition-all focus-visible:ring-2 focus-visible:outline-hidden ${activeAccent.focusRing} ${
                                    promptStyle === "verbatim"
                                      ? activeAccent.cardSelected
                                      : "dark:hover:bg-slate-750 border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                                  }`}
                                >
                                  <User
                                    className={`mb-1 h-4.5 w-4.5 ${promptStyle === "verbatim" ? activeAccent.icon : "text-slate-400 dark:text-slate-500"}`}
                                  />
                                  <div className="text-[10px] font-bold text-slate-800 dark:text-slate-100">
                                    Speakers
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPromptStyle("combined")}
                                  className={`cursor-pointer rounded-lg border p-2.5 text-left transition-all focus-visible:ring-2 focus-visible:outline-hidden ${activeAccent.focusRing} ${
                                    promptStyle === "combined"
                                      ? activeAccent.cardSelected
                                      : "dark:hover:bg-slate-750 border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                                  }`}
                                >
                                  <Layers
                                    className={`mb-1 h-4.5 w-4.5 ${promptStyle === "combined" ? activeAccent.icon : "text-slate-400 dark:text-slate-500"}`}
                                  />
                                  <div className="text-[10px] font-bold text-slate-800 dark:text-slate-100">
                                    Combined
                                  </div>
                                </button>
                              </div>
                            </div>

                            {/* Glossary */}
                            <GlossaryInput value={glossary} onChange={setGlossary} />
                          </div>

                          {/* Pre-Transcription Auto-Generate Insights Toggles */}
                          <AutoAssetsSelector
                            selected={autoGenerateAssets}
                            serverDefaults={serverDefaultAutoAssets}
                            isCustomOverride={hasCustomAutoAssetsOverride}
                            onChange={handleAutoGenerateAssetsChange}
                            onResetToDefaults={handleResetAutoGenerateAssets}
                          />
                        </div>
                      ) : inputSource === "url" ? (
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div className="space-y-3">
                              <label className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                                <Globe className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                Audio Stream URL (.mp3 / .wav / .m4a)
                              </label>
                              <input
                                type="url"
                                value={directAudioUrl}
                                onChange={(e) => setDirectAudioUrl(e.target.value)}
                                placeholder="https://example.com/audio/episode-42.mp3"
                                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-xs text-slate-800 placeholder-slate-400 outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-500"
                              />

                              <div>
                                <label className="text-[10px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                                  Optional Episode Title
                                </label>
                                <input
                                  type="text"
                                  value={directEpisodeTitle}
                                  onChange={(e) => setDirectEpisodeTitle(e.target.value)}
                                  placeholder="e.g. Episode 42: Next-Gen AI"
                                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs text-slate-800 placeholder-slate-400 outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-500"
                                />
                              </div>
                            </div>

                            {/* Formats Selector */}
                            <div className="space-y-2">
                              <label className="text-[10px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                                Formatting Preset
                              </label>
                              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                <button
                                  type="button"
                                  onClick={() => setPromptStyle("clean")}
                                  className={`cursor-pointer rounded-lg border p-2.5 text-left transition-all focus-visible:ring-2 focus-visible:outline-hidden ${activeAccent.focusRing} ${
                                    promptStyle === "clean"
                                      ? activeAccent.cardSelected
                                      : "dark:hover:bg-slate-750 border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                                  }`}
                                >
                                  <FileText
                                    className={`mb-1 h-4.5 w-4.5 ${promptStyle === "clean" ? activeAccent.icon : "text-slate-400 dark:text-slate-500"}`}
                                  />
                                  <div className="text-[10px] font-bold text-slate-800 dark:text-slate-100">
                                    Clean
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPromptStyle("timestamped")}
                                  className={`cursor-pointer rounded-lg border p-2.5 text-left transition-all focus-visible:ring-2 focus-visible:outline-hidden ${activeAccent.focusRing} ${
                                    promptStyle === "timestamped"
                                      ? activeAccent.cardSelected
                                      : "dark:hover:bg-slate-750 border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                                  }`}
                                >
                                  <Clock
                                    className={`mb-1 h-4.5 w-4.5 ${promptStyle === "timestamped" ? activeAccent.icon : "text-slate-400 dark:text-slate-500"}`}
                                  />
                                  <div className="text-[10px] font-bold text-slate-800 dark:text-slate-100">
                                    Timestamps
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPromptStyle("verbatim")}
                                  className={`cursor-pointer rounded-lg border p-2.5 text-left transition-all focus-visible:ring-2 focus-visible:outline-hidden ${activeAccent.focusRing} ${
                                    promptStyle === "verbatim"
                                      ? activeAccent.cardSelected
                                      : "dark:hover:bg-slate-750 border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                                  }`}
                                >
                                  <User
                                    className={`mb-1 h-4.5 w-4.5 ${promptStyle === "verbatim" ? activeAccent.icon : "text-slate-400 dark:text-slate-500"}`}
                                  />
                                  <div className="text-[10px] font-bold text-slate-800 dark:text-slate-100">
                                    Speakers
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPromptStyle("combined")}
                                  className={`cursor-pointer rounded-lg border p-2.5 text-left transition-all focus-visible:ring-2 focus-visible:outline-hidden ${activeAccent.focusRing} ${
                                    promptStyle === "combined"
                                      ? activeAccent.cardSelected
                                      : "dark:hover:bg-slate-750 border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                                  }`}
                                >
                                  <Layers
                                    className={`mb-1 h-4.5 w-4.5 ${promptStyle === "combined" ? activeAccent.icon : "text-slate-400 dark:text-slate-500"}`}
                                  />
                                  <div className="text-[10px] font-bold text-slate-800 dark:text-slate-100">
                                    Combined
                                  </div>
                                </button>
                              </div>
                            </div>
                          </div>

                          <GlossaryInput value={glossary} onChange={setGlossary} />

                          <AutoAssetsSelector
                            selected={autoGenerateAssets}
                            serverDefaults={serverDefaultAutoAssets}
                            isCustomOverride={hasCustomAutoAssetsOverride}
                            onChange={handleAutoGenerateAssetsChange}
                            onResetToDefaults={handleResetAutoGenerateAssets}
                          />

                          <button
                            type="button"
                            onClick={handleStartDirectUrlTranscription}
                            disabled={!directAudioUrl.trim() || isPending}
                            className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-bold tracking-wider text-white uppercase shadow-sm transition-all focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-hidden ${
                              !directAudioUrl.trim()
                                ? "cursor-not-allowed bg-slate-300 text-slate-500 dark:bg-slate-700 dark:text-slate-400"
                                : "cursor-pointer bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99]"
                            }`}
                          >
                            <Sparkles className="h-3.5 w-3.5" /> Initialize Remote URL Transcription
                          </button>
                        </div>
                      ) : (
                        /* Standard File Upload Tab */
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            {/* Step 1: File selection */}
                            <div className="space-y-2">
                              <label className="text-[10px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                                Step 1: Choose Audio File
                              </label>
                              <div
                                onDragEnter={handleDrag}
                                onDragOver={handleDrag}
                                onDragLeave={handleDrag}
                                onDrop={handleDrop}
                                onClick={() => fileInputRef.current?.click()}
                                className={`flex min-h-[140px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-5 text-center transition-all focus-visible:ring-2 focus-visible:outline-hidden ${activeAccent.focusRing} ${
                                  dragActive
                                    ? activeAccent.dropzoneDragActive
                                    : file
                                      ? "border-emerald-500 bg-emerald-50/10 hover:border-emerald-600 dark:bg-emerald-950/20"
                                      : activeAccent.dropzoneHoverBorder
                                }`}
                              >
                                <input
                                  ref={fileInputRef}
                                  type="file"
                                  accept="audio/*"
                                  onChange={handleFileSelect}
                                  className="hidden"
                                />

                                {file ? (
                                  <div className="flex flex-col items-center space-y-1.5">
                                    <FileAudio className="h-8 w-8 animate-pulse text-emerald-600 dark:text-emerald-400" />
                                    <div className="max-w-[200px]">
                                      <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                                        {file.name}
                                      </p>
                                      <p className="font-mono text-[9px] text-slate-400 dark:text-slate-500">
                                        {(file.size / (1024 * 1024)).toFixed(1)} MB
                                      </p>
                                    </div>
                                    <span className="inline-block rounded-full border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                      Selected
                                    </span>
                                  </div>
                                ) : (
                                  <div className="flex flex-col items-center space-y-2">
                                    <UploadCloud className={`h-6 w-6 ${activeAccent.icon}`} />
                                    <div>
                                      <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                                        Drag & drop podcast audio
                                      </p>
                                      <p className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">
                                        MP3, WAV, M4A, OGG, FLAC (max {maxUploadSizeMB}MB)
                                      </p>
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* Client-side Audio Optimization Box */}
                              <div className="mt-2.5 space-y-3 rounded-xl border border-slate-200/60 bg-slate-50 p-3.5 dark:border-slate-700/60 dark:bg-slate-800/60">
                                <div className="flex items-start gap-2.5">
                                  <input
                                    type="checkbox"
                                    id="optimize-audio-checkbox"
                                    checked={optimizeAudio}
                                    onChange={(e) => setOptimizeAudio(e.target.checked)}
                                    className={`mt-0.5 h-3.5 w-3.5 cursor-pointer rounded border-slate-300 dark:border-slate-600 ${activeAccent.checkbox}`}
                                  />
                                  <div className="space-y-0.5">
                                    <label
                                      htmlFor="optimize-audio-checkbox"
                                      className="flex cursor-pointer items-center gap-1.5 text-[10px] font-bold text-slate-700 dark:text-slate-200"
                                    >
                                      Optimize & Compress Audio{" "}
                                      <span
                                        className={`rounded border px-1.5 py-0.5 font-mono text-[8px] font-extrabold tracking-wider uppercase ${activeAccent.softBadge}`}
                                      >
                                        Recommended
                                      </span>
                                    </label>
                                    <p className="text-[9px] leading-normal text-slate-500 dark:text-slate-400">
                                      Resamples and downmixes audio locally before upload to stay
                                      under network limits and ensure lightning-fast transfers.
                                    </p>
                                  </div>
                                </div>

                                {optimizeAudio && (
                                  <div className="mt-2 space-y-2 border-t border-slate-200/60 pt-1.5 pl-6 dark:border-slate-700/60">
                                    <label className="text-[9px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                                      Compression Profile
                                    </label>
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setAudioOptimizationProfile("auto")}
                                        className={`cursor-pointer rounded-md border px-2 py-1 text-center text-[9px] font-medium transition-all ${
                                          audioOptimizationProfile === "auto"
                                            ? activeAccent.chipSelected
                                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700/50"
                                        }`}
                                      >
                                        Auto Smart Limit (Safe)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setAudioOptimizationProfile("high")}
                                        className={`cursor-pointer rounded-md border px-2 py-1 text-center text-[9px] font-medium transition-all ${
                                          audioOptimizationProfile === "high"
                                            ? activeAccent.chipSelected
                                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700/50"
                                        }`}
                                      >
                                        High Quality (16kHz, 16-bit)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setAudioOptimizationProfile("standard")}
                                        className={`cursor-pointer rounded-md border px-2 py-1 text-center text-[9px] font-medium transition-all ${
                                          audioOptimizationProfile === "standard"
                                            ? activeAccent.chipSelected
                                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700/50"
                                        }`}
                                      >
                                        Balanced (12kHz, 16-bit)
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setAudioOptimizationProfile("compact")}
                                        className={`cursor-pointer rounded-md border px-2 py-1 text-center text-[9px] font-medium transition-all ${
                                          audioOptimizationProfile === "compact"
                                            ? activeAccent.chipSelected
                                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700/50"
                                        }`}
                                      >
                                        Voice Compact (8kHz, 8-bit)
                                      </button>
                                    </div>
                                    <p className="text-[8px] text-slate-400 italic dark:text-slate-500">
                                      {audioOptimizationProfile === "auto" &&
                                        "Automatically shrinks large/long files to stay safely under the 25MB container network limit."}
                                      {audioOptimizationProfile === "high" &&
                                        "Uses high-fidelity 16kHz sample rate with 16-bit resolution. Great for short podcasts."}
                                      {audioOptimizationProfile === "standard" &&
                                        "Optimized 12kHz, 16-bit mono profile. Cuts file size in half with great speech legibility."}
                                      {audioOptimizationProfile === "compact" &&
                                        "8kHz, 8-bit ultra-light mono profile. Shrinks even massive 2-hour podcasts down to ~15-20MB!"}
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Step 2: Formats Selector & Glossary */}
                            <div className="flex flex-col justify-between space-y-4">
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                                  Step 2: Formatting Workflow
                                </label>

                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                  <button
                                    type="button"
                                    onClick={() => setPromptStyle("clean")}
                                    className={`cursor-pointer rounded-lg border p-2.5 text-left transition-all focus-visible:ring-2 focus-visible:outline-hidden ${activeAccent.focusRing} ${
                                      promptStyle === "clean"
                                        ? activeAccent.cardSelected
                                        : "dark:hover:bg-slate-750 border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                                    }`}
                                  >
                                    <FileText
                                      className={`mb-1 h-4.5 w-4.5 ${promptStyle === "clean" ? activeAccent.icon : "text-slate-400 dark:text-slate-500"}`}
                                    />
                                    <div className="text-[10px] font-bold text-slate-800 dark:text-slate-100">
                                      Clean
                                    </div>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setPromptStyle("timestamped")}
                                    className={`cursor-pointer rounded-lg border p-2.5 text-left transition-all focus-visible:ring-2 focus-visible:outline-hidden ${activeAccent.focusRing} ${
                                      promptStyle === "timestamped"
                                        ? activeAccent.cardSelected
                                        : "dark:hover:bg-slate-750 border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                                    }`}
                                  >
                                    <Clock
                                      className={`mb-1 h-4.5 w-4.5 ${promptStyle === "timestamped" ? activeAccent.icon : "text-slate-400 dark:text-slate-500"}`}
                                    />
                                    <div className="text-[10px] font-bold text-slate-800 dark:text-slate-100">
                                      Timestamps
                                    </div>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setPromptStyle("verbatim")}
                                    className={`cursor-pointer rounded-lg border p-2.5 text-left transition-all focus-visible:ring-2 focus-visible:outline-hidden ${activeAccent.focusRing} ${
                                      promptStyle === "verbatim"
                                        ? activeAccent.cardSelected
                                        : "dark:hover:bg-slate-750 border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                                    }`}
                                  >
                                    <User
                                      className={`mb-1 h-4.5 w-4.5 ${promptStyle === "verbatim" ? activeAccent.icon : "text-slate-400 dark:text-slate-500"}`}
                                    />
                                    <div className="text-[10px] font-bold text-slate-800 dark:text-slate-100">
                                      Speakers
                                    </div>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setPromptStyle("combined")}
                                    className={`cursor-pointer rounded-lg border p-2.5 text-left transition-all focus-visible:ring-2 focus-visible:outline-hidden ${activeAccent.focusRing} ${
                                      promptStyle === "combined"
                                        ? activeAccent.cardSelected
                                        : "dark:hover:bg-slate-750 border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
                                    }`}
                                    title="Combines Speaker tags, precise Timestamps, and fully cleaned text"
                                  >
                                    <Layers
                                      className={`mb-1 h-4.5 w-4.5 ${promptStyle === "combined" ? activeAccent.icon : "text-slate-400 dark:text-slate-500"}`}
                                    />
                                    <div className="text-[10px] font-bold text-slate-800 dark:text-slate-100">
                                      Combined
                                    </div>
                                  </button>
                                </div>
                              </div>

                              {/* Custom Domain Glossary */}
                              <GlossaryInput value={glossary} onChange={setGlossary} />

                              <button
                                type="button"
                                onClick={() =>
                                  setPromptStyle(promptStyle === "custom" ? "clean" : "custom")
                                }
                                className={`inline-flex cursor-pointer items-center gap-1 text-left text-[10px] font-bold hover:underline ${
                                  promptStyle === "custom"
                                    ? activeAccent.accentText
                                    : "text-slate-400 dark:text-slate-500"
                                }`}
                              >
                                <Sparkles className="h-3 w-3" />
                                {promptStyle === "custom"
                                  ? "Disable Custom Prompt"
                                  : "Use Custom Transcription Prompt"}
                              </button>
                            </div>
                          </div>

                          {/* Custom Prompt Expanded */}
                          {promptStyle === "custom" && (
                            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                              <label className="text-[9px] font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                                Enter Custom Transcription Prompt
                              </label>
                              <textarea
                                value={customPrompt}
                                onChange={(e) => setCustomPrompt(e.target.value)}
                                placeholder="Example: Transcribe only the first 5 minutes, correct names, and output paragraphs in English."
                                className={`h-14 w-full rounded-md border border-slate-200 bg-white p-2 text-xs leading-normal text-slate-800 placeholder-slate-400 outline-none focus:ring-1 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500 ${activeAccent.focusRing}`}
                              />
                            </div>
                          )}

                          {/* Pre-Transcription Auto-Generate Insights Toggles */}
                          <AutoAssetsSelector
                            selected={autoGenerateAssets}
                            serverDefaults={serverDefaultAutoAssets}
                            isCustomOverride={hasCustomAutoAssetsOverride}
                            onChange={handleAutoGenerateAssetsChange}
                            onResetToDefaults={handleResetAutoGenerateAssets}
                          />

                          {/* Submit Trigger */}
                          <button
                            type="button"
                            onClick={handleStartTranscription}
                            disabled={!file || isPending}
                            className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-bold tracking-wider uppercase shadow-sm transition-all focus-visible:ring-2 focus-visible:outline-hidden ${
                              !file
                                ? "cursor-not-allowed bg-slate-300 text-slate-500 dark:bg-slate-700 dark:text-slate-400"
                                : `cursor-pointer active:scale-[0.99] ${activeAccent.ctaButton}`
                            }`}
                          >
                            <Sparkles className="h-3.5 w-3.5" /> Initialize Transcription Workflow
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ACTIVE/SAMPLE QUEUE LIST */}
                  <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <div className="hidden grid-cols-12 border-b border-slate-200 bg-slate-50 p-3 text-[10px] font-bold tracking-wider text-slate-500 uppercase sm:grid dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-400">
                      <div className="col-span-6 pl-2">Filename & Metadata</div>
                      <div className="col-span-1">Duration</div>
                      <div className="col-span-2">Status</div>
                      <div className="col-span-3 pl-2">Actions</div>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {jobsList.length === 0 ? (
                        <div className="p-8 text-center text-xs text-slate-400 dark:text-slate-500">
                          No transcription jobs found. Start by uploading an audio file above.
                        </div>
                      ) : (
                        jobsList.map((item) => {
                          const isSelected = job?.id === item.id;
                          const itemTier = resolveModelAccent(item.modelUsed);
                          const itemAccent = MODEL_ACCENT_THEMES[itemTier];
                          const isPreviewed = selectedPreviewId
                            ? selectedPreviewId === item.id
                            : latestCompletedJob?.id === item.id;
                          const isSelectableForPreview =
                            item.status === "completed" ||
                            item.status === "archived" ||
                            item.status === "generating_assets" ||
                            item.status === "failed";
                          return (
                            <div
                              key={item.id}
                              onClick={() => {
                                if (isSelectableForPreview) {
                                  setSelectedPreviewId(item.id);
                                }
                              }}
                              className={`border-l-2 p-3 transition-all ${
                                isSelected
                                  ? itemAccent.queueRowSelected
                                  : isPreviewed
                                    ? "border-slate-400 bg-slate-100/80 shadow-sm dark:border-slate-600 dark:bg-slate-800/80"
                                    : "border-transparent hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                              } ${isSelectableForPreview ? "cursor-pointer" : ""}`}
                            >
                              {/* Desktop row view */}
                              <div className="hidden grid-cols-12 items-center sm:grid">
                                <div className="col-span-6 flex min-w-0 items-center gap-3">
                                  <div
                                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded font-mono text-[10px] font-bold ${
                                      item.status === "completed"
                                        ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                                        : item.status === "failed"
                                          ? "bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400"
                                          : item.status === "archived"
                                            ? "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500"
                                            : itemAccent.reviewIconBox
                                    }`}
                                  >
                                    {item.filename.split(".").pop()?.toUpperCase().slice(0, 4) ||
                                      "AUD"}
                                  </div>
                                  <div className="truncate pr-2">
                                    <div
                                      className="truncate text-xs font-bold text-slate-800 dark:text-slate-100"
                                      title={item.filename}
                                    >
                                      {item.filename}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-slate-400 dark:text-slate-500">
                                      <span>
                                        {new Date(item.createdAt).toLocaleDateString()}{" "}
                                        {new Date(item.createdAt).toLocaleTimeString([], {
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        })}
                                      </span>
                                      <span>•</span>
                                      <span>{(item.fileSize / (1024 * 1024)).toFixed(1)}MB</span>
                                      {item.modelUsed && (
                                        <>
                                          <span>•</span>
                                          <span
                                            className={`py-0.2 rounded border px-1.5 text-[8px] font-semibold tracking-wide uppercase ${
                                              itemTier === "standard"
                                                ? "border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
                                                : itemAccent.badge
                                            }`}
                                          >
                                            {item.modelUsed}
                                          </span>
                                        </>
                                      )}
                                    </div>

                                    {/* Available hub assets status indicators */}
                                    {(item.summary ||
                                      item.key_takeaways ||
                                      item.chapters ||
                                      item.social_media ||
                                      item.deep_synthesis) && (
                                      <div className="mt-1.5 flex items-center gap-1.5 select-none">
                                        <span className="text-[8px] font-extrabold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                                          Available Assets:
                                        </span>
                                        <div className="flex items-center gap-1">
                                          {item.summary && (
                                            <span
                                              className="flex items-center rounded border border-blue-100 bg-blue-50 p-0.5 text-blue-600 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-400"
                                              title="Summary Available"
                                            >
                                              <FileText className="h-2.5 w-2.5" />
                                            </span>
                                          )}
                                          {item.key_takeaways && (
                                            <span
                                              className="flex items-center rounded border border-emerald-100 bg-emerald-50 p-0.5 text-emerald-600 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400"
                                              title="Takeaways Available"
                                            >
                                              <CheckCircle2 className="h-2.5 w-2.5" />
                                            </span>
                                          )}
                                          {item.chapters && (
                                            <span
                                              className="flex items-center rounded border border-amber-100 bg-amber-50 p-0.5 text-amber-600 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-400"
                                              title="Chapters Available"
                                            >
                                              <Clock className="h-2.5 w-2.5" />
                                            </span>
                                          )}
                                          {item.social_media && (
                                            <span
                                              className="flex items-center rounded border border-sky-100 bg-sky-50 p-0.5 text-sky-600 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-400"
                                              title="Social Share Available"
                                            >
                                              <Share2 className="h-2.5 w-2.5" />
                                            </span>
                                          )}
                                          {item.deep_synthesis && (
                                            <span
                                              className={`flex items-center rounded border p-0.5 ${
                                                resolveModelAccent(item.deep_synthesis_model) ===
                                                "neon"
                                                  ? NEON_THEME_TOKENS.miniIcon
                                                  : FRONTIER_THEME_TOKENS.miniIcon
                                              }`}
                                              title="Frontier Deep Synthesis Available"
                                            >
                                              <Sparkles className="h-2.5 w-2.5" />
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="col-span-1 font-mono text-xs text-slate-600 dark:text-slate-400">
                                  {item.duration || "--:--"}
                                </div>
                                <div className="col-span-2">
                                  {item.status === "completed" && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] font-bold tracking-wide text-emerald-700 uppercase dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                      Ready
                                    </span>
                                  )}
                                  {item.status === "archived" && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[9px] font-bold tracking-wide text-slate-500 uppercase dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                                      Archived
                                    </span>
                                  )}
                                  {item.status === "failed" && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[9px] font-bold tracking-wide text-red-700 uppercase dark:border-red-800 dark:bg-red-950/60 dark:text-red-300">
                                      Failed
                                    </span>
                                  )}
                                  {(item.status === "uploading" ||
                                    item.status === "processing_audio" ||
                                    item.status === "transcribing" ||
                                    item.status === "generating_assets") && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[9px] font-bold tracking-wide text-amber-700 uppercase dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500"></span>{" "}
                                      {item.status === "processing_audio"
                                        ? "encoding"
                                        : item.status === "generating_assets"
                                          ? `assets ${item.autoAssetsProgress?.completed?.length ?? 0}/${item.autoAssetsProgress?.total ?? item.autoGenerateAssets?.length ?? 0}`
                                          : item.status}
                                    </span>
                                  )}
                                </div>
                                <div className="col-span-3 flex items-center justify-end gap-2 pr-1">
                                  {deletingJobId === item.id ? (
                                    <div className="ml-auto flex items-center gap-1.5">
                                      <span className="mr-1 text-[9px] font-bold text-red-500 uppercase">
                                        Delete?
                                      </span>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          confirmDeleteJob(item.id);
                                        }}
                                        className="cursor-pointer rounded bg-red-600 px-2 py-0.5 text-[9px] font-bold text-white shadow-sm transition-colors hover:bg-red-700 focus-visible:ring-1 focus-visible:ring-red-500"
                                      >
                                        Yes
                                      </button>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setDeletingJobId(null);
                                        }}
                                        className="cursor-pointer rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-600 shadow-sm transition-colors hover:bg-slate-200 focus-visible:ring-1 focus-visible:ring-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                                      >
                                        No
                                      </button>
                                    </div>
                                  ) : (
                                    <>
                                      {(item.status === "completed" ||
                                        item.status === "archived" ||
                                        item.status === "generating_assets") && (
                                        <>
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleSelectJob(item.id);
                                            }}
                                            className="flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-bold text-slate-700 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:ring-1 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-700"
                                          >
                                            Review
                                          </button>
                                          {item.status !== "generating_assets" && (
                                            <button
                                              onClick={(e) => handleToggleArchive(item.id, e)}
                                              className="flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[9px] font-bold text-slate-600 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:ring-1 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-700"
                                              title={
                                                item.status === "archived" ? "Unarchive" : "Archive"
                                              }
                                            >
                                              <Archive className="h-3 w-3 text-slate-400 dark:text-slate-500" />
                                              {item.status === "archived" ? "Restore" : "Archive"}
                                            </button>
                                          )}
                                        </>
                                      )}

                                      {item.status === "failed" && (
                                        <span className="text-[9px] font-bold tracking-wide text-red-500 uppercase">
                                          Error
                                        </span>
                                      )}

                                      {(item.status === "uploading" ||
                                        item.status === "processing_audio" ||
                                        item.status === "transcribing") && (
                                        <div className="animate-pulse font-mono text-[10px] font-bold text-blue-600 dark:text-blue-400">
                                          {item.progress}%
                                        </div>
                                      )}

                                      <button
                                        onClick={(e) => handleDeleteJob(item.id, e)}
                                        className="ml-auto cursor-pointer rounded p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:ring-1 focus-visible:ring-red-500 dark:hover:bg-red-950/40"
                                        title="Delete Job"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>

                              {/* Mobile card view */}
                              <div className="flex flex-col gap-2.5 sm:hidden">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    <div
                                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded font-mono text-[9px] font-bold ${
                                        item.status === "completed"
                                          ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                                          : item.status === "failed"
                                            ? "bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400"
                                            : item.status === "archived"
                                              ? "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500"
                                              : "bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400"
                                      }`}
                                    >
                                      {item.filename.split(".").pop()?.toUpperCase().slice(0, 4) ||
                                        "AUD"}
                                    </div>
                                    <div className="min-w-0">
                                      <div
                                        className="truncate text-xs font-bold text-slate-800 dark:text-slate-100"
                                        title={item.filename}
                                      >
                                        {item.filename}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1 font-mono text-[10px] text-slate-400 dark:text-slate-500">
                                        <span>{(item.fileSize / (1024 * 1024)).toFixed(1)}MB</span>
                                        <span>•</span>
                                        <span>{item.duration || "--:--"}</span>
                                      </div>
                                    </div>
                                  </div>
                                  <div className="shrink-0">
                                    {item.status === "completed" && (
                                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] font-bold tracking-wide text-emerald-700 uppercase dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                        Ready
                                      </span>
                                    )}
                                    {item.status === "archived" && (
                                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[9px] font-bold tracking-wide text-slate-500 uppercase dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                                        Archived
                                      </span>
                                    )}
                                    {item.status === "failed" && (
                                      <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[9px] font-bold tracking-wide text-red-700 uppercase dark:border-red-800 dark:bg-red-950/60 dark:text-red-300">
                                        Failed
                                      </span>
                                    )}
                                    {(item.status === "uploading" ||
                                      item.status === "processing_audio" ||
                                      item.status === "transcribing" ||
                                      item.status === "generating_assets") && (
                                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[9px] font-bold tracking-wide text-amber-700 uppercase dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500"></span>{" "}
                                        {item.status === "generating_assets"
                                          ? `Assets ${item.autoAssetsProgress?.completed?.length ?? 0}/${item.autoAssetsProgress?.total ?? item.autoGenerateAssets?.length ?? 0}`
                                          : `${item.progress}%`}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Available assets icons on mobile */}
                                {(item.summary ||
                                  item.key_takeaways ||
                                  item.chapters ||
                                  item.social_media ||
                                  item.deep_synthesis) && (
                                  <div className="flex items-center gap-1.5 rounded border border-slate-100 bg-slate-50 p-1.5 select-none dark:border-slate-800 dark:bg-slate-800/60">
                                    <span className="text-[8px] font-extrabold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                                      Assets:
                                    </span>
                                    <div className="flex items-center gap-1">
                                      {item.summary && (
                                        <span
                                          className="flex items-center rounded border border-blue-100 bg-blue-50 p-0.5 text-blue-600 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-400"
                                          title="Summary Available"
                                        >
                                          <FileText className="h-2.5 w-2.5" />
                                        </span>
                                      )}
                                      {item.key_takeaways && (
                                        <span
                                          className="flex items-center rounded border border-emerald-100 bg-emerald-50 p-0.5 text-emerald-600 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400"
                                          title="Takeaways Available"
                                        >
                                          <CheckCircle2 className="h-2.5 w-2.5" />
                                        </span>
                                      )}
                                      {item.chapters && (
                                        <span
                                          className="flex items-center rounded border border-amber-100 bg-amber-50 p-0.5 text-amber-600 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-400"
                                          title="Chapters Available"
                                        >
                                          <Clock className="h-2.5 w-2.5" />
                                        </span>
                                      )}
                                      {item.social_media && (
                                        <span
                                          className="flex items-center rounded border border-sky-100 bg-sky-50 p-0.5 text-sky-600 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-400"
                                          title="Social Share Available"
                                        >
                                          <Share2 className="h-2.5 w-2.5" />
                                        </span>
                                      )}
                                      {item.deep_synthesis && (
                                        <span
                                          className={`flex items-center rounded border p-0.5 ${
                                            resolveModelAccent(item.deep_synthesis_model) === "neon"
                                              ? NEON_THEME_TOKENS.miniIcon
                                              : FRONTIER_THEME_TOKENS.miniIcon
                                          }`}
                                          title="Frontier Deep Synthesis Available"
                                        >
                                          <Sparkles className="h-2.5 w-2.5" />
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* Mobile card actions */}
                                <div className="flex items-center justify-between border-t border-slate-100 pt-1 dark:border-slate-800">
                                  <span className="font-mono text-[9px] text-slate-400 dark:text-slate-500">
                                    {new Date(item.createdAt).toLocaleDateString()}
                                  </span>

                                  <div className="flex items-center gap-1.5">
                                    {deletingJobId === item.id ? (
                                      <div className="flex items-center gap-1.5">
                                        <span className="mr-1 text-[9px] font-bold text-red-500 uppercase">
                                          Delete?
                                        </span>
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            confirmDeleteJob(item.id);
                                          }}
                                          className="cursor-pointer rounded bg-red-600 px-2 py-1 text-[9px] font-bold text-white shadow-sm hover:bg-red-700 focus-visible:ring-1 focus-visible:ring-red-500"
                                        >
                                          Yes
                                        </button>
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setDeletingJobId(null);
                                          }}
                                          className="cursor-pointer rounded border border-slate-200 bg-slate-100 px-2 py-1 text-[9px] font-bold text-slate-600 focus-visible:ring-1 focus-visible:ring-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                        >
                                          No
                                        </button>
                                      </div>
                                    ) : (
                                      <>
                                        {(item.status === "completed" ||
                                          item.status === "archived" ||
                                          item.status === "generating_assets") && (
                                          <>
                                            <button
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleSelectJob(item.id);
                                              }}
                                              className={`flex cursor-pointer items-center gap-1 rounded px-3 py-1 text-[10px] font-bold shadow-sm transition-colors focus-visible:ring-1 ${itemAccent.ctaButton}`}
                                            >
                                              Review
                                            </button>
                                            {item.status !== "generating_assets" && (
                                              <button
                                                onClick={(e) => handleToggleArchive(item.id, e)}
                                                className="cursor-pointer rounded border border-slate-200 bg-slate-100 p-1 text-slate-500 transition-colors hover:text-slate-700 focus-visible:ring-1 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                                                title={
                                                  item.status === "archived"
                                                    ? "Unarchive"
                                                    : "Archive"
                                                }
                                              >
                                                <Archive className="h-3.5 w-3.5" />
                                              </button>
                                            )}
                                          </>
                                        )}
                                        <button
                                          onClick={(e) => handleDeleteJob(item.id, e)}
                                          className="cursor-pointer rounded p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:ring-1 focus-visible:ring-red-500 dark:hover:bg-red-950/40"
                                          title="Delete Job"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Panel: Side Panel Stats & Template Info (col-span-4) */}
                <div
                  className={`col-span-12 flex-col gap-4 sm:gap-6 lg:relative lg:col-span-4 lg:min-h-[480px] ${
                    mobileDashboardTab === "preview" ? "flex" : "hidden lg:flex"
                  }`}
                >
                  {/* Workflow stats - Backlog / Mocked
                  <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                    <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-4">Workflow Summary</h3>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <div className="text-xl font-extrabold text-slate-800">1,402</div>
                        <div className="text-[9px] text-slate-400 font-bold uppercase tracking-tight">Mins Transcribed</div>
                      </div>
                      <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <div className="text-xl font-extrabold text-slate-800">98.4%</div>
                        <div className="text-[9px] text-slate-400 font-bold uppercase tracking-tight">Avg. Confidence</div>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="text-slate-500">Automatic Export</span>
                        <span className="text-blue-600 font-bold">Notion API</span>
                      </div>
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="text-slate-500">Model Engine</span>
                        <span className="text-slate-800 font-bold font-mono">Gemini 3.5 Flash</span>
                      </div>
                    </div>
                  </div>
                  */}

                  {/* Dark Immersive Preview Panel */}
                  <div className="flex flex-1 flex-col justify-between rounded-xl border border-slate-800 bg-[#0F172A] p-5 text-white shadow-lg lg:absolute lg:inset-0">
                    <div className="flex min-h-0 flex-1 flex-col">
                      <h3 className="mb-1 flex shrink-0 items-center justify-between text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                        <span>Quick Preview</span>
                        {previewJob && (
                          <div className="flex items-center gap-1.5">
                            {previewJob.duration && previewJob.duration !== "--:--" && (
                              <span className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-[8px] text-slate-300">
                                {previewJob.duration}
                              </span>
                            )}
                            <span
                              className={`max-w-[150px] shrink-0 truncate rounded border px-1.5 py-0.5 font-mono text-[8px] normal-case ${MODEL_ACCENT_THEMES[resolveModelAccent(previewJob.modelUsed)].darkPreviewBadge}`}
                              title={previewJob.filename}
                            >
                              Active: {previewJob.filename}
                            </span>
                          </div>
                        )}
                      </h3>

                      <div className="mt-4 max-h-[450px] min-h-0 flex-1 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent space-y-4 overflow-y-auto pr-2 lg:max-h-none">
                        {!previewJob ? (
                          <div className="p-8 text-center font-sans text-slate-400">
                            <FileAudio className="mx-auto mb-3 h-8 w-8 text-slate-600" />
                            <div className="mb-1 text-xs font-bold tracking-wider text-slate-300 uppercase">
                              No Active Preview
                            </div>
                            <p className="mx-auto max-w-xs text-[11px] leading-relaxed text-slate-400">
                              Upload an audio file or select a completed transcription job to view
                              its live transcript preview.
                            </p>
                          </div>
                        ) : previewJob.status === "failed" ? (
                          <div className="rounded-lg border border-red-900/40 bg-red-950/30 p-4 text-red-400">
                            <div className="mb-1.5 flex items-center gap-2 text-xs font-bold tracking-wider uppercase">
                              <AlertCircle className="h-4 w-4 shrink-0" />
                              <span>Pipeline Error</span>
                            </div>
                            <p className="mb-3 text-[11px] leading-relaxed text-slate-300">
                              {previewJob.error ||
                                "The transcription pipeline failed for this audio track. Please check model capacity or API configuration."}
                            </p>

                            {(previewJob.error?.toLowerCase().includes("high demand") ||
                              previewJob.error?.toLowerCase().includes("busy") ||
                              previewJob.error?.toLowerCase().includes("503") ||
                              previewJob.error?.toLowerCase().includes("quota") ||
                              previewJob.error?.toLowerCase().includes("rate limit")) && (
                              <div className="mb-3 flex items-center gap-1.5 rounded border border-amber-500/20 bg-amber-500/10 p-2 text-[11px] text-amber-300">
                                <Clock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                                <span>
                                  High demand across AI endpoints. Standoff delays and fallbacks
                                  were attempted. Please wait a moment and retry.
                                </span>
                              </div>
                            )}

                            <div className="flex flex-wrap items-center gap-2">
                              {previewJob.hasAudioFile && (
                                <button
                                  type="button"
                                  onClick={() => handleRetranscribe(previewJob.id, promptStyle)}
                                  className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-600/30 px-3 py-1.5 text-xs font-bold tracking-wider text-emerald-300 uppercase transition-colors hover:bg-emerald-600/50"
                                >
                                  <RotateCcw className="h-3.5 w-3.5 text-emerald-400" />
                                  Try Again
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={openApiSetupGuide}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-blue-500/40 bg-blue-600/30 px-3 py-1.5 text-xs font-bold tracking-wider text-blue-300 uppercase transition-colors hover:bg-blue-600/50"
                              >
                                <Key className="h-3.5 w-3.5 text-blue-400" />
                                Google Cloud & API Setup Guide
                              </button>
                            </div>
                          </div>
                        ) : (
                          parsedLines.map((line, idx) => (
                            <div
                              key={idx}
                              className={idx === 1 ? "border-l-2 border-slate-700 pl-4" : ""}
                            >
                              <div
                                className={`mb-1 font-mono text-[9px] font-bold ${line.speakerColorClass}`}
                              >
                                {line.header}
                              </div>
                              <p
                                className="line-clamp-3 text-[11px] leading-relaxed text-slate-300"
                                title={line.text}
                              >
                                {line.text}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {previewJob && previewJob.status !== "failed" && (
                      <div className="mt-5 shrink-0 border-t border-slate-800/80 pt-4">
                        <button
                          onClick={() => {
                            if (previewJob.id === "sample-sarah") {
                              handleReviewSample("sample-sarah");
                            } else {
                              handleSelectJob(previewJob.id);
                            }
                          }}
                          className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2.5 text-[10px] font-bold tracking-wider uppercase shadow-md transition-all hover:shadow-lg active:scale-[0.98] ${MODEL_ACCENT_THEMES[resolveModelAccent(previewJob.modelUsed)].ctaButton}`}
                        >
                          Review Full Transcript
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer / Status Bar */}
        <footer className="flex h-10 shrink-0 items-center justify-between border-t border-slate-200 bg-white px-3 text-xs text-slate-500 transition-colors select-none sm:px-6 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500"></span>
              <span className="xs:inline hidden">ScribeNode Active Engine</span>
              <span className="xs:hidden font-mono text-[10px]">Active</span>
            </div>
          </div>
          <button
            onClick={() => setShowAboutModal(true)}
            className="group flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200/80 bg-slate-100/80 px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition-all hover:bg-blue-50/80 hover:text-blue-600 sm:gap-2 sm:px-3 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-blue-400"
          >
            <Sparkles className="h-3.5 w-3.5 text-blue-500 transition-transform group-hover:scale-110" />
            <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100">
              v1.9.0
            </span>
            <span className="xs:inline hidden border-l border-slate-200 pl-1.5 text-[10px] font-normal text-slate-400 sm:pl-2 dark:border-slate-700 dark:text-slate-500">
              About & Release Notes
            </span>
          </button>
        </footer>

        {/* About, Setup Guide & Release Notes Modal */}
        <AboutReleaseNotesModal
          isOpen={showAboutModal}
          onClose={() => setShowAboutModal(false)}
          initialTab={aboutModalTab}
          modelStatus={modelStatus}
          onOpenBackupRestoreModal={openBackupRestoreModal}
        />

        {/* Speaker Rename Modal */}
        <SpeakerRenameModal
          isOpen={showRenameModal}
          onClose={() => setShowRenameModal(false)}
          detectedSpeakers={detectedSpeakers}
          onRename={handleRenameSpeaker}
        />

        {/* Homelab Full Backup & Restore Modal */}
        <BackupRestoreModal
          isOpen={showBackupModal}
          onClose={() => setShowBackupModal(false)}
          onRestoreSuccess={() => {
            fetchJobsList();
          }}
        />
      </main>
    </div>
  );
}
