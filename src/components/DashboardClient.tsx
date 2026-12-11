"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Pause,
  Play,
  Search,
  Sparkles,
  Timer,
  X,
} from "lucide-react";
import type { UserStreakStats } from "@/lib/stats";
import type {
  AllProblemItem,
  Company,
  CompanyProblemItem,
  Difficulty,
  ProgressStatus,
  Timeframe,
  TopProblemItem,
} from "@/types/database";
import { AppShell, type AppNavSection } from "./AppShell";
import { FocusProgressPanel } from "./FocusProgressPanel";
import {
  NotesModal,
  ProblemCompaniesModal,
  type ProblemCompanyDetail,
} from "./ProblemModals";

interface SummaryStats {
  total: number;
  solved: number;
  attempted: number;
  todo: number;
  bookmarked: number;
  easyTotal: number;
  easySolved: number;
  mediumTotal: number;
  mediumSolved: number;
  hardTotal: number;
  hardSolved: number;
}

export interface InitialProblemsPayload {
  company: Company;
  timeframe: Timeframe;
  authenticated: boolean;
  streakStats: UserStreakStats;
  leetcodeSync: {
    username: string | null;
    autoSync: boolean;
    lastSyncedAt: string | null;
  };
  summary: SummaryStats;
  availableTopics: string[];
  pagination: {
    page: number;
    limit: number;
    totalFiltered: number;
    totalPages: number;
  };
  items: CompanyProblemItem[];
}

type ViewMode = "company" | "all" | "top50" | "progress";

type UnifiedProblemRow =
  | (CompanyProblemItem & { kind: "company" })
  | (AllProblemItem & { kind: "all" })
  | (TopProblemItem & { kind: "top50" });

interface DashboardClientProps {
  companies: Company[];
  initialData: InitialProblemsPayload;
  userEmail: string | null;
  userName: string | null;
  initialBookmarkedOnly?: boolean;
  initialViewMode?: ViewMode;
}

const TIMEFRAMES: Array<{ value: Timeframe; label: string }> = [
  { value: "all", label: "All Time" },
  { value: "30d", label: "30 Days" },
  { value: "3m", label: "3 Months" },
  { value: "6m", label: "6 Months" },
  { value: "gt6m", label: "> 6 Months" },
];

const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  EASY: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  MEDIUM:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  HARD: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300",
};

const STATUS_META: Record<ProgressStatus, { badgeClass: string }> = {
  todo: {
    badgeClass:
      "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
  },
  attempted: {
    badgeClass:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  },
  solved: {
    badgeClass:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  },
};

function formatTimerClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function escapeCsvCell(val: string | number | boolean): string {
  const text = String(val ?? "");
  if (text.includes(",") || text.includes('"') || text.includes("\n")) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function StatusIcon({ status }: { status: ProgressStatus }) {
  if (status === "solved") {
    return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />;
  }
  if (status === "attempted") {
    return <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />;
  }
  return <Circle className="h-3.5 w-3.5 text-[var(--text-secondary)]" />;
}

export function DashboardClient({
  companies,
  initialData,
  userEmail,
  userName,
  initialBookmarkedOnly = false,
  initialViewMode = "company",
}: DashboardClientProps) {
  const [viewMode, setViewMode] = useState<ViewMode>(initialViewMode);
  const [listMode, setListMode] = useState<"company" | "all" | "top50">(
    initialViewMode === "progress" ? "company" : initialViewMode
  );
  const [topLimit, setTopLimit] = useState<50 | 100>(50);
  const [selectedCompany, setSelectedCompany] = useState<Company>(initialData.company);
  const [timeframe, setTimeframe] = useState<Timeframe>(initialData.timeframe);

  // Filters
  const [difficulty, setDifficulty] = useState<"" | Difficulty>("");
  const [statusFilter, setStatusFilter] = useState<"" | ProgressStatus>("");
  const [topicFilter, setTopicFilter] = useState<string>("");
  const [allCompanyFilter, setAllCompanyFilter] = useState<string>("");
  const [allFeaturedMncOnly, setAllFeaturedMncOnly] = useState<boolean>(false);
  const [bookmarkedOnly, setBookmarkedOnly] = useState<boolean>(initialBookmarkedOnly);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [debouncedQuery, setDebouncedQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<string>("frequency_desc");
  const [allSortBy, setAllSortBy] = useState<string>("companies_desc");
  const [page, setPage] = useState<number>(initialData.pagination.page);

  const [items, setItems] = useState<UnifiedProblemRow[]>(() =>
    initialData.items.map((item) => ({ ...item, kind: "company" as const }))
  );
  const [summary, setSummary] = useState<SummaryStats>(initialData.summary);
  const [streakStats, setStreakStats] = useState<UserStreakStats>(
    initialData.streakStats
  );
  const [availableTopics, setAvailableTopics] = useState<string[]>(
    initialData.availableTopics
  );
  const [pagination, setPagination] = useState(initialData.pagination);
  const [loading, setLoading] = useState<boolean>(false);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: "info" | "error";
    text: string;
  } | null>(null);

  // Company combobox state
  const [companyDropdownOpen, setCompanyDropdownOpen] = useState(false);
  const [companySearch, setCompanySearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Notes & MNC Breakdown modal state
  const [notesTarget, setNotesTarget] = useState<UnifiedProblemRow | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [mncModalTarget, setMncModalTarget] = useState<UnifiedProblemRow | null>(null);
  const [mncModalLoading, setMncModalLoading] = useState(false);
  const [mncModalCompanies, setMncModalCompanies] = useState<ProblemCompanyDetail[]>([]);

  // Focus timer state (lives in dedicated Timer & Progress view + tiny top header pill)
  const [timerMode, setTimerMode] = useState<"focus" | "stopwatch">("focus");
  const [focusMinutes, setFocusMinutes] = useState<number>(25);
  const [customMinutesInput, setCustomMinutesInput] = useState<string>("25");
  const [timerSeconds, setTimerSeconds] = useState<number>(25 * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  const isFirstMount = useRef(true);

  const featuredCompanies = useMemo(
    () => companies.filter((c) => c.is_featured).slice(0, 6),
    [companies]
  );

  const filteredCompanies = useMemo(() => {
    const q = companySearch.trim().toLowerCase();
    if (!q) return companies.slice(0, 80);
    return companies
      .filter(
        (c) => c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q)
      )
      .slice(0, 80);
  }, [companies, companySearch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setPage(1);
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCompanyDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => {
        if (timerMode === "focus") {
          if (prev <= 1) {
            setTimerRunning(false);
            return 0;
          }
          return prev - 1;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning, timerMode]);

  function applyFocusMinutes(mins: number) {
    const clamped = Math.min(Math.max(Math.trunc(mins), 1), 180);
    setTimerRunning(false);
    setTimerMode("focus");
    setFocusMinutes(clamped);
    setCustomMinutesInput(String(clamped));
    setTimerSeconds(clamped * 60);
  }

  function handleCustomTimerSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = Number(customMinutesInput);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    applyFocusMinutes(parsed);
  }

  function switchTimerMode(nextMode: "focus" | "stopwatch") {
    setTimerRunning(false);
    setTimerMode(nextMode);
    setTimerSeconds(nextMode === "focus" ? focusMinutes * 60 : 0);
  }

  function resetTimer() {
    setTimerRunning(false);
    setTimerSeconds(timerMode === "focus" ? focusMinutes * 60 : 0);
  }

  const loadProblems = useCallback(async () => {
    setLoading(true);
    try {
      if (listMode === "all") {
        const params = new URLSearchParams({
          page: String(page),
          limit: "50",
          sort: allSortBy,
        });
        if (difficulty) params.set("difficulty", difficulty);
        if (statusFilter) params.set("status", statusFilter);
        if (topicFilter) params.set("topic", topicFilter);
        if (allCompanyFilter) params.set("company", allCompanyFilter);
        if (allFeaturedMncOnly) params.set("featuredOnly", "true");
        if (bookmarkedOnly) params.set("bookmarked", "true");
        if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());

        const res = await fetch(`/api/v1/all-problems?${params.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok) {
          setFeedbackBanner({
            type: "error",
            text: json.error || "Unable to load all questions",
          });
          return;
        }

        const allItems = ((json.items ?? []) as AllProblemItem[]).map((item) => ({
          ...item,
          kind: "all" as const,
        }));
        setItems(allItems);
        setSummary(json.summary);
        setAvailableTopics(json.availableTopics ?? []);
        setPagination(json.pagination);
        return;
      }

      if (listMode === "top50") {
        const params = new URLSearchParams({ limit: String(topLimit) });
        if (difficulty) params.set("difficulty", difficulty);
        if (statusFilter) params.set("status", statusFilter);
        if (topicFilter) params.set("topic", topicFilter);
        if (bookmarkedOnly) params.set("bookmarked", "true");
        if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());

        const res = await fetch(`/api/v1/top-problems?${params.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok) {
          setFeedbackBanner({
            type: "error",
            text: json.error || "Unable to load Must-Do Top problems",
          });
          return;
        }

        const topItems = ((json.items ?? []) as TopProblemItem[]).map((item) => ({
          ...item,
          kind: "top50" as const,
        }));
        setItems(topItems);
        setSummary(json.summary);
        setAvailableTopics(json.availableTopics ?? []);
        setPagination({
          page: 1,
          limit: topLimit,
          totalFiltered: json.totalFiltered ?? topItems.length,
          totalPages: 1,
        });
        return;
      }

      const params = new URLSearchParams({
        company: selectedCompany.slug,
        timeframe,
        page: String(page),
        limit: "50",
        sort: sortBy,
      });
      if (difficulty) params.set("difficulty", difficulty);
      if (statusFilter) params.set("status", statusFilter);
      if (topicFilter) params.set("topic", topicFilter);
      if (bookmarkedOnly) params.set("bookmarked", "true");
      if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());

      const res = await fetch(`/api/v1/problems?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedbackBanner({
          type: "error",
          text: json.error || "Unable to fetch problems",
        });
        return;
      }

      const companyItems = ((json.items ?? []) as CompanyProblemItem[]).map((item) => ({
        ...item,
        kind: "company" as const,
      }));
      setItems(companyItems);
      setSummary(json.summary);
      if (json.streakStats) {
        setStreakStats(json.streakStats);
      }
      setAvailableTopics(json.availableTopics ?? []);
      setPagination(json.pagination);
    } catch {
      setFeedbackBanner({
        type: "error",
        text: "Network error while loading problems",
      });
    } finally {
      setLoading(false);
    }
  }, [
    listMode,
    topLimit,
    selectedCompany.slug,
    timeframe,
    page,
    sortBy,
    allSortBy,
    allCompanyFilter,
    allFeaturedMncOnly,
    difficulty,
    statusFilter,
    topicFilter,
    bookmarkedOnly,
    debouncedQuery,
  ]);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      if (!initialBookmarkedOnly && listMode === "company") return;
    }
    loadProblems();
  }, [loadProblems, initialBookmarkedOnly, listMode]);

  useEffect(() => {
    if (!userEmail || !initialData.leetcodeSync.autoSync) return;
    const handleFocus = () => loadProblems();
    window.addEventListener("focus", handleFocus);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") loadProblems();
    }, 25000);
    return () => {
      window.removeEventListener("focus", handleFocus);
      clearInterval(timer);
    };
  }, [userEmail, initialData.leetcodeSync.autoSync, loadProblems]);

  function switchToSection(next: "company" | "all" | "top50") {
    setListMode(next);
    setViewMode(next);
    setBookmarkedOnly(false);
    setTopicFilter("");
    setPage(1);
  }

  function handleSelectCompany(company: Company) {
    setListMode("company");
    setViewMode("company");
    setSelectedCompany(company);
    setTopicFilter("");
    setPage(1);
    setCompanyDropdownOpen(false);
    setCompanySearch("");
  }

  function requireSignInPrompt() {
    setFeedbackBanner({
      type: "info",
      text: "Sign in or create an account to save your own solved status, bookmarks, and notes.",
    });
  }

  async function openMncModal(item: UnifiedProblemRow) {
    setMncModalTarget(item);
    setMncModalLoading(true);
    setMncModalCompanies([]);
    try {
      const res = await fetch(`/api/v1/problem-companies?problemId=${item.id}`);
      const json = await res.json();
      if (res.ok) setMncModalCompanies(json.companies ?? []);
    } finally {
      setMncModalLoading(false);
    }
  }

  function applyLocalSummaryDelta(
    prevItem: UnifiedProblemRow,
    nextStatus: ProgressStatus,
    nextBookmarked: boolean
  ) {
    setSummary((prev) => {
      const next = { ...prev };
      if (prevItem.status !== nextStatus) {
        if (prevItem.status === "solved") next.solved = Math.max(0, next.solved - 1);
        else if (prevItem.status === "attempted")
          next.attempted = Math.max(0, next.attempted - 1);
        else next.todo = Math.max(0, next.todo - 1);

        if (nextStatus === "solved") next.solved += 1;
        else if (nextStatus === "attempted") next.attempted += 1;
        else next.todo += 1;

        const delta =
          nextStatus === "solved" ? 1 : prevItem.status === "solved" ? -1 : 0;
        if (delta !== 0) {
          if (prevItem.difficulty === "EASY")
            next.easySolved = Math.max(0, next.easySolved + delta);
          else if (prevItem.difficulty === "MEDIUM")
            next.mediumSolved = Math.max(0, next.mediumSolved + delta);
          else next.hardSolved = Math.max(0, next.hardSolved + delta);

          setStreakStats((s) => ({
            ...s,
            globalSolved: Math.max(0, s.globalSolved + delta),
            solvedToday: Math.max(0, s.solvedToday + delta),
          }));
        }
      }

      if (prevItem.is_bookmarked !== nextBookmarked) {
        next.bookmarked = Math.max(0, next.bookmarked + (nextBookmarked ? 1 : -1));
      }
      return next;
    });
  }

  async function updateProblemProgress(
    item: UnifiedProblemRow,
    patch: { status?: ProgressStatus; is_bookmarked?: boolean; notes?: string }
  ) {
    if (!userEmail) {
      requireSignInPrompt();
      return;
    }

    const nextStatus = patch.status ?? item.status;
    const nextBookmarked = patch.is_bookmarked ?? item.is_bookmarked;
    const nextNotes = patch.notes ?? item.notes;

    setSavingId(item.id);
    applyLocalSummaryDelta(item, nextStatus, nextBookmarked);
    setItems((prev) =>
      prev.map((row) =>
        row.id === item.id
          ? {
              ...row,
              status: nextStatus,
              is_bookmarked: nextBookmarked,
              notes: nextNotes,
            }
          : row
      )
    );

    try {
      const res = await fetch("/api/v1/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problem_id: item.id, ...patch }),
      });
      const json = await res.json();
      if (!res.ok) {
        await loadProblems();
        setFeedbackBanner({
          type: "error",
          text: json.error || "Failed to save progress",
        });
      }
    } catch {
      await loadProblems();
      setFeedbackBanner({
        type: "error",
        text: "Failed to sync progress with server",
      });
    } finally {
      setSavingId(null);
    }
  }

  async function handleSaveNotes(e: React.FormEvent) {
    e.preventDefault();
    if (!notesTarget) return;
    if (!userEmail) {
      requireSignInPrompt();
      return;
    }
    setSavingNotes(true);
    try {
      await updateProblemProgress(notesTarget, { notes: notesDraft });
      setNotesTarget(null);
    } finally {
      setSavingNotes(false);
    }
  }

  function handleExport(format: "csv" | "json") {
    const baseName =
      listMode === "all"
        ? "preppulse-all-questions"
        : listMode === "top50"
          ? `preppulse-top-${topLimit}`
          : `preppulse-${selectedCompany.slug}-${timeframe}`;

    if (format === "json") {
      triggerFileDownload(
        `${baseName}.json`,
        JSON.stringify(items, null, 2),
        "application/json"
      );
      return;
    }

    const headers = [
      "id",
      "title",
      "difficulty",
      "acceptance_rate",
      "frequency_or_avg",
      "company_count",
      "top_mncs",
      "status",
      "is_bookmarked",
      "leetcode_url",
      "topics",
      "notes",
    ];
    const lines = [
      headers.join(","),
      ...items.map((item) => {
        const freq =
          item.kind === "company" ? item.frequency : item.avg_frequency;
        const companyCount =
          item.kind === "company" ? 1 : item.company_count;
        const mncs =
          item.kind === "all"
            ? item.featured_companies.join(" | ")
            : item.kind === "top50"
              ? item.top_companies.join(" | ")
              : selectedCompany.name;
        return [
          escapeCsvCell(item.id),
          escapeCsvCell(item.title),
          escapeCsvCell(item.difficulty),
          escapeCsvCell(item.acceptance_rate),
          escapeCsvCell(freq),
          escapeCsvCell(companyCount),
          escapeCsvCell(mncs),
          escapeCsvCell(item.status),
          escapeCsvCell(item.is_bookmarked),
          escapeCsvCell(item.leetcode_url),
          escapeCsvCell(item.topics.join(" | ")),
          escapeCsvCell(item.notes),
        ].join(",");
      }),
    ];
    triggerFileDownload(`${baseName}.csv`, lines.join("\n"), "text/csv;charset=utf-8");
  }

  const activeNav: AppNavSection =
    viewMode === "progress"
      ? "progress"
      : bookmarkedOnly
        ? "bookmarks"
        : listMode === "all"
          ? "all"
          : listMode === "top50"
            ? "top50"
            : "dashboard";

  const scopeLabel =
    listMode === "all"
      ? "All Questions (3,396)"
      : listMode === "top50"
        ? `Must-Do Top ${topLimit}`
        : `${selectedCompany.name} (${timeframe})`;

  const pageTitle =
    viewMode === "progress"
      ? "Timer & Progress Overview"
      : bookmarkedOnly
        ? "Bookmarked Questions"
        : listMode === "all"
          ? "All Questions"
          : listMode === "top50"
            ? `Must-Do Top ${topLimit}`
            : selectedCompany.name;

  const pageSubtitle =
    viewMode === "progress"
      ? "Focus timer, daily DSA goal, solve streak, and difficulty analytics"
      : listMode === "all"
        ? "All 3,396 unique problems across 470 companies"
        : listMode === "top50"
          ? "Highest-frequency problems across top tech companies"
          : `${selectedCompany.problem_count} questions · Click any title to open LeetCode`;

  const completionPct =
    summary.total > 0 ? Math.round((summary.solved / summary.total) * 100) : 0;

  // Minimal floating timer chip in top bar so user sees active timer cleanly without crowding the page
  const headerTimerSlot = (
    <div className="hidden items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 sm:inline-flex">
      <button
        type="button"
        onClick={() => setViewMode("progress")}
        className="inline-flex items-center gap-1.5 px-1 font-mono text-xs font-medium text-[var(--text-primary)] hover:opacity-80"
        title="Open Timer & Progress section"
      >
        <Timer className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
        {formatTimerClock(timerSeconds)}
      </button>
      <button
        type="button"
        onClick={() => setTimerRunning((r) => !r)}
        aria-label={timerRunning ? "Pause timer" : "Start timer"}
        className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
      >
        {timerRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
      </button>
    </div>
  );

  return (
    <AppShell
      userEmail={userEmail}
      userName={userName}
      activeNav={activeNav}
      headerRightSlot={headerTimerSlot}
      onSelectDashboardView={() => switchToSection("company")}
      onSelectAllView={() => switchToSection("all")}
      onSelectTop50View={() => switchToSection("top50")}
      onSelectProgressView={() => setViewMode("progress")}
      onSelectBookmarksView={() => {
        if (!userEmail) {
          requireSignInPrompt();
          return;
        }
        setViewMode(listMode);
        setBookmarkedOnly(true);
        setPage(1);
      }}
      title={pageTitle}
      subtitle={pageSubtitle}
    >
      <div className="space-y-6">
        {feedbackBanner && (
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium ${
              feedbackBanner.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                : "border-[var(--border-hairline)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
            }`}
          >
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{feedbackBanner.text}</span>
            </div>
            <div className="flex items-center gap-2">
              {!userEmail && (
                <>
                  <Link
                    href="/login"
                    className="rounded-lg border border-current/25 px-2.5 py-1 hover:bg-white/50 dark:hover:bg-black/20"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/signup"
                    style={{ backgroundColor: "var(--accent)" }}
                    className="rounded-lg px-2.5 py-1 text-white hover:opacity-90"
                  >
                    Sign Up
                  </Link>
                </>
              )}
              <button
                type="button"
                onClick={() => setFeedbackBanner(null)}
                className="rounded-md p-1 opacity-75 hover:opacity-100"
                aria-label="Dismiss message"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {viewMode === "progress" ? (
          <FocusProgressPanel
            scopeLabel={scopeLabel}
            summary={summary}
            streakStats={streakStats}
            userEmail={userEmail}
            leetcodeUsername={initialData.leetcodeSync.username}
            loading={loading}
            onRefreshSync={loadProblems}
            onExport={handleExport}
            timerMode={timerMode}
            focusMinutes={focusMinutes}
            customMinutesInput={customMinutesInput}
            timerSeconds={timerSeconds}
            timerRunning={timerRunning}
            onChangeCustomMinutes={setCustomMinutesInput}
            onApplyFocusMinutes={applyFocusMinutes}
            onCustomTimerSubmit={handleCustomTimerSubmit}
            onSwitchTimerMode={switchTimerMode}
            onToggleTimer={() => setTimerRunning((r) => !r)}
            onResetTimer={resetTimer}
          />
        ) : (
          <>
            {/* Section Context Header Card (Clean & Focused per Section) */}
            {listMode === "company" && (
              <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  {/* Company Picker */}
                  <div className="relative w-full max-w-xs" ref={dropdownRef}>
                    <button
                      type="button"
                      onClick={() => setCompanyDropdownOpen((o) => !o)}
                      className="flex w-full items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-left text-sm font-medium text-[var(--text-primary)] transition hover:border-[var(--accent)]"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span className="truncate">{selectedCompany.name}</span>
                        <span className="rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                          {selectedCompany.problem_count}
                        </span>
                      </span>
                      <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
                    </button>

                    {companyDropdownOpen && (
                      <div className="absolute left-0 right-0 z-40 mt-2 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl">
                        <div className="border-b border-[var(--border-hairline)] p-2">
                          <div className="relative">
                            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-secondary)]" />
                            <input
                              type="text"
                              autoFocus
                              value={companySearch}
                              onChange={(e) => setCompanySearch(e.target.value)}
                              placeholder="Search 470 companies..."
                              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                            />
                          </div>
                        </div>
                        <ul className="max-h-64 overflow-y-auto p-1.5">
                          {filteredCompanies.length === 0 ? (
                            <li className="px-3 py-4 text-center text-xs text-[var(--text-secondary)]">
                              No matching companies
                            </li>
                          ) : (
                            filteredCompanies.map((c) => {
                              const active = c.id === selectedCompany.id;
                              return (
                                <li key={c.id}>
                                  <button
                                    type="button"
                                    onClick={() => handleSelectCompany(c)}
                                    style={
                                      active
                                        ? {
                                            backgroundColor: "var(--accent-soft)",
                                            color: "var(--accent-text)",
                                          }
                                        : undefined
                                    }
                                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                                      active
                                        ? "font-semibold"
                                        : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                                    }`}
                                  >
                                    <span className="truncate">{c.name}</span>
                                    <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                                      {c.problem_count}
                                    </span>
                                  </button>
                                </li>
                              );
                            })
                          )}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Timeframe Tabs */}
                  <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1">
                    {TIMEFRAMES.map((tf) => (
                      <button
                        key={tf.value}
                        type="button"
                        onClick={() => {
                          setTimeframe(tf.value);
                          setPage(1);
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                          timeframe === tf.value
                            ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {tf.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Top 6 MNCs + Clean Single-Line Progress Summary */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {featuredCompanies.map((c) => {
                      const active = c.id === selectedCompany.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleSelectCompany(c)}
                          style={
                            active
                              ? {
                                  backgroundColor: "var(--accent)",
                                  borderColor: "var(--accent)",
                                  color: "#ffffff",
                                }
                              : undefined
                          }
                          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                            active
                              ? ""
                              : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setViewMode("progress")}
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
                  >
                    <BarChart3 className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                    <span>
                      <strong className="text-[var(--text-primary)]">{summary.solved}</strong> /{" "}
                      {summary.total} solved ({completionPct}%)
                    </span>
                  </button>
                </div>
              </section>
            )}

            {listMode === "all" && (
              <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={allCompanyFilter}
                    onChange={(e) => {
                      setAllCompanyFilter(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter All Questions by MNC"
                    className="max-w-56 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] outline-none"
                  >
                    <option value="">Filter by MNC (All 470)</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name} ({c.problem_count})
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      setAllFeaturedMncOnly((v) => !v);
                      setPage(1);
                    }}
                    style={
                      allFeaturedMncOnly
                        ? {
                            backgroundColor: "var(--accent-soft)",
                            borderColor: "var(--accent)",
                            color: "var(--accent-text)",
                          }
                        : undefined
                    }
                    className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                      allFeaturedMncOnly
                        ? ""
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    Top MNCs Only
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setViewMode("progress")}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <BarChart3 className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                  <span>
                    <strong className="text-[var(--text-primary)]">{summary.solved}</strong> /{" "}
                    {summary.total} solved ({completionPct}%)
                  </span>
                </button>
              </section>
            )}

            {listMode === "top50" && (
              <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
                <div className="inline-flex items-center gap-2 text-xs">
                  <span className="text-[var(--text-secondary)]">Curated size:</span>
                  {([50, 100] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setTopLimit(sz)}
                      style={
                        topLimit === sz
                          ? {
                              backgroundColor: "var(--accent)",
                              borderColor: "var(--accent)",
                              color: "#ffffff",
                            }
                          : undefined
                      }
                      className={`rounded-xl border px-3 py-1.5 font-medium transition ${
                        topLimit === sz
                          ? ""
                          : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                      }`}
                    >
                      Top {sz}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setViewMode("progress")}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <BarChart3 className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                  <span>
                    <strong className="text-[var(--text-primary)]">{summary.solved}</strong> /{" "}
                    {summary.total} solved ({completionPct}%)
                  </span>
                </button>
              </section>
            )}

            {/* Filter Bar + Spacious Table */}
            <section className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
              <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative w-full lg:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-secondary)]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search title or topic..."
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2 pl-9 pr-3 text-xs text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={difficulty}
                    onChange={(e) => {
                      setDifficulty(e.target.value as "" | Difficulty);
                      setPage(1);
                    }}
                    aria-label="Filter by difficulty"
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] outline-none"
                  >
                    <option value="">Difficulty</option>
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HARD">Hard</option>
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value as "" | ProgressStatus);
                      setPage(1);
                    }}
                    aria-label="Filter by status"
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] outline-none"
                  >
                    <option value="">Status</option>
                    <option value="todo">Todo</option>
                    <option value="attempted">Attempted</option>
                    <option value="solved">Solved</option>
                  </select>

                  <select
                    value={topicFilter}
                    onChange={(e) => {
                      setTopicFilter(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter by topic"
                    className="max-w-40 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] outline-none"
                  >
                    <option value="">Topics ({availableTopics.length})</option>
                    {availableTopics.map((topic) => (
                      <option key={topic} value={topic}>
                        {topic}
                      </option>
                    ))}
                  </select>

                  {listMode !== "top50" && (
                    <select
                      value={listMode === "all" ? allSortBy : sortBy}
                      onChange={(e) => {
                        if (listMode === "all") setAllSortBy(e.target.value);
                        else setSortBy(e.target.value);
                        setPage(1);
                      }}
                      aria-label="Sort problems"
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] outline-none"
                    >
                      {listMode === "all" ? (
                        <>
                          <option value="companies_desc">Most MNCs</option>
                          <option value="max_freq_desc">Peak Frequency</option>
                          <option value="avg_freq_desc">Avg Frequency</option>
                          <option value="acceptance_desc">Acceptance</option>
                          <option value="difficulty_asc">Difficulty</option>
                          <option value="title_asc">Title A–Z</option>
                        </>
                      ) : (
                        <>
                          <option value="frequency_desc">Frequency</option>
                          <option value="acceptance_desc">Acceptance</option>
                          <option value="difficulty_asc">Difficulty</option>
                          <option value="title_asc">Title A–Z</option>
                        </>
                      )}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => handleExport("csv")}
                    title="Export current view as CSV"
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    CSV
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Problem</th>
                      {listMode !== "company" && (
                        <th className="px-5 py-3.5">Top MNCs</th>
                      )}
                      <th className="hidden px-5 py-3.5 md:table-cell">Topics</th>
                      <th className="px-5 py-3.5">Difficulty</th>
                      <th className="hidden px-5 py-3.5 sm:table-cell">Acceptance</th>
                      <th className="px-5 py-3.5">
                        {listMode === "company" ? "Frequency" : "Reach"}
                      </th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
                    {loading && items.length === 0 ? (
                      <tr>
                        <td
                          colSpan={listMode === "company" ? 7 : 8}
                          className="px-5 py-14 text-center text-xs text-[var(--text-secondary)]"
                        >
                          Loading problems...
                        </td>
                      </tr>
                    ) : items.length === 0 ? (
                      <tr>
                        <td
                          colSpan={listMode === "company" ? 7 : 8}
                          className="px-5 py-14 text-center text-xs text-[var(--text-secondary)]"
                        >
                          No problems match the current filters.
                        </td>
                      </tr>
                    ) : (
                      items.map((item) => {
                        const isSaving = savingId === item.id;
                        const freqVal =
                          item.kind === "company"
                            ? item.frequency
                            : item.kind === "all"
                              ? item.max_frequency
                              : item.avg_frequency;
                        const freqPct = Math.min(Math.max(freqVal, 0), 100);

                        return (
                          <tr
                            key={item.id}
                            className="transition hover:bg-[var(--bg-subtle)]/45"
                          >
                            {/* Status */}
                            <td className="px-5 py-3.5 align-middle">
                              <div className="inline-flex items-center gap-1.5">
                                <StatusIcon status={item.status} />
                                <select
                                  value={item.status}
                                  disabled={isSaving}
                                  onChange={(e) =>
                                    updateProblemProgress(item, {
                                      status: e.target.value as ProgressStatus,
                                    })
                                  }
                                  aria-label={`Progress status for ${item.title}`}
                                  className={`cursor-pointer rounded-lg border px-2 py-1 text-xs font-medium outline-none transition ${
                                    STATUS_META[item.status].badgeClass
                                  }`}
                                >
                                  <option value="todo">Todo</option>
                                  <option value="attempted">Attempted</option>
                                  <option value="solved">Solved</option>
                                </select>
                              </div>
                            </td>

                            {/* Title Only Link */}
                            <td className="max-w-sm px-5 py-3.5 align-middle">
                              <a
                                href={item.leetcode_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)] transition hover:text-[var(--accent-text)] hover:underline"
                              >
                                <span>{item.title}</span>
                                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-45 transition group-hover:opacity-100" />
                              </a>
                            </td>

                            {/* Top MNCs (All Questions / Top 50) */}
                            {listMode !== "company" && (
                              <td className="max-w-xs px-5 py-3.5 align-middle">
                                {item.kind !== "company" ? (
                                  <div className="flex flex-wrap items-center gap-1">
                                    {(item.kind === "all"
                                      ? item.featured_companies.length > 0
                                        ? item.featured_companies
                                        : item.all_companies
                                      : item.top_companies
                                    )
                                      .slice(0, 2)
                                      .map((compName) => (
                                        <span
                                          key={compName}
                                          className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)]"
                                        >
                                          {compName}
                                        </span>
                                      ))}
                                    <button
                                      type="button"
                                      onClick={() => openMncModal(item)}
                                      style={{ color: "var(--accent-text)" }}
                                      className="rounded-md px-1.5 py-0.5 text-[11px] font-medium hover:underline"
                                    >
                                      {item.company_count > 2
                                        ? `+${item.company_count - 2} MNCs`
                                        : `${item.company_count} MNCs`}
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-xs text-[var(--text-secondary)]">—</span>
                                )}
                              </td>
                            )}

                            {/* Topics */}
                            <td className="hidden px-5 py-3.5 align-middle md:table-cell">
                              <div className="flex flex-wrap gap-1">
                                {item.topics.slice(0, 2).map((t) => (
                                  <button
                                    key={t}
                                    type="button"
                                    onClick={() => {
                                      setTopicFilter(t);
                                      setPage(1);
                                    }}
                                    className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                  >
                                    {t}
                                  </button>
                                ))}
                                {item.topics.length > 2 && (
                                  <span className="px-1 py-0.5 text-[11px] text-[var(--text-secondary)]">
                                    +{item.topics.length - 2}
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Difficulty */}
                            <td className="px-5 py-3.5 align-middle">
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                  DIFFICULTY_STYLES[item.difficulty]
                                }`}
                              >
                                {item.difficulty}
                              </span>
                            </td>

                            {/* Acceptance */}
                            <td className="hidden px-5 py-3.5 align-middle font-mono text-xs text-[var(--text-secondary)] sm:table-cell">
                              {item.acceptance_rate.toFixed(1)}%
                            </td>

                            {/* Frequency / Reach */}
                            <td className="px-5 py-3.5 align-middle">
                              {item.kind === "company" ? (
                                <div className="flex items-center gap-2">
                                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                                    <div
                                      className="h-full rounded-full"
                                      style={{
                                        width: `${freqPct}%`,
                                        backgroundColor: "var(--accent)",
                                      }}
                                    />
                                  </div>
                                  <span className="font-mono text-xs text-[var(--text-secondary)]">
                                    {freqVal.toFixed(0)}%
                                  </span>
                                </div>
                              ) : (
                                <span className="font-mono text-xs text-[var(--text-primary)]">
                                  {item.company_count} cos · {freqVal.toFixed(0)}%
                                </span>
                              )}
                            </td>

                            {/* Bookmark & Notes */}
                            <td className="px-5 py-3.5 text-right align-middle">
                              <div className="inline-flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() =>
                                    updateProblemProgress(item, {
                                      is_bookmarked: !item.is_bookmarked,
                                    })
                                  }
                                  title={
                                    item.is_bookmarked
                                      ? "Remove bookmark"
                                      : "Bookmark problem"
                                  }
                                  style={
                                    item.is_bookmarked
                                      ? {
                                          backgroundColor: "var(--accent-soft)",
                                          borderColor: "var(--accent)",
                                          color: "var(--accent-text)",
                                        }
                                      : undefined
                                  }
                                  className={`rounded-lg border p-1.5 transition ${
                                    item.is_bookmarked
                                      ? ""
                                      : "border-transparent text-[var(--text-secondary)] hover:border-[var(--border-hairline)] hover:text-[var(--text-primary)]"
                                  }`}
                                >
                                  <Bookmark
                                    className={`h-3.5 w-3.5 ${
                                      item.is_bookmarked ? "fill-current" : ""
                                    }`}
                                  />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!userEmail) {
                                      requireSignInPrompt();
                                      return;
                                    }
                                    setNotesTarget(item);
                                    setNotesDraft(item.notes || "");
                                  }}
                                  title={item.notes ? "Edit notes" : "Add note"}
                                  className={`rounded-lg border p-1.5 transition ${
                                    item.notes
                                      ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                                      : "border-transparent text-[var(--text-secondary)] hover:border-[var(--border-hairline)] hover:text-[var(--text-primary)]"
                                  }`}
                                >
                                  <FileText className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] px-5 py-3.5 text-xs text-[var(--text-secondary)]">
                <div>
                  Showing{" "}
                  <span className="font-medium text-[var(--text-primary)]">
                    {items.length}
                  </span>{" "}
                  of{" "}
                  <span className="font-medium text-[var(--text-primary)]">
                    {pagination.totalFiltered}
                  </span>
                  {loading && " · Updating..."}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1 || loading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-subtle)] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <span className="font-mono text-xs">
                    {pagination.page} / {pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages || loading}
                    onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-subtle)] disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </div>

      <NotesModal
        target={notesTarget}
        draft={notesDraft}
        saving={savingNotes}
        onChangeDraft={setNotesDraft}
        onClose={() => setNotesTarget(null)}
        onSubmit={handleSaveNotes}
      />

      <ProblemCompaniesModal
        target={mncModalTarget}
        loading={mncModalLoading}
        companies={mncModalCompanies}
        onClose={() => setMncModalTarget(null)}
        onSelectCompany={handleSelectCompany}
      />
    </AppShell>
  );
}
