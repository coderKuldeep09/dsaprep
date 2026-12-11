import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseForRequest, jsonError } from "@/lib/supabase/api-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const q = (searchParams.get("q") || "").trim();
    const featuredOnly = searchParams.get("featured") === "true";
    const rawLimit = Number(searchParams.get("limit") || "500");
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.trunc(rawLimit), 1), 500)
      : 500;

    const { supabase } = await createSupabaseForRequest(request);
    let query = supabase
      .from("companies")
      .select("id, slug, name, problem_count, thirty_days_count, is_featured")
      .order("problem_count", { ascending: false })
      .order("name", { ascending: true })
      .limit(limit);

    if (featuredOnly) {
      query = query.eq("is_featured", true);
    }

    if (q) {
      query = query.ilike("name", `%${q}%`);
    }

    const { data, error } = await query;
    if (error) {
      return jsonError(error.message, 500);
    }

    return NextResponse.json({
      companies: data ?? [],
      total: data?.length ?? 0,
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to load companies",
      500
    );
  }
}
