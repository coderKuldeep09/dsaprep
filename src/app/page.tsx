import {
  DashboardClient,
  type InitialProblemsPayload,
} from "@/components/DashboardClient";
import { computeStreakStats } from "@/lib/stats";
import { createClient } from "@/lib/supabase/server";
import type {
  Company,
  CompanyProblemItem,
  Difficulty,
  ProgressStatus,
  Timeframe,
} from "@/types/database";

export const dynamic = "force-dynamic";

interface JoinedProblemRow {
  frequency: number | string;
  timeframe: Timeframe;
  problems:
    | {
        id: number;
        slug: string;
        title: string;
        difficulty: Difficulty;
        acceptance_rate: number | string;
        leetcode_url: string;
        topics: string[] | null;
      }
    | Array<{
        id: number;
        slug: string;
        title: string;
        difficulty: Difficulty;
        acceptance_rate: number | string;
        leetcode_url: string;
        topics: string[] | null;
      }>
    | null;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ company?: string; bookmarked?: string; view?: string }>;
}) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-6">
        <div className="max-w-lg rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xs">
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            Environment Variables Required
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>{" "}
            (or <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>) in
            your deployment settings and redeploy.
          </p>
        </div>
      </main>
    );
  }

  const params = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let userName: string | null = null;
  let dailyGoal = 3;
  let leetcodeUsername: string | null = null;
  let leetcodeAutoSync = true;
  let leetcodeLastSyncedAt: string | null = null;

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select(
        "full_name, daily_goal, leetcode_username, leetcode_auto_sync, leetcode_last_synced_at"
      )
      .eq("id", user.id)
      .maybeSingle();
    userName =
      profile?.full_name ??
      (user.user_metadata?.full_name as string | undefined) ??
      null;
    if (profile?.daily_goal) {
      dailyGoal = Number(profile.daily_goal);
    }
    leetcodeUsername = profile?.leetcode_username ?? null;
    leetcodeAutoSync = profile?.leetcode_auto_sync ?? true;
    leetcodeLastSyncedAt = profile?.leetcode_last_synced_at ?? null;
  }

  const { data: companiesData } = await supabase
    .from("companies")
    .select("id, slug, name, problem_count, thirty_days_count, is_featured")
    .order("problem_count", { ascending: false })
    .order("name", { ascending: true })
    .limit(500);

  const companies = (companiesData ?? []) as Company[];
  const requestedSlug = (params.company || "google").toLowerCase();
  const initialCompany =
    companies.find((c) => c.slug === requestedSlug) ??
    companies.find((c) => c.slug === "google") ??
    companies[0] ?? {
      id: 0,
      slug: "google",
      name: "Google",
      problem_count: 0,
      thirty_days_count: 0,
      is_featured: true,
    };

  const rawRows: JoinedProblemRow[] = [];
  if (initialCompany.id > 0) {
    let offset = 0;
    while (true) {
      const { data: chunk } = await supabase
        .from("company_problems")
        .select(
          "frequency, timeframe, problems!inner(id, slug, title, difficulty, acceptance_rate, leetcode_url, topics)"
        )
        .eq("company_id", initialCompany.id)
        .eq("timeframe", "all")
        .order("frequency", { ascending: false })
        .order("problem_id", { ascending: true })
        .range(offset, offset + 999);

      const list = (chunk as JoinedProblemRow[] | null) ?? [];
      rawRows.push(...list);
      if (list.length < 1000) break;
      offset += 1000;
    }
  }

  const progressMap = new Map<
    number,
    {
      status: ProgressStatus;
      is_bookmarked: boolean;
      notes: string | null;
      solved_at: string | null;
    }
  >();
  const solvedTimestamps: Array<string | null> = [];

  if (user) {
    let offset = 0;
    while (true) {
      const { data: pRows } = await supabase
        .from("user_problem_progress")
        .select("problem_id, status, is_bookmarked, notes, solved_at")
        .eq("user_id", user.id)
        .range(offset, offset + 999);
      const list = pRows ?? [];
      for (const r of list) {
        progressMap.set(r.problem_id, r);
        if (r.status === "solved") {
          solvedTimestamps.push(r.solved_at);
        }
      }
      if (list.length < 1000) break;
      offset += 1000;
    }
  }

  const streakStats = computeStreakStats(solvedTimestamps, dailyGoal);

  const topicCounts = new Map<string, number>();
  const mergedItems: CompanyProblemItem[] = [];
  const summary = {
    total: 0,
    solved: 0,
    attempted: 0,
    todo: 0,
    bookmarked: 0,
    easyTotal: 0,
    easySolved: 0,
    mediumTotal: 0,
    mediumSolved: 0,
    hardTotal: 0,
    hardSolved: 0,
  };

  for (const row of rawRows) {
    const problem = Array.isArray(row.problems) ? row.problems[0] : row.problems;
    if (!problem) continue;

    const prog = progressMap.get(problem.id);
    const status: ProgressStatus = prog?.status ?? "todo";
    const isBookmarked = Boolean(prog?.is_bookmarked);
    const topics = problem.topics ?? [];

    summary.total += 1;
    if (status === "solved") summary.solved += 1;
    else if (status === "attempted") summary.attempted += 1;
    else summary.todo += 1;
    if (isBookmarked) summary.bookmarked += 1;

    if (problem.difficulty === "EASY") {
      summary.easyTotal += 1;
      if (status === "solved") summary.easySolved += 1;
    } else if (problem.difficulty === "MEDIUM") {
      summary.mediumTotal += 1;
      if (status === "solved") summary.mediumSolved += 1;
    } else {
      summary.hardTotal += 1;
      if (status === "solved") summary.hardSolved += 1;
    }

    for (const t of topics) {
      topicCounts.set(t, (topicCounts.get(t) ?? 0) + 1);
    }

    mergedItems.push({
      id: problem.id,
      slug: problem.slug,
      title: problem.title,
      difficulty: problem.difficulty,
      acceptance_rate: Number(problem.acceptance_rate),
      leetcode_url: problem.leetcode_url || `https://leetcode.com/problems/${problem.slug}/`,
      topics,
      frequency: Number(row.frequency),
      timeframe: row.timeframe,
      status,
      is_bookmarked: isBookmarked,
      notes: prog?.notes ?? "",
      solved_at: prog?.solved_at ?? null,
    });
  }

  const availableTopics = Array.from(topicCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([topic]) => topic);

  const initialData: InitialProblemsPayload = {
    company: initialCompany,
    timeframe: "all",
    authenticated: Boolean(user),
    streakStats,
    leetcodeSync: {
      username: leetcodeUsername,
      autoSync: leetcodeAutoSync,
      lastSyncedAt: leetcodeLastSyncedAt,
    },
    summary,
    availableTopics,
    pagination: {
      page: 1,
      limit: 50,
      totalFiltered: mergedItems.length,
      totalPages: Math.max(Math.ceil(mergedItems.length / 50), 1),
    },
    items: mergedItems.slice(0, 50),
  };

  const initialViewMode =
    params.view === "all"
      ? "all"
      : params.view === "top50"
        ? "top50"
        : params.view === "progress"
          ? "progress"
          : "company";

  return (
    <DashboardClient
      companies={companies}
      initialData={initialData}
      userEmail={user?.email ?? null}
      userName={userName}
      initialBookmarkedOnly={params.bookmarked === "true"}
      initialViewMode={initialViewMode}
    />
  );
}
