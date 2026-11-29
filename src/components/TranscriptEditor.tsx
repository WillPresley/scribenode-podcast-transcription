import React, { useState } from "react";
import { Edit3, Check, X, Loader2, RotateCcw, AlertCircle } from "lucide-react";

interface TranscriptEditorProps {
  initialText: string;
  onSave: (newText: string) => Promise<void>;
  onCancel: () => void;
}

export function TranscriptEditor({ initialText, onSave, onCancel }: TranscriptEditorProps) {
  const [text, setText] = useState<string>(initialText);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const handleSave = async () => {
    if (!text.trim()) {
      setError("Transcript cannot be empty.");
      return;
    }
    setIsSaving(true);
    setError("");
    try {
      await onSave(text);
    } catch (err: any) {
      setError(err.message || "Failed to save transcript changes.");
      setIsSaving(false);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-blue-200 bg-white shadow-xs dark:border-blue-900/60 dark:bg-slate-900">
      {/* Editor Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-blue-200/80 bg-blue-50/70 p-3 dark:border-blue-900/60 dark:bg-blue-950/40">
        <div className="flex items-center gap-2">
          <Edit3 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <span className="text-xs font-bold text-blue-900 dark:text-blue-200">
            Editing Transcript (Markdown)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setText(initialText)}
            className="flex cursor-pointer items-center gap-1 rounded-md border border-transparent px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-slate-200 hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            title="Reset to original text"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="cursor-pointer rounded-md px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="flex cursor-pointer items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-1 text-xs font-bold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300 dark:disabled:bg-blue-950"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Save Changes</span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 border-b border-red-200 bg-red-50 p-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Editor Textarea */}
      <div className="min-h-[350px] flex-1 p-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="h-full w-full resize-none rounded-lg border border-slate-200 bg-slate-50/50 p-3 font-mono text-xs leading-relaxed text-slate-800 outline-hidden focus:bg-white focus:ring-1 focus:ring-blue-500 dark:border-slate-800 dark:bg-slate-950/80 dark:text-slate-100 dark:focus:bg-slate-950"
          placeholder="Enter transcript markdown here..."
        />
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 p-2.5 font-mono text-[10px] text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
        <span>Lines: {text.split("\n").length}</span>
        <span>Words: {text.split(/\s+/).filter(Boolean).length}</span>
        <span>Characters: {text.length}</span>
      </div>
    </div>
  );
}
