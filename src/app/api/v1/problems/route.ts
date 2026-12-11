import { NextResponse, type NextRequest } from "next/server";
import { computeStreakStats } from "@/lib/stats";
import { createSupabaseForRequest, jsonError } from "@/lib/supabase/api-auth";
import type {
  Company,
  CompanyProblemItem,
  Difficulty,
  ProgressStatus,
  Timeframe,
} from "@/types/database";

export const dynamic = "force-dynamic";

const VALID_TIMEFRAMES = new Set<Timeframe>(["30d", "3m", "6m", "gt6m", "all"]);
const VALID_DIFFICULTIES = new Set<Difficulty>(["EASY", "MEDIUM", "HARD"]);
const VALID_STATUSES = new Set<ProgressStatus>(["todo", "attempted", "solved"]);
const DIFFICULTY_RANK: Record<Difficulty, number> = {
  EASY: 1,
  MEDIUM: 2,
  HARD: 3,
};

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

interface ProgressRow {
  problem_id: number;
  status: ProgressStatus;
  is_bookmarked: boolean;
  notes: string | null;
  solved_at: string | null;
}

async function fetchAllPaged<T>(
  fetchChunk: (from: number, to: number) => Promise<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const pageSize = 1000;
  const allRows: T[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await fetchChunk(offset, offset + pageSize - 1);
    if (error) {
      throw new Error(error.message);
    }
    const rows = data ?? [];
    allRows.push(...rows);
    if (rows.length < pageSize) {
      break;
    }
    offset += pageSize;
  }

  return allRows;
}

async function resolveCompany(
  supabase: Awaited<ReturnType<typeof createSupabaseForRequest>>["supabase"],
  companyParam: string
): Promise<Company | null> {
  const selectCols = "id, slug, name, problem_count, thirty_days_count, is_featured";

  if (companyParam) {
    if (/^\d+$/.test(companyParam)) {
      const { data } = await supabase
        .from("companies")
        .select(selectCols)
        .eq("id", Number(companyParam))
        .maybeSingle();
      return (data as Company | null) ?? null;
    }

    const { data } = await supabase
      .from("companies")
      .select(selectCols)
      .eq("slug", companyParam.toLowerCase())
      .maybeSingle();
    return (data as Company | null) ?? null;
  }

  const { data: googleCompany } = await supabase
    .from("companies")
    .select(selectCols)
    .eq("slug", "google")
    .maybeSingle();
  if (googleCompany) {
    return googleCompany as Company;
  }

  const { data: topCompany } = await supabase
    .from("companies")
    .select(selectCols)
    .order("problem_count", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (topCompany as Company | null) ?? null;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const companyParam = (searchParams.get("company") || "").trim();
    const rawTimeframe = (searchParams.get("timeframe") || "all").trim() as Timeframe;
    const timeframe: Timeframe = VALID_TIMEFRAMES.has(rawTimeframe) ? rawTimeframe : "all";

    const rawDifficulty = (searchParams.get("difficulty") || "").trim().toUpperCase() as Difficulty;
    const difficultyFilter = VALID_DIFFICULTIES.has(rawDifficulty) ? rawDifficulty : null;

    const rawStatus = (searchParams.get("status") || "").trim().toLowerCase() as ProgressStatus;
    const statusFilter = VALID_STATUSES.has(rawStatus) ? rawStatus : null;

    const topicFilter = (searchParams.get("topic") || "").trim().toLowerCase();
    const bookmarkedOnly = searchParams.get("bookmarked") === "true";
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const sort = (searchParams.get("sort") || "frequency_desc").trim();

    const rawPage = Number(searchParams.get("page") || "1");
    const rawLimit = Number(searchParams.get("limit") || "50");
    const page = Number.isFinite(rawPage) ? Math.max(Math.trunc(rawPage), 1) : 1;
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.trunc(rawLimit), 1), 200)
      : 50;

    const { supabase, userId, apiKeyError } = await createSupabaseForRequest(
      request,
      "read:problems"
    );
    if (apiKeyError) {
      return jsonError(apiKeyError, 401);
    }
    const company = await resolveCompany(supabase, companyParam);
    if (!company) {
      return jsonError("Company not found", 404);
    }

    const companyRows = await fetchAllPaged<JoinedProblemRow>(async (from, to) => {
      const res = await supabase
        .from("company_problems")
        .select(
          "frequency, timeframe, problems!inner(id, slug, title, difficulty, acceptance_rate, leetcode_url, topics)"
        )
        .eq("company_id", company.id)
        .eq("timeframe", timeframe)
        .order("frequency", { ascending: false })
        .order("problem_id", { ascending: true })
        .range(from, to);
      return {
        data: (res.data as JoinedProblemRow[] | null) ?? null,
        error: res.error,
      };
    });

    const progressMap = new Map<number, ProgressRow>();
    const solvedTimestamps: Array<string | null> = [];
    let dailyGoal = 3;

    if (userId) {
      const [{ data: profileRow }, progressRows] = await Promise.all([
        supabase
          .from("profiles")
          .select("daily_goal")
          .eq("id", userId)
          .maybeSingle(),
        fetchAllPaged<ProgressRow>(async (from, to) => {
          const res = await supabase
            .from("user_problem_progress")
            .select("problem_id, status, is_bookmarked, notes, solved_at")
            .eq("user_id", userId)
            .range(from, to);
          return {
            data: (res.data as ProgressRow[] | null) ?? null,
            error: res.error,
          };
        }),
      ]);

      if (profileRow?.daily_goal) {
        dailyGoal = Number(profileRow.daily_goal);
      }
      for (const row of progressRows) {
        progressMap.set(row.problem_id, row);
        if (row.status === "solved") {
          solvedTimestamps.push(row.solved_at);
        }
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

    for (const row of companyRows) {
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
      } else if (problem.difficulty === "HARD") {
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

    const filtered = mergedItems.filter((item) => {
      if (difficultyFilter && item.difficulty !== difficultyFilter) return false;
      if (statusFilter && item.status !== statusFilter) return false;
      if (bookmarkedOnly && !item.is_bookmarked) return false;
      if (
        topicFilter &&
        !item.topics.some((t) => t.toLowerCase() === topicFilter)
      ) {
        return false;
      }
      if (q) {
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesSlug = item.slug.toLowerCase().includes(q);
        const matchesTopic = item.topics.some((t) => t.toLowerCase().includes(q));
        if (!matchesTitle && !matchesSlug && !matchesTopic) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (sort === "acceptance_desc") {
        return b.acceptance_rate - a.acceptance_rate || b.frequency - a.frequency;
      }
      if (sort === "difficulty_asc") {
        return DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty] || b.frequency - a.frequency;
      }
      if (sort === "title_asc") {
        return a.title.localeCompare(b.title);
      }
      return b.frequency - a.frequency || a.title.localeCompare(b.title);
    });

    const totalFiltered = filtered.length;
    const totalPages = Math.max(Math.ceil(totalFiltered / limit), 1);
    const safePage = Math.min(page, totalPages);
    const startIdx = (safePage - 1) * limit;
    const items = filtered.slice(startIdx, startIdx + limit);

    const availableTopics = Array.from(topicCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([topic]) => topic);

    return NextResponse.json({
      company,
      timeframe,
      authenticated: Boolean(userId),
      streakStats,
      summary,
      availableTopics,
      pagination: {
        page: safePage,
        limit,
        totalFiltered,
        totalPages,
      },
      items,
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to load problems",
      500
    );
  }
}
