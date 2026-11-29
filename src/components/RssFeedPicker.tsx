import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Rss,
  Search,
  Sparkles,
  Clock,
  Calendar,
  AlertCircle,
  Loader2,
  ExternalLink,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { RssFeedInfo, RssEpisode } from "../types";

interface RssFeedPickerProps {
  onSelectEpisode: (episode: RssEpisode, feedTitle: string) => void;
  isPending: boolean;
}

const SAMPLE_FEEDS = [
  {
    name: "Changelog Podcast",
    url: "https://changelog.com/podcast/feed",
    genre: "Software & Open Source",
  },
  {
    name: "Acquired Podcast",
    url: "https://acquired.libsyn.com/rss",
    genre: "Tech & Business History",
  },
  {
    name: "Syntax - Tasty Web Dev",
    url: "https://feed.syntax.fm/rss",
    genre: "Web Development",
  },
];

/**
 * Client-side fallback duration estimator from audio byte size (~128 kbps podcast standard).
 */
function getDisplayDuration(ep: RssEpisode): { duration: string; isEstimated: boolean } {
  if (ep.duration && ep.duration !== "--:--") {
    const isEstimated = ep.duration.includes("(est.)") || ep.duration.startsWith("~");
    return { duration: ep.duration, isEstimated };
  }
  if (ep.fileSize && ep.fileSize > 0) {
    const totalSecs = Math.round(ep.fileSize / 16000);
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    if (hrs > 0) {
      return {
        duration: `~${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")} (est.)`,
        isEstimated: true,
      };
    }
    return {
      duration: `~${mins}:${String(secs).padStart(2, "0")} (est.)`,
      isEstimated: true,
    };
  }
  return { duration: "--:--", isEstimated: false };
}

