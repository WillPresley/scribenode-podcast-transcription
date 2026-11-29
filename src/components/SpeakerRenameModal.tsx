import React, { useState } from "react";
import { Users, UserCheck, X, Check, Loader2, AlertCircle } from "lucide-react";

interface SpeakerRenameModalProps {
  isOpen: boolean;
  onClose: () => void;
  detectedSpeakers: string[];
  onRename: (oldName: string, newName: string) => Promise<void>;
}

export function SpeakerRenameModal({
  isOpen,
  onClose,
  detectedSpeakers,
  onRename,
}: SpeakerRenameModalProps) {
  const [selectedSpeaker, setSelectedSpeaker] = useState<string>(
    detectedSpeakers[0] || "SPEAKER A"
  );
  const [customOldSpeaker, setCustomOldSpeaker] = useState<string>("");
  const [useCustomOldSpeaker, setUseCustomOldSpeaker] = useState<boolean>(false);
  const [newName, setNewName] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  if (!isOpen) return null;

  const targetOld = useCustomOldSpeaker ? customOldSpeaker.trim() : selectedSpeaker;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetOld) {
      setError("Please select or enter the speaker name to replace.");
      return;
    }
    if (!newName.trim()) {
      setError("Please enter the new speaker name.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    try {
      await onRename(targetOld, newName.trim());
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to rename speaker.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 p-4 text-white">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-blue-600 p-2">
              <Users className="h-4 w-4 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Rename Speaker</h3>
              <p className="text-[10px] text-slate-400">
                Replaces all instances of a speaker across the transcript
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 p-5 text-xs text-slate-700 dark:text-slate-200"
        >
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          {/* Current Speaker Name */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                Speaker to Replace
              </label>
              <button
                type="button"
                onClick={() => setUseCustomOldSpeaker(!useCustomOldSpeaker)}
                className="cursor-pointer text-[10px] font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                {useCustomOldSpeaker ? "Select from list" : "Type custom name"}
              </button>
            </div>

            {useCustomOldSpeaker ? (
              <input
                type="text"
                value={customOldSpeaker}
                onChange={(e) => setCustomOldSpeaker(e.target.value)}
                placeholder="e.g. SPEAKER A or Speaker 1"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs text-slate-900 placeholder-slate-400 outline-hidden focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
              />
            ) : detectedSpeakers.length > 0 ? (
              <select
                value={selectedSpeaker}
                onChange={(e) => setSelectedSpeaker(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs font-medium text-slate-900 outline-hidden focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {detectedSpeakers.map((spk) => (
                  <option
                    key={spk}
                    value={spk}
                    className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {spk}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={customOldSpeaker}
                onChange={(e) => setCustomOldSpeaker(e.target.value)}
                placeholder="e.g. SPEAKER A"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs text-slate-900 placeholder-slate-400 outline-hidden focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
              />
            )}
          </div>

          {/* New Name */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
              New Speaker Name
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Sarah Drabner (Host)"
              className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs font-semibold text-slate-900 placeholder-slate-400 outline-hidden focus:ring-2 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
              autoFocus
            />
            <p className="text-[10px] text-slate-400 dark:text-slate-500">
              Matches variations like{" "}
              <code className="py-0.2 rounded bg-slate-100 px-1 font-mono text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                [00:12] {targetOld || "SPEAKER"}:
              </code>{" "}
              and updates them instantly.
            </p>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !newName.trim()}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 dark:disabled:bg-slate-800"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Updating...</span>
                </>
              ) : (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Rename Across Transcript</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
