import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseForRequest, jsonError } from "@/lib/supabase/api-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { supabase, user, userId, apiKeyError } = await createSupabaseForRequest(
      request,
      "read:profile"
    );
    if (apiKeyError) {
      return jsonError(apiKeyError, 403);
    }
    if (!userId) {
      return jsonError("Authentication required", 401);
    }

    const { data, error } = await supabase
      .from("profiles")
      .select(
        "id, email, full_name, username, target_role, daily_goal, leetcode_username, leetcode_auto_sync, leetcode_last_synced_at, created_at, updated_at"
      )
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      return jsonError(error.message, 500);
    }

    if (data) {
      return NextResponse.json({ profile: data });
    }

    const fallbackName =
      (user?.user_metadata?.full_name as string | undefined) ||
      user?.email?.split("@")[0] ||
      "DSA Learner";

    const { data: created, error: createError } = await supabase
      .from("profiles")
      .upsert(
        {
          id: userId,
          email: user?.email ?? null,
          full_name: fallbackName,
          target_role: "Software Engineer",
          daily_goal: 3,
        },
        { onConflict: "id" }
      )
      .select(
        "id, email, full_name, username, target_role, daily_goal, leetcode_username, leetcode_auto_sync, leetcode_last_synced_at, created_at, updated_at"
      )
      .single();

    if (createError) {
      return jsonError(createError.message, 500);
    }

    return NextResponse.json({ profile: created });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to load profile",
      500
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { supabase, user, userId, apiKeyError } = await createSupabaseForRequest(
      request,
      "read:profile"
    );
    if (apiKeyError) {
      return jsonError(apiKeyError, 403);
    }
    if (!userId) {
      return jsonError("Authentication required", 401);
    }

    const body = (await request.json().catch(() => null)) as {
      full_name?: unknown;
      username?: unknown;
      target_role?: unknown;
      daily_goal?: unknown;
      leetcode_username?: unknown;
      leetcode_auto_sync?: unknown;
    } | null;

    if (!body || typeof body !== "object") {
      return jsonError("Invalid JSON request body", 400);
    }

    const updates: Record<string, string | number | boolean | null> = {
      updated_at: new Date().toISOString(),
    };

    if (body.full_name !== undefined) {
      if (typeof body.full_name !== "string" || body.full_name.trim().length > 80) {
        return jsonError("full_name must be a string up to 80 characters", 400);
      }
      updates.full_name = body.full_name.trim() || null;
    }

    if (body.username !== undefined) {
      if (typeof body.username !== "string") {
        return jsonError("username must be a string", 400);
      }
      const cleaned = body.username.trim();
      if (cleaned && !/^[a-zA-Z0-9_-]{3,30}$/.test(cleaned)) {
        return jsonError(
          "username must be 3-30 chars (letters, numbers, _ or -)",
          400
        );
      }
      updates.username = cleaned || null;
    }

    if (body.target_role !== undefined) {
      if (typeof body.target_role !== "string" || body.target_role.trim().length > 80) {
        return jsonError("target_role must be a string up to 80 characters", 400);
      }
      updates.target_role = body.target_role.trim() || "Software Engineer";
    }

    if (body.daily_goal !== undefined) {
      const goal = Number(body.daily_goal);
      if (!Number.isInteger(goal) || goal < 1 || goal > 50) {
        return jsonError("daily_goal must be an integer between 1 and 50", 400);
      }
      updates.daily_goal = goal;
    }

    if (body.leetcode_username !== undefined) {
      if (typeof body.leetcode_username !== "string") {
        return jsonError("leetcode_username must be a string", 400);
      }
      const cleanedLc = body.leetcode_username.trim();
      if (cleanedLc && !/^[a-zA-Z0-9_-]{2,40}$/.test(cleanedLc)) {
        return jsonError(
          "leetcode_username must be 2-40 chars (letters, numbers, _ or -)",
          400
        );
      }
      updates.leetcode_username = cleanedLc || null;
    }

    if (body.leetcode_auto_sync !== undefined) {
      if (typeof body.leetcode_auto_sync !== "boolean") {
        return jsonError("leetcode_auto_sync must be a boolean", 400);
      }
      updates.leetcode_auto_sync = body.leetcode_auto_sync;
    }

    const { data, error } = await supabase
      .from("profiles")
      .upsert({ id: userId, email: user?.email ?? null, ...updates }, { onConflict: "id" })
      .select(
        "id, email, full_name, username, target_role, daily_goal, leetcode_username, leetcode_auto_sync, leetcode_last_synced_at, created_at, updated_at"
      )
      .single();

    if (error) {
      return jsonError(error.message, 400);
    }

    return NextResponse.json({ profile: data });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to update profile",
      500
    );
  }
}