export function RssFeedPicker({ onSelectEpisode, isPending }: RssFeedPickerProps) {
  const [feedUrl, setFeedUrl] = useState<string>("");
  const [feedData, setFeedData] = useState<RssFeedInfo | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [searchFilter, setSearchFilter] = useState<string>("");
  const [pageSize, setPageSize] = useState<number>(50);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const episodesContainerRef = useRef<HTMLDivElement>(null);

  const handleFetchFeed = async (urlToFetch?: string) => {
    const targetUrl = (urlToFetch || feedUrl).trim();
    if (!targetUrl) {
      setErrorMessage("Please enter a podcast RSS feed URL.");
      return;
    }

    setIsLoading(true);
    setErrorMessage("");
    try {
      const res = await fetch("/api/rss/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedUrl: targetUrl }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load podcast RSS feed.");
      }

      setFeedData(data.feed);
      setCurrentPage(1);
      setSearchFilter("");
      if (urlToFetch) {
        setFeedUrl(urlToFetch);
      }
    } catch (err: any) {
      console.error("[RSS Fetch Error]:", err);
      setErrorMessage(
        err.message || "Failed to parse RSS feed. Make sure the feed allows cross-origin requests."
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Filter episodes across the entire feed dataset
  const filteredEpisodes = useMemo(() => {
    if (!feedData?.episodes) return [];
    const query = searchFilter.trim().toLowerCase();
    if (!query) return feedData.episodes;
    return feedData.episodes.filter((ep) => {
      return (
        ep.title.toLowerCase().includes(query) ||
        (ep.description && ep.description.toLowerCase().includes(query)) ||
        (ep.pubDate && ep.pubDate.toLowerCase().includes(query))
      );
    });
  }, [feedData?.episodes, searchFilter]);

  // Reset to page 1 whenever search query or page size changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchFilter, pageSize]);

  // Pagination calculation
  const totalEpisodes = filteredEpisodes.length;
  const totalPages = Math.max(1, Math.ceil(totalEpisodes / pageSize));
  const validPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (validPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalEpisodes);
  const displayedEpisodes = filteredEpisodes.slice(startIndex, endIndex);

  const handlePageChange = (newPage: number) => {
    const boundedPage = Math.min(Math.max(1, newPage), totalPages);
    setCurrentPage(boundedPage);
    if (episodesContainerRef.current) {
      episodesContainerRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Generate page numbers for pagination controls
  const pageNumbers = useMemo(() => {
    const delta = 2;
    const range: number[] = [];
    for (
      let i = Math.max(2, validPage - delta);
      i <= Math.min(totalPages - 1, validPage + delta);
      i++
    ) {
      range.push(i);
    }
    if (validPage - delta > 2) range.unshift(-1);
    if (validPage + delta < totalPages - 1) range.push(-2);
    range.unshift(1);
    if (totalPages > 1) range.push(totalPages);
    return range;
  }, [validPage, totalPages]);

  return (
    <div className="space-y-4">
      {/* URL Input & Actions */}
      <div className="space-y-2">
        <label className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
          <Rss className="h-3.5 w-3.5 text-orange-500" />
          Podcast RSS Feed URL
        </label>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="url"
              value={feedUrl}
              onChange={(e) => {
                setFeedUrl(e.target.value);
                if (errorMessage) setErrorMessage("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleFetchFeed();
                }
              }}
              placeholder="https://example.com/podcast/feed.xml"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-8 pl-3 font-mono text-xs text-slate-800 placeholder-slate-400 outline-hidden transition-all focus:bg-white focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:bg-slate-950"
            />
          </div>
          <button
            type="button"
            onClick={() => handleFetchFeed()}
            disabled={isLoading || !feedUrl.trim()}
            className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Parsing...</span>
              </>
            ) : (
              <>
                <Search className="h-3.5 w-3.5" />
                <span>Load Feed</span>
              </>
            )}
          </button>
        </div>

        {/* Sample Feed Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="mr-1 text-[9px] font-bold tracking-wider text-slate-400 uppercase">
            Quick Sample:
          </span>
          {SAMPLE_FEEDS.map((sample) => (
            <button
              key={sample.name}
              type="button"
              onClick={() => handleFetchFeed(sample.url)}
              disabled={isLoading}
              className="cursor-pointer rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600 transition-colors hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-blue-950/60 dark:hover:text-blue-300"
            >
              {sample.name}
            </button>
          ))}
        </div>
      </div>

      {errorMessage && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Parsed Feed Overview & Episodes List */}
      {feedData && (
        <div className="space-y-3 rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 dark:border-slate-700/80 dark:bg-slate-800/40">
          {/* Channel Info Header */}
          <div className="flex items-start gap-3 border-b border-slate-200 pb-3 dark:border-slate-700/80">
            {feedData.artworkUrl ? (
              <img
                src={feedData.artworkUrl}
                alt={feedData.title}
                className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover shadow-xs dark:border-slate-700"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-orange-200 bg-orange-100 text-orange-600 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-400">
                <Rss className="h-6 w-6" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                  {feedData.title}
                </h3>
                {feedData.link && (
                  <a
                    href={feedData.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex shrink-0 items-center gap-0.5 text-[10px] text-blue-600 hover:underline dark:text-blue-400"
                  >
                    <span>Website</span>
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                )}
              </div>
              {feedData.description && (
                <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                  {feedData.description}
                </p>
              )}
              <div className="mt-1 font-mono text-[9px] text-slate-400 dark:text-slate-400">
                {feedData.episodes.length} episodes found
              </div>
            </div>
          </div>

          {/* Search Filter & Page Size Selector Bar */}
          <div className="flex flex-col items-stretch justify-between gap-2 sm:flex-row sm:items-center">
            {/* Search Input with Clear Button */}
            <div className="relative flex-1">
              <Search className="absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder={`Search ${feedData.episodes.length} episodes by title or description...`}
                className="w-full rounded-md border border-slate-200 bg-white py-1.5 pr-7 pl-8 text-[11px] text-slate-800 placeholder-slate-400 shadow-2xs outline-hidden focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500"
              />
              {searchFilter && (
                <button
                  type="button"
                  onClick={() => setSearchFilter("")}
                  className="absolute top-1/2 right-2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
                  title="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Page Size Segmented Toggle */}
            <div className="flex shrink-0 items-center gap-1.5 self-end text-[10px] text-slate-500 sm:self-auto dark:text-slate-400">
              <span className="font-medium text-slate-400 dark:text-slate-500">Per page:</span>
              <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 shadow-2xs dark:border-slate-700 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setPageSize(50)}
                  className={`cursor-pointer rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${
                    pageSize === 50
                      ? "bg-blue-600 font-semibold text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  }`}
                >
                  50
                </button>
                <button
                  type="button"
                  onClick={() => setPageSize(100)}
                  className={`cursor-pointer rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${
                    pageSize === 100
                      ? "bg-blue-600 font-semibold text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  }`}
                >
                  100
                </button>
              </div>
            </div>
          </div>

          {/* Results Counter & Pagination Status */}
          <div className="flex items-center justify-between px-0.5 text-[10px] text-slate-500">
            <div>
              {totalEpisodes === 0 ? (
                <span>No matching episodes</span>
              ) : (
                <span>
                  Showing <strong className="text-slate-700">{startIndex + 1}</strong>–
                  <strong className="text-slate-700">{endIndex}</strong> of{" "}
                  <strong className="text-slate-700">{totalEpisodes}</strong>{" "}
                  {searchFilter ? "matching episodes" : "episodes"}
                  {searchFilter && (
                    <span className="ml-1 text-slate-400">
                      (filtered from {feedData.episodes.length} total)
                    </span>
                  )}
                </span>
              )}
            </div>
            {totalPages > 1 && (
              <span className="font-mono text-[9px] text-slate-400">
                Page {validPage} of {totalPages}
              </span>
            )}
          </div>

          {/* Episodes Scrollable List */}
          <div ref={episodesContainerRef} className="max-h-80 space-y-2 overflow-y-auto pr-1">
            {displayedEpisodes.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-white py-8 text-center dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  No episodes matched your search.
                </p>
                {searchFilter && (
                  <button
                    type="button"
                    onClick={() => setSearchFilter("")}
                    className="mt-2 cursor-pointer text-[11px] text-blue-600 hover:underline"
                  >
                    Clear search filter
                  </button>
                )}
              </div>
            ) : (
              displayedEpisodes.map((ep) => {
                const { duration, isEstimated } = getDisplayDuration(ep);
                return (
                  <div
                    key={ep.id || ep.audioUrl}
                    className="group flex flex-col justify-between gap-2 rounded-lg border border-slate-200/80 bg-white p-2.5 shadow-2xs transition-all hover:border-blue-300 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
                  >
                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs leading-snug font-semibold text-slate-800 transition-colors group-hover:text-blue-700 dark:text-slate-100 dark:group-hover:text-blue-400">
                        {ep.title}
                      </h4>
                      <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[10px] text-slate-400 dark:text-slate-500">
                        {ep.pubDate && (
                          <span className="flex items-center gap-1">
                            <Calendar className="h-2.5 w-2.5" />
                            {ep.pubDate}
                          </span>
                        )}
                        {duration && duration !== "--:--" && (
                          <span
                            className={`flex items-center gap-1 ${
                              isEstimated ? "font-medium text-amber-600 dark:text-amber-400" : ""
                            }`}
                            title={
                              isEstimated
                                ? "Estimated duration calculated from audio byte length at ~128 kbps"
                                : "Audio duration"
                            }
                          >
                            <Clock className="h-2.5 w-2.5" />
                            {duration}
                          </span>
                        )}
                        {ep.fileSize && (
                          <span title={`Byte length: ${ep.fileSize.toLocaleString()} bytes`}>
                            • {(ep.fileSize / (1024 * 1024)).toFixed(1)} MB
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectEpisode(ep, feedData.title)}
                      disabled={isPending}
                      className="flex shrink-0 cursor-pointer items-center justify-center gap-1 self-end rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 shadow-2xs transition-all hover:border-blue-600 hover:bg-blue-600 hover:text-white sm:self-center dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-600"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Transcribe</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Bottom Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200/80 pt-2 dark:border-slate-700/80">
              <button
                type="button"
                onClick={() => handlePageChange(validPage - 1)}
                disabled={validPage <= 1}
                className="flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:disabled:hover:bg-slate-900"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Previous</span>
              </button>

              {/* Numbered Page Buttons */}
              <div className="hidden items-center gap-1 sm:flex">
                {pageNumbers.map((p, idx) => {
                  if (p < 0) {
                    return (
                      <span
                        key={`ellipsis-${idx}`}
                        className="px-1 text-xs text-slate-400 dark:text-slate-600"
                      >
                        …
                      </span>
                    );
                  }
                  const isCurrent = p === validPage;
                  return (
                    <button
                      key={`page-${p}`}
                      type="button"
                      onClick={() => handlePageChange(p)}
                      className={`flex h-[26px] min-w-[26px] cursor-pointer items-center justify-center rounded-md text-xs font-medium transition-colors ${
                        isCurrent
                          ? "bg-blue-600 font-bold text-white shadow-xs"
                          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>

              <div className="font-mono text-xs text-slate-500 sm:hidden dark:text-slate-400">
                {validPage} / {totalPages}
              </div>

              <button
                type="button"
                onClick={() => handlePageChange(validPage + 1)}
                disabled={validPage >= totalPages}
                className="flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:disabled:hover:bg-slate-900"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
