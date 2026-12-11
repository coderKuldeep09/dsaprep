import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseForRequest, jsonError } from "@/lib/supabase/api-auth";
import type { ProgressStatus } from "@/types/database";

export const dynamic = "force-dynamic";

const VALID_STATUSES = new Set<ProgressStatus>(["todo", "attempted", "solved"]);

export async function GET(request: NextRequest) {
  try {
    const { supabase, userId, apiKeyError } = await createSupabaseForRequest(
      request,
      "read:problems"
    );
    if (apiKeyError) {
      return jsonError(apiKeyError, 403);
    }
    if (!userId) {
      return jsonError("Authentication required", 401);
    }

    const { searchParams } = request.nextUrl;
    const statusParam = (searchParams.get("status") || "").trim().toLowerCase() as ProgressStatus;
    const bookmarkedOnly = searchParams.get("bookmarked") === "true";
    const problemIdParam = searchParams.get("problemId");

    let query = supabase
      .from("user_problem_progress")
      .select(
        "problem_id, status, is_bookmarked, notes, solved_at, updated_at, problems(id, slug, title, difficulty, leetcode_url)"
      )
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(500);

    if (VALID_STATUSES.has(statusParam)) {
      query = query.eq("status", statusParam);
    }
    if (bookmarkedOnly) {
      query = query.eq("is_bookmarked", true);
    }
    if (problemIdParam && /^\d+$/.test(problemIdParam)) {
      query = query.eq("problem_id", Number(problemIdParam));
    }

    const { data, error } = await query;
    if (error) {
      return jsonError(error.message, 500);
    }

    return NextResponse.json({
      items: data ?? [],
      total: data?.length ?? 0,
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to load progress",
      500
    );
  }
}

async function upsertProgress(request: NextRequest) {
  try {
    const { supabase, userId, apiKeyError } = await createSupabaseForRequest(
      request,
      "write:progress"
    );
    if (apiKeyError) {
      return jsonError(apiKeyError, 403);
    }
    if (!userId) {
      return jsonError("Sign in required to save problem progress", 401);
    }

    const body = (await request.json().catch(() => null)) as {
      problem_id?: unknown;
      status?: unknown;
      is_bookmarked?: unknown;
      notes?: unknown;
    } | null;

    if (!body || typeof body !== "object") {
      return jsonError("Invalid JSON request body", 400);
    }

    const problemId = Number(body.problem_id);
    if (!Number.isInteger(problemId) || problemId <= 0) {
      return jsonError("Valid positive integer problem_id is required", 400);
    }

    if (body.status !== undefined && !VALID_STATUSES.has(body.status as ProgressStatus)) {
      return jsonError("status must be one of: todo, attempted, solved", 400);
    }

    if (body.is_bookmarked !== undefined && typeof body.is_bookmarked !== "boolean") {
      return jsonError("is_bookmarked must be a boolean", 400);
    }

    if (body.notes !== undefined) {
      if (typeof body.notes !== "string" || body.notes.length > 10000) {
        return jsonError("notes must be a string up to 10,000 characters", 400);
      }
    }

    const { data: existing, error: fetchError } = await supabase
      .from("user_problem_progress")
      .select("status, is_bookmarked, notes, solved_at")
      .eq("user_id", userId)
      .eq("problem_id", problemId)
      .maybeSingle();

    if (fetchError) {
      return jsonError(fetchError.message, 500);
    }

    const nextStatus: ProgressStatus =
      (body.status as ProgressStatus | undefined) ?? existing?.status ?? "todo";
    const nextBookmarked =
      body.is_bookmarked !== undefined
        ? body.is_bookmarked
        : Boolean(existing?.is_bookmarked);
    const nextNotes = body.notes !== undefined ? body.notes : (existing?.notes ?? "");
    const nextSolvedAt =
      nextStatus === "solved"
        ? existing?.solved_at ?? new Date().toISOString()
        : null;

    const { data, error } = await supabase
      .from("user_problem_progress")
      .upsert(
        {
          user_id: userId,
          problem_id: problemId,
          status: nextStatus,
          is_bookmarked: nextBookmarked,
          notes: nextNotes,
          solved_at: nextSolvedAt,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,problem_id" }
      )
      .select("problem_id, status, is_bookmarked, notes, solved_at, updated_at")
      .single();

    if (error) {
      return jsonError(error.message, 400);
    }

    return NextResponse.json({ progress: data });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to save progress",
      500
    );
  }
}

export async function POST(request: NextRequest) {
  return upsertProgress(request);
}

export async function PATCH(request: NextRequest) {
  return upsertProgress(request);
}
