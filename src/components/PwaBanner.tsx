import React, { useState } from "react";
import { Download, WifiOff, X } from "lucide-react";

interface PwaBannerProps {
  isInstallable: boolean;
  isOffline: boolean;
  onInstall: () => void;
}

export const PwaBanner: React.FC<PwaBannerProps> = ({ isInstallable, isOffline, onInstall }) => {
  const [installDismissed, setInstallDismissed] = useState(false);

  return (
    <>
      {/* Offline Status Alert */}
      {isOffline && (
        <div className="flex items-center justify-between border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 transition-all sm:text-sm">
          <div className="flex items-center space-x-2">
            <WifiOff className="h-4 w-4 shrink-0 animate-pulse text-amber-400" />
            <span>
              <strong>Offline Mode:</strong> You are currently offline. You can view, search, and
              export existing transcripts. Creating new transcriptions requires internet.
            </span>
          </div>
        </div>
      )}

      {/* PWA Install Invitation Banner (Large screens only; smaller screens access via navigation drawer) */}
      {isInstallable && !installDismissed && (
        <div className="hidden items-center justify-between border-b border-blue-500/20 bg-gradient-to-r from-blue-950/60 to-slate-900/90 px-4 py-2 text-xs text-slate-200 shadow-sm backdrop-blur-md sm:text-sm lg:flex">
          <div className="flex items-center space-x-2.5">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-blue-500/40 bg-blue-600/30 text-blue-400">
              <Download className="h-3.5 w-3.5" />
            </div>
            <span>
              Install <strong>ScribeNode</strong> as a desktop or mobile application for instant
              launch and standalone window experience.
            </span>
          </div>
          <div className="ml-3 flex shrink-0 items-center space-x-2">
            <button
              onClick={onInstall}
              className="flex cursor-pointer items-center space-x-1.5 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white shadow transition hover:bg-blue-500"
            >
              <Download className="h-3 w-3" />
              <span>Install</span>
            </button>
            <button
              onClick={() => setInstallDismissed(true)}
              className="cursor-pointer rounded p-1 text-slate-400 transition hover:bg-slate-800/60 hover:text-slate-200"
              title="Dismiss"
              aria-label="Dismiss install banner"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
