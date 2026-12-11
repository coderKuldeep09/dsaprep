import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseForRequest, jsonError } from "@/lib/supabase/api-auth";
import type {
  AllProblemItem,
  Difficulty,
  ProgressStatus,
  Timeframe,
} from "@/types/database";

export const dynamic = "force-dynamic";

const VALID_DIFFICULTIES = new Set<Difficulty>(["EASY", "MEDIUM", "HARD"]);
const VALID_STATUSES = new Set<ProgressStatus>(["todo", "attempted", "solved"]);
const DIFFICULTY_RANK: Record<Difficulty, number> = {
  EASY: 1,
  MEDIUM: 2,
  HARD: 3,
};

interface AllSummaryRow {
  id: number;
  slug: string;
  title: string;
  difficulty: Difficulty;
  acceptance_rate: number | string;
  leetcode_url: string;
  topics: string[] | null;
  company_count: number;
  avg_frequency: number | string | null;
  max_frequency: number | string | null;
  timeframes: Timeframe[] | null;
  featured_companies: string[] | null;
  all_companies: string[] | null;
}

interface ProgressRow {
  problem_id: number;
  status: ProgressStatus;
  is_bookmarked: boolean;
  notes: string | null;
  solved_at: string | null;
}

async function fetchAllPaged<T>(
  fetchChunk: (
    from: number,
    to: number
  ) => Promise<{ data: T[] | null; error: { message: string } | null }>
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

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const rawDifficulty = (searchParams.get("difficulty") || "").trim().toUpperCase() as Difficulty;
    const difficultyFilter = VALID_DIFFICULTIES.has(rawDifficulty) ? rawDifficulty : null;

    const rawStatus = (searchParams.get("status") || "").trim().toLowerCase() as ProgressStatus;
    const statusFilter = VALID_STATUSES.has(rawStatus) ? rawStatus : null;

    const topicFilter = (searchParams.get("topic") || "").trim().toLowerCase();
    const companyFilter = (searchParams.get("company") || "").trim().toLowerCase();
    const featuredOnly = searchParams.get("featuredOnly") === "true";
    const bookmarkedOnly = searchParams.get("bookmarked") === "true";
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const sort = (searchParams.get("sort") || "companies_desc").trim();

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

    const allRows = await fetchAllPaged<AllSummaryRow>(async (from, to) => {
      const res = await supabase
        .from("all_problems_summary")
        .select(
          "id, slug, title, difficulty, acceptance_rate, leetcode_url, topics, company_count, avg_frequency, max_frequency, timeframes, featured_companies, all_companies"
        )
        .range(from, to);
      return {
        data: (res.data as AllSummaryRow[] | null) ?? null,
        error: res.error,
      };
    });

    const progressMap = new Map<number, ProgressRow>();
    if (userId) {
      const progressRows = await fetchAllPaged<ProgressRow>(async (from, to) => {
        const res = await supabase
          .from("user_problem_progress")
          .select("problem_id, status, is_bookmarked, notes, solved_at")
          .eq("user_id", userId)
          .range(from, to);
        return {
          data: (res.data as ProgressRow[] | null) ?? null,
          error: res.error,
        };
      });
      for (const row of progressRows) {
        progressMap.set(row.problem_id, row);
      }
    }

    const topicCounts = new Map<string, number>();
    const mergedItems: AllProblemItem[] = [];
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

    for (const r of allRows) {
      const prog = progressMap.get(r.id);
      const status: ProgressStatus = prog?.status ?? "todo";
      const isBookmarked = Boolean(prog?.is_bookmarked);
      const topics = r.topics ?? [];
      const featuredCompanies = (r.featured_companies ?? []).filter(Boolean);
      const allCompanies = (r.all_companies ?? []).filter(Boolean);

      summary.total += 1;
      if (status === "solved") summary.solved += 1;
      else if (status === "attempted") summary.attempted += 1;
      else summary.todo += 1;
      if (isBookmarked) summary.bookmarked += 1;

      if (r.difficulty === "EASY") {
        summary.easyTotal += 1;
        if (status === "solved") summary.easySolved += 1;
      } else if (r.difficulty === "MEDIUM") {
        summary.mediumTotal += 1;
        if (status === "solved") summary.mediumSolved += 1;
      } else if (r.difficulty === "HARD") {
        summary.hardTotal += 1;
        if (status === "solved") summary.hardSolved += 1;
      }

      for (const t of topics) {
        topicCounts.set(t, (topicCounts.get(t) ?? 0) + 1);
      }

      mergedItems.push({
        id: r.id,
        slug: r.slug,
        title: r.title,
        difficulty: r.difficulty,
        acceptance_rate: Number(r.acceptance_rate),
        leetcode_url: r.leetcode_url || `https://leetcode.com/problems/${r.slug}/`,
        topics,
        company_count: Number(r.company_count ?? 0),
        avg_frequency: Number(r.avg_frequency ?? 0),
        max_frequency: Number(r.max_frequency ?? 0),
        timeframes: (r.timeframes ?? []).filter(Boolean),
        featured_companies: featuredCompanies,
        all_companies: allCompanies,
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
      if (featuredOnly && item.featured_companies.length === 0) return false;
      if (
        companyFilter &&
        !item.all_companies.some((c) => c.toLowerCase() === companyFilter)
      ) {
        return false;
      }
      if (
        topicFilter &&
        !item.topics.some((t) => t.toLowerCase() === topicFilter)
      ) {
        return false;
      }
      if (q) {
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchSlug = item.slug.toLowerCase().includes(q);
        const matchTopic = item.topics.some((t) => t.toLowerCase().includes(q));
        const matchCompany = item.all_companies.some((c) =>
          c.toLowerCase().includes(q)
        );
        if (!matchTitle && !matchSlug && !matchTopic && !matchCompany) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (sort === "max_freq_desc") {
        return b.max_frequency - a.max_frequency || b.company_count - a.company_count;
      }
      if (sort === "avg_freq_desc") {
        return b.avg_frequency - a.avg_frequency || b.company_count - a.company_count;
      }
      if (sort === "acceptance_desc") {
        return b.acceptance_rate - a.acceptance_rate || b.company_count - a.company_count;
      }
      if (sort === "difficulty_asc") {
        return DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty] || b.company_count - a.company_count;
      }
      if (sort === "title_asc") {
        return a.title.localeCompare(b.title);
      }
      return b.company_count - a.company_count || b.avg_frequency - a.avg_frequency;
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
      authenticated: Boolean(userId),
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
      err instanceof Error ? err.message : "Failed to load all questions",
      500
    );
  }
}
