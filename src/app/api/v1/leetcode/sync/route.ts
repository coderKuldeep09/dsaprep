import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseForRequest } from "@/lib/supabase/api-auth";
import type { ProgressStatus } from "@/types/database";

export const dynamic = "force-dynamic";

function corsHeaders(origin: string | null): HeadersInit {
  const allowedOrigin =
    origin &&
    (origin === "https://leetcode.com" ||
      origin.startsWith("chrome-extension://") ||
      origin.startsWith("http://localhost:") ||
      origin.endsWith(".vercel.app"))
      ? origin
      : "https://leetcode.com";

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key",
    Vary: "Origin",
  };
}

function normalizeSlug(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  const match = trimmed.match(/leetcode\.com\/problems\/([^/?#]+)/);
  if (match?.[1]) return match[1].replace(/\/+$/, "");
  return trimmed.replace(/^\/+|\/+$/g, "");
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(request.headers.get("origin")),
  });
}

export async function GET(request: NextRequest) {
  const headers = corsHeaders(request.headers.get("origin"));
  try {
    const { supabase, userId, apiKeyError } = await createSupabaseForRequest(
      request,
      "read:problems"
    );
    if (apiKeyError) {
      return NextResponse.json({ error: apiKeyError }, { status: 403, headers });
    }
    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401, headers }
      );
    }

    const [{ data: profile }, { count: solvedCount }] = await Promise.all([
      supabase
        .from("profiles")
        .select("leetcode_username, leetcode_auto_sync, leetcode_last_synced_at")
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("user_problem_progress")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("status", "solved"),
    ]);

    return NextResponse.json(
      {
        leetcode_username: profile?.leetcode_username ?? null,
        leetcode_auto_sync: profile?.leetcode_auto_sync ?? true,
        leetcode_last_synced_at: profile?.leetcode_last_synced_at ?? null,
        solved_count: solvedCount ?? 0,
      },
      { headers }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to load sync status",
      },
      { status: 500, headers }
    );
  }
}

export async function POST(request: NextRequest) {
  const headers = corsHeaders(request.headers.get("origin"));
  try {
    const { supabase, userId, apiKeyError } = await createSupabaseForRequest(
      request,
      "write:progress"
    );
    if (apiKeyError) {
      return NextResponse.json({ error: apiKeyError }, { status: 403, headers });
    }
    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401, headers }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      slug?: unknown;
      slugs?: unknown;
      status?: unknown;
      leetcode_username?: unknown;
    } | null;

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400, headers }
      );
    }

    const rawSlugs: string[] = [];
    if (typeof body.slug === "string" && body.slug.trim()) {
      rawSlugs.push(body.slug);
    }
    if (Array.isArray(body.slugs)) {
      for (const s of body.slugs) {
        if (typeof s === "string" && s.trim()) {
          rawSlugs.push(s);
        }
      }
    }

    const uniqueSlugs = Array.from(
      new Set(rawSlugs.map(normalizeSlug).filter(Boolean))
    );

    if (uniqueSlugs.length === 0) {
      return NextResponse.json(
        { error: "Provide at least one LeetCode problem slug or URL" },
        { status: 400, headers }
      );
    }

    const targetStatus: ProgressStatus =
      body.status === "attempted" ? "attempted" : "solved";
    const nowIso = new Date().toISOString();

    // Look up matching problems in batches
    const matchedProblems: Array<{ id: number; slug: string; title: string }> = [];
    for (let i = 0; i < uniqueSlugs.length; i += 250) {
      const batch = uniqueSlugs.slice(i, i + 250);
      const { data: probs, error: pErr } = await supabase
        .from("problems")
        .select("id, slug, title")
        .in("slug", batch);

      if (pErr) {
        return NextResponse.json({ error: pErr.message }, { status: 500, headers });
      }
      if (probs) {
        matchedProblems.push(...probs);
      }
    }

    if (matchedProblems.length === 0) {
      return NextResponse.json(
        {
          ok: true,
          syncedCount: 0,
          matchedSlugs: [],
          message: "No matching problems found in PrepPulse catalog.",
        },
        { headers }
      );
    }

    // Fetch existing progress so bookmarks & notes are preserved
    const matchedIds = matchedProblems.map((p) => p.id);
    const existingMap = new Map<
      number,
      { is_bookmarked: boolean; notes: string | null; solved_at: string | null }
    >();

    for (let i = 0; i < matchedIds.length; i += 250) {
      const batchIds = matchedIds.slice(i, i + 250);
      const { data: existingRows } = await supabase
        .from("user_problem_progress")
        .select("problem_id, is_bookmarked, notes, solved_at")
        .eq("user_id", userId)
        .in("problem_id", batchIds);

      for (const row of existingRows ?? []) {
        existingMap.set(row.problem_id as number, {
          is_bookmarked: Boolean(row.is_bookmarked),
          notes: row.notes,
          solved_at: row.solved_at,
        });
      }
    }

    const upsertRows = matchedProblems.map((p) => {
      const prev = existingMap.get(p.id);
      return {
        user_id: userId,
        problem_id: p.id,
        status: targetStatus,
        is_bookmarked: prev?.is_bookmarked ?? false,
        notes: prev?.notes ?? "",
        solved_at: targetStatus === "solved" ? (prev?.solved_at ?? nowIso) : null,
        updated_at: nowIso,
      };
    });

    for (let i = 0; i < upsertRows.length; i += 250) {
      const chunk = upsertRows.slice(i, i + 250);
      const { error: upsertErr } = await supabase
        .from("user_problem_progress")
        .upsert(chunk, { onConflict: "user_id,problem_id" });
      if (upsertErr) {
        return NextResponse.json(
          { error: upsertErr.message },
          { status: 400, headers }
        );
      }
    }

    const profileUpdate: Record<string, string | boolean> = {
      leetcode_last_synced_at: nowIso,
      updated_at: nowIso,
    };
    if (
      typeof body.leetcode_username === "string" &&
      /^[a-zA-Z0-9_-]{2,40}$/.test(body.leetcode_username.trim())
    ) {
      profileUpdate.leetcode_username = body.leetcode_username.trim();
    }

    await supabase
      .from("profiles")
      .update(profileUpdate)
      .eq("id", userId);

    return NextResponse.json(
      {
        ok: true,
        syncedCount: matchedProblems.length,
        matchedSlugs: matchedProblems.map((p) => p.slug),
        lastSyncedAt: nowIso,
      },
      { headers }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to sync LeetCode progress",
      },
      { status: 500, headers }
    );
  }
}
