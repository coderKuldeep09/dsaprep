import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseForRequest, jsonError } from "@/lib/supabase/api-auth";
import type {
  Difficulty,
  ProgressStatus,
  TopProblemItem,
} from "@/types/database";

export const dynamic = "force-dynamic";

const VALID_DIFFICULTIES = new Set<Difficulty>(["EASY", "MEDIUM", "HARD"]);
const VALID_STATUSES = new Set<ProgressStatus>(["todo", "attempted", "solved"]);

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const rawDifficulty = (searchParams.get("difficulty") || "").trim().toUpperCase() as Difficulty;
    const difficultyFilter = VALID_DIFFICULTIES.has(rawDifficulty) ? rawDifficulty : null;

    const rawStatus = (searchParams.get("status") || "").trim().toLowerCase() as ProgressStatus;
    const statusFilter = VALID_STATUSES.has(rawStatus) ? rawStatus : null;

    const topicFilter = (searchParams.get("topic") || "").trim().toLowerCase();
    const bookmarkedOnly = searchParams.get("bookmarked") === "true";
    const q = (searchParams.get("q") || "").trim().toLowerCase();

    const rawLimit = Number(searchParams.get("limit") || "50");
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.trunc(rawLimit), 10), 100)
      : 50;

    const { supabase, userId, apiKeyError } = await createSupabaseForRequest(
      request,
      "read:problems"
    );
    if (apiKeyError) {
      return jsonError(apiKeyError, 401);
    }

    const { data: topRows, error } = await supabase
      .from("top_problems_summary")
      .select(
        "id, slug, title, difficulty, acceptance_rate, leetcode_url, topics, company_count, avg_frequency, top_companies"
      )
      .limit(limit);

    if (error) {
      return jsonError(error.message, 500);
    }

    const rows = topRows ?? [];
    const progressMap = new Map<
      number,
      {
        status: ProgressStatus;
        is_bookmarked: boolean;
        notes: string | null;
        solved_at: string | null;
      }
    >();

    if (userId && rows.length > 0) {
      const problemIds = rows.map((r) => r.id as number);
      const { data: progressRows } = await supabase
        .from("user_problem_progress")
        .select("problem_id, status, is_bookmarked, notes, solved_at")
        .eq("user_id", userId)
        .in("problem_id", problemIds);

      for (const p of progressRows ?? []) {
        progressMap.set(p.problem_id as number, p);
      }
    }

    const topicCounts = new Map<string, number>();
    const items: TopProblemItem[] = [];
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

    for (const r of rows) {
      const prog = progressMap.get(r.id as number);
      const status: ProgressStatus = prog?.status ?? "todo";
      const isBookmarked = Boolean(prog?.is_bookmarked);
      const topics = (r.topics as string[] | null) ?? [];
      const diff = r.difficulty as Difficulty;

      summary.total += 1;
      if (status === "solved") summary.solved += 1;
      else if (status === "attempted") summary.attempted += 1;
      else summary.todo += 1;
      if (isBookmarked) summary.bookmarked += 1;

      if (diff === "EASY") {
        summary.easyTotal += 1;
        if (status === "solved") summary.easySolved += 1;
      } else if (diff === "MEDIUM") {
        summary.mediumTotal += 1;
        if (status === "solved") summary.mediumSolved += 1;
      } else if (diff === "HARD") {
        summary.hardTotal += 1;
        if (status === "solved") summary.hardSolved += 1;
      }

      for (const t of topics) {
        topicCounts.set(t, (topicCounts.get(t) ?? 0) + 1);
      }

      const item: TopProblemItem = {
        id: r.id as number,
        slug: r.slug as string,
        title: r.title as string,
        difficulty: diff,
        acceptance_rate: Number(r.acceptance_rate),
        leetcode_url:
          (r.leetcode_url as string) || `https://leetcode.com/problems/${r.slug}/`,
        topics,
        company_count: Number(r.company_count),
        avg_frequency: Number(r.avg_frequency),
        top_companies: (r.top_companies as string[] | null) ?? [],
        status,
        is_bookmarked: isBookmarked,
        notes: prog?.notes ?? "",
        solved_at: prog?.solved_at ?? null,
      };

      if (difficultyFilter && item.difficulty !== difficultyFilter) continue;
      if (statusFilter && item.status !== statusFilter) continue;
      if (bookmarkedOnly && !item.is_bookmarked) continue;
      if (
        topicFilter &&
        !item.topics.some((t) => t.toLowerCase() === topicFilter)
      ) {
        continue;
      }
      if (q) {
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchSlug = item.slug.toLowerCase().includes(q);
        const matchTopic = item.topics.some((t) => t.toLowerCase().includes(q));
        const matchCompany = item.top_companies.some((c) =>
          c.toLowerCase().includes(q)
        );
        if (!matchTitle && !matchSlug && !matchTopic && !matchCompany) continue;
      }

      items.push(item);
    }

    const availableTopics = Array.from(topicCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([topic]) => topic);

    return NextResponse.json({
      limit,
      authenticated: Boolean(userId),
      summary,
      availableTopics,
      totalFiltered: items.length,
      items,
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to load top problems",
      500
    );
  }
}
