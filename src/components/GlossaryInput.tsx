import React, { useState } from "react";
import { BookOpen, ChevronDown, ChevronUp, Sparkles, Tag, X } from "lucide-react";

interface GlossaryInputProps {
  value: string;
  onChange: (value: string) => void;
}

export function GlossaryInput({ value, onChange }: GlossaryInputProps) {
  const [isOpen, setIsOpen] = useState<boolean>(Boolean(value.trim()));

  const termsCount = value
    ? value
        .split(/[,;\n]+/)
        .map((t) => t.trim())
        .filter(Boolean).length
    : 0;

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200/90 bg-slate-50/80 p-3.5 dark:border-slate-700/80 dark:bg-slate-800/50">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full cursor-pointer items-center justify-between text-left select-none"
      >
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <div>
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
              Custom Glossary & Vocabulary Hints
              {termsCount > 0 && (
                <span className="py-0.2 rounded border border-indigo-200/60 bg-indigo-100 px-1.5 font-mono text-[9px] font-extrabold text-indigo-800 dark:border-indigo-800/80 dark:bg-indigo-950 dark:text-indigo-300">
                  {termsCount} {termsCount === 1 ? "term" : "terms"}
                </span>
              )}
            </span>
            <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
              Guide the AI model to accurately spell domain acronyms, technical terms, and speaker
              names.
            </p>
          </div>
        </div>
        <div className="p-1 text-slate-400 dark:text-slate-500">
          {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div>
      </button>

      {isOpen && (
        <div className="space-y-2 border-t border-slate-200/60 pt-1 dark:border-slate-700/60">
          <div className="relative">
            <textarea
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="e.g. Kubernetes, eBPF, Cilium, Satya Nadella, LLVM, ScribeNode, PyTorch"
              rows={2}
              className="w-full resize-y rounded-lg border border-slate-200 bg-white p-2.5 text-xs leading-relaxed text-slate-800 placeholder-slate-400 outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500"
            />
            {value.trim() && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="absolute top-2 right-2 cursor-pointer rounded p-1 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
                title="Clear glossary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500">
            <span className="flex items-center gap-1">
              <Tag className="h-3 w-3 text-indigo-400" />
              Separate terms with commas, semicolons, or line breaks.
            </span>
            <span className="font-mono">{termsCount} terms</span>
          </div>
        </div>
      )}
    </div>
  );
}
