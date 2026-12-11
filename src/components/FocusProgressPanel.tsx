"use client";

import Link from "next/link";
import {
  Download,
  Flame,
  Link2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Timer,
  Trophy,
} from "lucide-react";
import type { UserStreakStats } from "@/lib/stats";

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

interface FocusProgressPanelProps {
  scopeLabel: string;
  summary: SummaryStats;
  streakStats: UserStreakStats;
  userEmail: string | null;
  leetcodeUsername: string | null;
  loading: boolean;
  onRefreshSync: () => void;
  onExport: (format: "csv" | "json") => void;
  // Timer props
  timerMode: "focus" | "stopwatch";
  focusMinutes: number;
  customMinutesInput: string;
  timerSeconds: number;
  timerRunning: boolean;
  onChangeCustomMinutes: (val: string) => void;
  onApplyFocusMinutes: (mins: number) => void;
  onCustomTimerSubmit: (e: React.FormEvent) => void;
  onSwitchTimerMode: (mode: "focus" | "stopwatch") => void;
  onToggleTimer: () => void;
  onResetTimer: () => void;
}

const TIMER_PRESETS = [15, 25, 45, 60];

function calcPercent(solved: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((solved / total) * 100);
}

function formatTimerClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function KpiCard({
  title,
  solved,
  total,
  barColor,
  barClass,
  footnote,
}: {
  title: string;
  solved: number;
  total: number;
  barColor?: string;
  barClass?: string;
  footnote: string;
}) {
  const pct = calcPercent(solved, total);
  return (
    <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[var(--text-secondary)]">{title}</span>
        <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
          {pct}%
        </span>
      </div>
      <div className="mt-2.5 flex items-baseline gap-1.5">
        <span className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          {solved}
        </span>
        <span className="text-xs text-[var(--text-secondary)]">/ {total} problems</span>
      </div>
      <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barClass ?? ""}`}
          style={{
            width: `${pct}%`,
            ...(barColor ? { backgroundColor: barColor } : {}),
          }}
        />
      </div>
      <div className="mt-2.5 text-[11px] text-[var(--text-secondary)]">{footnote}</div>
    </div>
  );
}

export function FocusProgressPanel({
  scopeLabel,
  summary,
  streakStats,
  userEmail,
  leetcodeUsername,
  loading,
  onRefreshSync,
  onExport,
  timerMode,
  focusMinutes,
  customMinutesInput,
  timerSeconds,
  timerRunning,
  onChangeCustomMinutes,
  onApplyFocusMinutes,
  onCustomTimerSubmit,
  onSwitchTimerMode,
  onToggleTimer,
  onResetTimer,
}: FocusProgressPanelProps) {
  const ringRadius = 30;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const dailyPct = Math.min(
    100,
    Math.round((streakStats.solvedToday / Math.max(1, streakStats.dailyGoal)) * 100)
  );
  const ringOffset = ringCircumference - (dailyPct / 100) * ringCircumference;

  return (
    <div className="space-y-6">
      {/* Top 2-column Focus Timer + Daily Goal & Streak */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Daily Goal + Streak Card */}
        <section className="flex flex-col justify-between gap-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 lg:col-span-6">
          <div className="flex items-center gap-5">
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
              <svg className="h-20 w-20 -rotate-90" viewBox="0 0 72 72">
                <circle
                  cx="36"
                  cy="36"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--bg-subtle)"
                  strokeWidth="6"
                />
                <circle
                  cx="36"
                  cy="36"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-300"
                />
              </svg>
              <span className="absolute font-mono text-sm font-semibold text-[var(--text-primary)]">
                {streakStats.solvedToday}/{streakStats.dailyGoal}
              </span>
            </div>

            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Daily Goal & Streak
              </h2>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {userEmail
                  ? `You have solved ${streakStats.solvedToday} problem(s) today toward your daily target of ${streakStats.dailyGoal}.`
                  : "Sign in to track daily goals, solve streaks, and LeetCode auto-sync."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
              <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <Flame className="h-4 w-4 text-amber-500" />
                Current Streak
              </div>
              <div className="mt-1 text-xl font-semibold text-[var(--text-primary)]">
                {streakStats.currentStreak} day{streakStats.currentStreak === 1 ? "" : "s"}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
              <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <Trophy className="h-4 w-4" style={{ color: "var(--accent)" }} />
                Total Solved (All)
              </div>
              <div className="mt-1 text-xl font-semibold text-[var(--text-primary)]">
                {streakStats.globalSolved}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-4">
            <div className="flex items-center gap-2">
              {leetcodeUsername ? (
                <Link
                  href="/settings?tab=sync"
                  style={{
                    backgroundColor: "var(--accent-soft)",
                    color: "var(--accent-text)",
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium hover:opacity-85"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  LeetCode: @{leetcodeUsername}
                </Link>
              ) : (
                <Link
                  href={userEmail ? "/settings?tab=sync" : "/login"}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Link LeetCode Account
                </Link>
              )}
              <button
                type="button"
                onClick={onRefreshSync}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                Refresh Sync
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onExport("csv")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => onExport("json")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Export JSON
              </button>
            </div>
          </div>
        </section>

        {/* Focus Timer Card */}
        <section className="flex flex-col justify-between gap-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: "var(--accent-soft)",
                  color: "var(--accent-text)",
                }}
              >
                <Timer className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Practice Timer
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Time your interview problem-solving sessions
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1 text-xs">
              <button
                type="button"
                onClick={() => onSwitchTimerMode("focus")}
                className={`rounded-lg px-3 py-1 font-medium transition ${
                  timerMode === "focus"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Countdown
              </button>
              <button
                type="button"
                onClick={() => onSwitchTimerMode("stopwatch")}
                className={`rounded-lg px-3 py-1 font-medium transition ${
                  timerMode === "stopwatch"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Stopwatch
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-6 py-5">
            <span className="font-mono text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
              {formatTimerClock(timerSeconds)}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleTimer}
                style={{ backgroundColor: "var(--accent)" }}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium text-white transition hover:opacity-90"
              >
                {timerRunning ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    Start
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onResetTimer}
                title="Reset timer"
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {TIMER_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onApplyFocusMinutes(m)}
                  style={
                    timerMode === "focus" && focusMinutes === m
                      ? {
                          backgroundColor: "var(--accent-soft)",
                          color: "var(--accent-text)",
                          borderColor: "var(--accent)",
                        }
                      : undefined
                  }
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {m}m
                </button>
              ))}
            </div>

            <form onSubmit={onCustomTimerSubmit} className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={180}
                value={customMinutesInput}
                onChange={(e) => onChangeCustomMinutes(e.target.value)}
                aria-label="Custom timer minutes"
                className="w-16 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
              <span className="text-[var(--text-secondary)]">min</span>
              <button
                type="submit"
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Set
              </button>
            </form>
          </div>
        </section>
      </div>

      {/* Progress Breakdown Cards for Current List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Breakdown — {scopeLabel}
          </h3>
          <span className="text-xs text-[var(--text-secondary)]">
            {summary.solved} solved · {summary.attempted} attempted · {summary.bookmarked} bookmarked
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            title="Overall Completion"
            solved={summary.solved}
            total={summary.total}
            barColor="var(--accent)"
            footnote={`${summary.attempted} attempted · ${summary.bookmarked} bookmarked`}
          />
          <KpiCard
            title="Easy"
            solved={summary.easySolved}
            total={summary.easyTotal}
            barClass="bg-emerald-500"
            footnote={`${summary.easyTotal - summary.easySolved} remaining`}
          />
          <KpiCard
            title="Medium"
            solved={summary.mediumSolved}
            total={summary.mediumTotal}
            barClass="bg-amber-500"
            footnote={`${summary.mediumTotal - summary.mediumSolved} remaining`}
          />
          <KpiCard
            title="Hard"
            solved={summary.hardSolved}
            total={summary.hardTotal}
            barClass="bg-rose-500"
            footnote={`${summary.hardTotal - summary.hardSolved} remaining`}
          />
        </div>
      </section>
    </div>
  );
}
