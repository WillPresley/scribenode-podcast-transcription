import React from "react";
import { Sun, Moon, Monitor } from "lucide-react";
import { ThemeMode } from "../types";
import { HEADER_CONTROL_TOKENS } from "../utils/uiTokens";

export interface ThemeToggleProps {
  currentMode: ThemeMode;
  onSelectMode: (mode: ThemeMode) => void;
  variant?: "header" | "drawer";
}

export interface ThemeOption {
  mode: ThemeMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  { mode: "light", label: "Light", icon: Sun, description: "Crisp light mode" },
  { mode: "dark", label: "Dark", icon: Moon, description: "Deep slate dark mode" },
  { mode: "system", label: "System", icon: Monitor, description: "Follows operating system" },
];

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  currentMode,
  onSelectMode,
  variant = "header",
}) => {
  if (variant === "drawer") {
    return (
      <div className="w-full space-y-1.5" role="radiogroup" aria-label="Theme selection">
        <div className="flex items-center justify-between px-1 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
          <span>Theme</span>
          <span className="text-[11px] font-normal text-slate-400 capitalize dark:text-slate-500">
            {currentMode}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200/80 bg-slate-100 p-1 dark:border-slate-700/80 dark:bg-slate-800/80">
          {THEME_OPTIONS.map(({ mode, label, icon: Icon, description }) => {
            const isSelected = currentMode === mode;
            return (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={isSelected}
                title={description}
                onClick={() => onSelectMode(mode)}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-all duration-150 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-hidden ${
                  isSelected
                    ? "border border-slate-200/60 bg-white font-semibold text-slate-900 shadow-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    : "text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700/50 dark:hover:text-slate-200"
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 transition-colors ${
                    isSelected
                      ? mode === "light"
                        ? "text-amber-500"
                        : mode === "dark"
                          ? "text-indigo-400"
                          : "text-blue-500"
                      : "text-slate-400 dark:text-slate-500"
                  }`}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Header variant (compact desktop segmented control aligned to HEADER_CONTROL_TOKENS)
  return (
    <div
      role="radiogroup"
      aria-label="Theme selection"
      className={`inline-flex items-center border border-slate-200/90 bg-slate-100/90 p-0.5 transition-colors dark:border-slate-700/90 dark:bg-slate-800/90 ${HEADER_CONTROL_TOKENS.height} ${HEADER_CONTROL_TOKENS.radius} ${HEADER_CONTROL_TOKENS.shadow}`}
    >
      {THEME_OPTIONS.map(({ mode, label, icon: Icon, description }) => {
        const isSelected = currentMode === mode;
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={`${label} theme: ${description}`}
            title={`${label} theme (${description})`}
            onClick={() => onSelectMode(mode)}
            className={`relative flex h-full cursor-pointer items-center justify-center gap-1 rounded-md px-1.5 text-xs font-medium transition-all duration-150 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-hidden sm:px-2 ${
              isSelected
                ? "border border-slate-200/70 bg-white font-semibold text-slate-900 shadow-2xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                : "text-slate-600 hover:bg-slate-200/50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700/40 dark:hover:text-slate-200"
            }`}
          >
            <Icon
              className={`h-3.5 w-3.5 shrink-0 transition-colors ${
                isSelected
                  ? mode === "light"
                    ? "text-amber-500"
                    : mode === "dark"
                      ? "text-indigo-400"
                      : "text-blue-500"
                  : "text-slate-400 dark:text-slate-500"
              }`}
            />
            <span className="hidden text-[11px] leading-none xl:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
};

export default ThemeToggle;
export type { ThemeMode };
