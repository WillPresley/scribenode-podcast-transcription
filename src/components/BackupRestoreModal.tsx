import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Archive,
  Download,
  Upload,
  RotateCcw,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  X,
  Loader2,
  FileArchive,
  HardDrive,
  RefreshCw,
  FolderArchive,
  Layers,
  Sparkles,
  Info,
} from "lucide-react";
import { BackupFileInfo, RestoreResult } from "../types";

export interface BackupRestoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRestoreSuccess: () => void;
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  isOpen,
  onClose,
  onRestoreSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<"export" | "import" | "stored">("export");
  const [includeAudio, setIncludeAudio] = useState(true);
  const [restoreMode, setRestoreMode] = useState<"merge" | "replace">("merge");
  const [backups, setBackups] = useState<BackupFileInfo[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    action: "delete" | "restore";
    filename: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchBackups = async () => {
    try {
      setLoadingBackups(true);
      const res = await fetch("/api/backups");
      if (res.ok) {
        const data = await res.json();
        setBackups(data.backups || []);
      }
    } catch (err) {
      console.error("Failed to load backups list:", err);
    } finally {
      setLoadingBackups(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchBackups();
      setStatusMessage(null);
      setSelectedFile(null);
    }
  }, [isOpen]);

  const formatFileSize = (bytes: number): string => {
    if (!bytes || bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  const formatDate = (timestampOrIso: number | string): string => {
    try {
      const d = new Date(timestampOrIso);
      return d.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return String(timestampOrIso);
    }
  };

  const triggerBrowserDownload = (filename: string) => {
    const link = document.createElement("a");
    link.href = `/api/backups/${encodeURIComponent(filename)}/download`;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCreateBackup = async () => {
    try {
      setIsProcessing(true);
      setStatusMessage(null);

      const res = await fetch("/api/backups/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ includeAudio }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create backup.");
      }

      setStatusMessage({
        type: "success",
        text: `Backup '${data.backup.filename}' created (${formatFileSize(data.backup.sizeBytes)}). Download starting...`,
      });

      // Automatically trigger browser download
      triggerBrowserDownload(data.backup.filename);

      // Refresh stored backups list
      fetchBackups();
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err.message || "An unexpected error occurred while creating the backup.",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUploadRestore = async () => {
    if (!selectedFile) {
      setStatusMessage({ type: "error", text: "Please select a .zip backup archive first." });
      return;
    }

    try {
      setIsProcessing(true);
      setStatusMessage(null);

      const formData = new FormData();
      formData.append("backup", selectedFile);
      formData.append("mode", restoreMode);

      const res = await fetch("/api/backups/upload-restore", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to restore uploaded backup archive.");
      }

      const result: RestoreResult = data.result;
      setStatusMessage({
        type: "success",
        text: `Restored ${result.restoredJobsCount} jobs and ${result.restoredAudioCount} audio files successfully in ${result.mode} mode!`,
      });

      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      fetchBackups();
      onRestoreSuccess();
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err.message || "Failed to restore backup.",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStoredRestore = async (filename: string) => {
    try {
      setIsProcessing(true);
      setStatusMessage(null);

      const res = await fetch(`/api/backups/${encodeURIComponent(filename)}/restore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: restoreMode }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to restore stored backup.");
      }

      const result: RestoreResult = data.result;
      setStatusMessage({
        type: "success",
        text: `Restored ${result.restoredJobsCount} jobs and ${result.restoredAudioCount} audio files from '${filename}'!`,
      });

      setConfirmDialog(null);
      onRestoreSuccess();
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err.message || "Failed to restore backup archive.",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteBackup = async (filename: string) => {
    try {
      setIsProcessing(true);
      const res = await fetch(`/api/backups/${encodeURIComponent(filename)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete backup.");
      }
      setStatusMessage({
        type: "info",
        text: `Backup '${filename}' deleted from storage.`,
      });
      setConfirmDialog(null);
      fetchBackups();
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err.message || "Failed to delete backup.",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.2 }}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-800 bg-slate-900 p-4 text-white sm:p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-500/40 bg-blue-600/30 text-blue-400">
              <Archive className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight text-white sm:text-lg">
                  Backup & System Restore
                </h2>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                  Homelab / Docker
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Full snapshot export, browser backup, and one-click data restore
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50/80 px-4 pt-2 dark:border-slate-800 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={() => setActiveTab("export")}
            className={`flex cursor-pointer items-center gap-1.5 rounded-t-lg border-x border-t px-3 py-2 text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === "export"
                ? "-mb-[1px] border-slate-200 bg-white text-blue-600 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-blue-400"
                : "border-transparent bg-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200"
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Create & Export</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("import")}
            className={`flex cursor-pointer items-center gap-1.5 rounded-t-lg border-x border-t px-3 py-2 text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === "import"
                ? "-mb-[1px] border-slate-200 bg-white text-blue-600 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-blue-400"
                : "border-transparent bg-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200"
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload & Restore</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("stored");
              fetchBackups();
            }}
            className={`flex cursor-pointer items-center gap-1.5 rounded-t-lg border-x border-t px-3 py-2 text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === "stored"
                ? "-mb-[1px] border-slate-200 bg-white text-blue-600 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-blue-400"
                : "border-transparent bg-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200"
            }`}
          >
            <FolderArchive className="h-3.5 w-3.5" />
            <span>Server Archives ({backups.length})</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="space-y-5 overflow-y-auto p-5 text-xs leading-relaxed text-slate-700 sm:p-6 dark:text-slate-200">
          {/* Status Alert Banner */}
          {statusMessage && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex items-start gap-2.5 rounded-lg border p-3 ${
                statusMessage.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : statusMessage.type === "error"
                    ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
                    : "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300"
              }`}
            >
              {statusMessage.type === "success" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : statusMessage.type === "error" ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
              )}
              <span className="font-medium">{statusMessage.text}</span>
            </motion.div>
          )}

          {/* TAB 1: CREATE & EXPORT */}
          {activeTab === "export" && (
            <div className="space-y-4">
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                <div className="flex items-center gap-2">
                  <FileArchive className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <h3 className="text-xs font-bold tracking-wider text-slate-900 uppercase dark:text-slate-100">
                    Full System Snapshot Package (.zip)
                  </h3>
                </div>
                <p className="text-slate-600 dark:text-slate-400">
                  Exports your transcripts, summaries, timestamps, speaker diarisations, chapter
                  marks, and metadata into a dated, compressed ZIP package. Ideal for regular
                  homelab backups, disaster recovery, or migrating to another ScribeNode Docker
                  container.
                </p>

                {/* Audio inclusion toggle */}
                <div className="border-t border-slate-200/80 pt-2 dark:border-slate-800">
                  <label className="group flex cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={includeAudio}
                      onChange={(e) => setIncludeAudio(e.target.checked)}
                      className="h-4 w-4 cursor-pointer rounded border-slate-300 bg-white text-blue-600 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-800 transition-colors group-hover:text-blue-600 dark:text-slate-200 dark:group-hover:text-blue-400">
                        Include Audio Recordings in Backup
                      </span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {includeAudio
                          ? "Includes raw audio recordings so the audio player and playback markers work immediately upon restore."
                          : "Lightweight Mode: Omits audio binary files. Resulting ZIP is ultra-compact (typically < 100 KB) and downloads in milliseconds."}
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <HardDrive className="h-3.5 w-3.5 text-slate-400" />
                  <span>Saves to container storage & downloads to your device automatically</span>
                </div>
                <button
                  type="button"
                  onClick={handleCreateBackup}
                  disabled={isProcessing}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Generating Archive...</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" />
                      <span>Generate & Download Backup (.zip)</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: UPLOAD & RESTORE */}
          {activeTab === "import" && (
            <div className="space-y-4">
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                <div className="flex items-center gap-2">
                  <Upload className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <h3 className="text-xs font-bold tracking-wider text-slate-900 uppercase dark:text-slate-100">
                    Restore from Local Backup File
                  </h3>
                </div>
                <p className="text-slate-600 dark:text-slate-400">
                  Select or drag a previously downloaded ScribeNode{" "}
                  <code className="rounded bg-blue-50 px-1 py-0.5 font-mono text-blue-700 dark:bg-blue-950/80 dark:text-blue-300">
                    .zip
                  </code>{" "}
                  archive. The server validates the manifest, unpacks the database, links audio
                  files, and updates the active queue.
                </p>

                {/* File picker */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={`cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                    selectedFile
                      ? "border-blue-400 bg-blue-50/50 dark:bg-blue-950/30"
                      : "border-slate-300 bg-white hover:border-blue-400 dark:border-slate-700 dark:bg-slate-900"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".zip,application/zip"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        setSelectedFile(e.target.files[0]);
                      }
                    }}
                    className="hidden"
                  />
                  <div className="flex flex-col items-center gap-2">
                    <FileArchive
                      className={`h-8 w-8 ${selectedFile ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-slate-500"}`}
                    />
                    {selectedFile ? (
                      <div>
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {selectedFile.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatFileSize(selectedFile.size)}
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          Click to browse or drop backup .zip here
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500">
                          Accepts standard ScribeNode backup archives
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Restore Mode selection */}
                <div className="space-y-2 border-t border-slate-200/80 pt-2 dark:border-slate-800">
                  <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                    Select Restore Strategy:
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label
                      className={`cursor-pointer rounded-lg border p-3 text-left transition-all ${
                        restoreMode === "merge"
                          ? "border-blue-400 bg-blue-50 text-blue-900 ring-1 ring-blue-400 dark:border-blue-600 dark:bg-blue-950/60 dark:text-blue-200"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60"
                      }`}
                    >
                      <input
                        type="radio"
                        name="restoreMode"
                        value="merge"
                        checked={restoreMode === "merge"}
                        onChange={() => setRestoreMode("merge")}
                        className="sr-only"
                      />
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <Layers className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                        <span>Merge (Recommended)</span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        Keeps existing jobs in place while adding or updating items from the
                        archive.
                      </p>
                    </label>

                    <label
                      className={`cursor-pointer rounded-lg border p-3 text-left transition-all ${
                        restoreMode === "replace"
                          ? "border-amber-400 bg-amber-50 text-amber-900 ring-1 ring-amber-400 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-200"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60"
                      }`}
                    >
                      <input
                        type="radio"
                        name="restoreMode"
                        value="replace"
                        checked={restoreMode === "replace"}
                        onChange={() => setRestoreMode("replace")}
                        className="sr-only"
                      />
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                        <RotateCcw className="h-3.5 w-3.5 text-amber-600" />
                        <span>Clean / Replace All</span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Clears the current job list completely and restores exactly what is inside
                        the backup.
                      </p>
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleUploadRestore}
                  disabled={!selectedFile || isProcessing}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Restoring System Data...</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="h-4 w-4" />
                      <span>Restore Selected Archive</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: SERVER-STORED ARCHIVES */}
          {activeTab === "stored" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-900 uppercase">
                    <FolderArchive className="h-4 w-4 text-blue-600" />
                    <span>Persistent Volume Backups</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Stored in Docker volume{" "}
                    <code className="font-mono text-slate-700">/app/uploads/backups</code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fetchBackups}
                  disabled={loadingBackups}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                  title="Refresh list"
                >
                  <RefreshCw className={`h-4 w-4 ${loadingBackups ? "animate-spin" : ""}`} />
                </button>
              </div>

              {loadingBackups ? (
                <div className="flex flex-col items-center justify-center gap-2 py-12 text-slate-400">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                  <span className="text-xs">Scanning stored backup archives...</span>
                </div>
              ) : backups.length === 0 ? (
                <div className="flex flex-col items-center justify-center space-y-2 rounded-xl border border-dashed border-slate-200 p-6 py-10 text-center">
                  <Archive className="h-8 w-8 text-slate-300" />
                  <p className="text-xs font-bold text-slate-700">No Server Backups Found Yet</p>
                  <p className="max-w-sm text-[11px] text-slate-400">
                    Generate your first snapshot from the "Create & Export" tab to persist a copy in
                    your volume.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("export")}
                    className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition-colors hover:bg-blue-100"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Create First Backup</span>
                  </button>
                </div>
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {backups.map((b) => (
                    <div
                      key={b.filename}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs transition-all hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <FileArchive className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                          <span className="truncate font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                            {b.filename}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>{formatDate(b.createdAt)}</span>
                          <span>•</span>
                          <span className="font-mono">{formatFileSize(b.sizeBytes)}</span>
                          {typeof b.jobCount === "number" && (
                            <>
                              <span>•</span>
                              <span>
                                {b.jobCount} {b.jobCount === 1 ? "job" : "jobs"}
                              </span>
                            </>
                          )}
                          {b.includesAudio && (
                            <span className="py-0.2 rounded border border-indigo-200/60 bg-indigo-50 px-1.5 text-[10px] font-medium text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300">
                              Audio Included
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => triggerBrowserDownload(b.filename)}
                          className="cursor-pointer rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-blue-50 hover:text-blue-600 dark:text-slate-400 dark:hover:bg-blue-950/60 dark:hover:text-blue-400"
                          title="Download archive to your computer"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDialog({ action: "restore", filename: b.filename })
                          }
                          className="cursor-pointer rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-emerald-50 hover:text-emerald-600 dark:text-slate-400 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-400"
                          title="Restore from this backup"
                        >
                          <RotateCcw className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDialog({ action: "delete", filename: b.filename })
                          }
                          className="cursor-pointer rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                          title="Delete backup from disk"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Confirmation Overlay Dialog */}
          {confirmDialog && (
            <div className="backdrop-blur-2xs fixed inset-0 z-60 flex items-center justify-center bg-slate-900/60 p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-full max-w-sm space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  {confirmDialog.action === "delete" ? (
                    <>
                      <Trash2 className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                      <span>Delete Stored Backup?</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Restore Stored Backup?</span>
                    </>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {confirmDialog.action === "delete" ? (
                    <>
                      Are you sure you want to permanently delete{" "}
                      <code className="rounded border border-slate-200/60 bg-slate-100 px-1 py-0.5 font-mono text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {confirmDialog.filename}
                      </code>
                      ? This cannot be undone.
                    </>
                  ) : (
                    <>
                      Restore state from{" "}
                      <code className="rounded border border-slate-200/60 bg-slate-100 px-1 py-0.5 font-mono text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {confirmDialog.filename}
                      </code>
                      ? In Merge mode, your current transcripts are preserved.
                    </>
                  )}
                </p>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDialog(null)}
                    disabled={isProcessing}
                    className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  {confirmDialog.action === "delete" ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteBackup(confirmDialog.filename)}
                      disabled={isProcessing}
                      className="cursor-pointer rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-700"
                    >
                      {isProcessing ? "Deleting..." : "Delete Archive"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStoredRestore(confirmDialog.filename)}
                      disabled={isProcessing}
                      className="cursor-pointer rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
                    >
                      {isProcessing ? "Restoring..." : "Confirm Restore"}
                    </button>
                  )}
                </div>
              </motion.div>
            </div>
          )}

          {/* Homelab Info Footer */}
          <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-blue-500 dark:text-blue-400" />
            <div>
              <span className="font-bold text-slate-700 dark:text-slate-300">
                Homelab & Docker Portability:
              </span>
              <p>
                ScribeNode backups are standard ZIP bundles compatible across any container, VM, or
                local installation. Backups preserve transcripts, audio chunks, custom prompts, and
                metadata for seamless zero-loss recovery.
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
