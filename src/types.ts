export type JobStatus =
  | "uploading"
  | "processing_audio"
  | "transcribing"
  | "generating_assets"
  | "completed"
  | "failed"
  | "archived";

export type PromptStyle = "clean" | "timestamped" | "verbatim" | "custom" | "combined";

export type AnalysisMode =
  | "summary"
  | "key_takeaways"
  | "chapters"
  | "social_media"
  | "deep_synthesis";

export type ThemeMode = "light" | "dark" | "system";

export interface AutoAssetsProgress {
  current?: AnalysisMode;
  completed: AnalysisMode[];
  failed: Partial<Record<AnalysisMode, string>>;
  total: number;
}

export interface TranscribeJob {
  id: string;
  filename: string;
  fileSize: number;
  status: JobStatus;
  progress: number;
  error?: string;
  transcript?: string;
  createdAt: number;
  duration?: string;
  modelUsed?: string;
  summary?: string;
  key_takeaways?: string;
  chapters?: string;
  social_media?: string;
  deep_synthesis?: string;
  deep_synthesis_model?: string;
  autoGenerateAssets?: AnalysisMode[];
  autoAssetsProgress?: AutoAssetsProgress;
  localFilePath?: string;
  mimeType?: string;
  hasAudioFile?: boolean;
  glossary?: string;
  customVocabulary?: string[];
  sourceType?: "upload" | "rss" | "url";
  sourceUrl?: string;
  feedTitle?: string;
  episodeTitle?: string;
}

export interface RssEpisode {
  id: string;
  title: string;
  description?: string;
  pubDate?: string;
  duration?: string;
  audioUrl: string;
  fileSize?: number;
  artworkUrl?: string;
}

export interface RssFeedInfo {
  title: string;
  description?: string;
  link?: string;
  artworkUrl?: string;
  episodes: RssEpisode[];
}

export interface AnalysisResults {
  summary?: string;
  key_takeaways?: string;
  chapters?: string;
  social_media?: string;
  deep_synthesis?: string;
}

export type ModelErrorCategory =
  | "high_demand"
  | "rate_limit"
  | "config_error"
  | "auth_error"
  | "timeout"
  | "not_found"
  | "duration_limit"
  | "empty_response"
  | "continuation"
  | "general";

export interface ModelErrorDetails {
  rawError?: string;
  friendlyMessage: string;
  shortBadge: string;
  category: ModelErrorCategory;
  timestamp: number;
}

export interface AvailableModelItem {
  name: string;
  rawName: string;
  displayName: string;
  supportedActions: string[];
  isConfiguredInCascade: boolean;
  isFrontier?: boolean;
  isDedicatedSpeech?: boolean;
}

export interface ModelStatusInfo {
  primaryModel: string;
  activeModel: string;
  fallbackModels: string[];
  status: "optimal" | "fallback_active" | "degraded";
  lastUsedModel?: string;
  lastFallbackReason?: string;
  lastTestedTimestamp?: number;
  modelErrors?: Record<string, ModelErrorDetails>;
  isCustomSelection?: boolean;
  isFrontierSelection?: boolean;
  isDedicatedSpeechSelection?: boolean;
  availableLiveModels?: AvailableModelItem[];
  liveModelsVerifiedAt?: number;
}

export interface BackupFileInfo {
  filename: string;
  sizeBytes: number;
  createdAt: number;
  formattedDate: string;
  jobCount?: number;
  includesAudio?: boolean;
}

export interface BackupManifest {
  formatVersion: number;
  app: string;
  appVersion: string;
  createdAt: string;
  jobCount: number;
  includesAudio: boolean;
  totalAudioSizeBytes: number;
}

export interface RestoreResult {
  success: boolean;
  restoredJobsCount: number;
  restoredAudioCount: number;
  mode: "merge" | "replace";
  warnings: string[];
}
