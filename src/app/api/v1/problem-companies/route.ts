import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseForRequest, jsonError } from "@/lib/supabase/api-auth";
import type { Timeframe } from "@/types/database";

export const dynamic = "force-dynamic";

interface CompanyLinkRow {
  frequency: number | string;
  timeframe: Timeframe;
  companies:
    | {
        id: number;
        slug: string;
        name: string;
        is_featured: boolean;
      }
    | Array<{
        id: number;
        slug: string;
        name: string;
        is_featured: boolean;
      }>
    | null;
}

export async function GET(request: NextRequest) {
  try {
    const problemId = Number(request.nextUrl.searchParams.get("problemId"));
    if (!Number.isInteger(problemId) || problemId <= 0) {
      return jsonError("Valid positive integer problemId is required", 400);
    }

    const { supabase } = await createSupabaseForRequest(request);
    const { data, error } = await supabase
      .from("company_problems")
      .select("frequency, timeframe, companies!inner(id, slug, name, is_featured)")
      .eq("problem_id", problemId)
      .order("frequency", { ascending: false });

    if (error) {
      return jsonError(error.message, 500);
    }

    const grouped = new Map<
      number,
      {
        id: number;
        slug: string;
        name: string;
        is_featured: boolean;
        max_frequency: number;
        timeframes: Array<{ timeframe: Timeframe; frequency: number }>;
      }
    >();

    for (const row of (data as CompanyLinkRow[] | null) ?? []) {
      const comp = Array.isArray(row.companies) ? row.companies[0] : row.companies;
      if (!comp) continue;

      const freq = Number(row.frequency);
      const existing = grouped.get(comp.id);
      if (existing) {
        existing.max_frequency = Math.max(existing.max_frequency, freq);
        existing.timeframes.push({ timeframe: row.timeframe, frequency: freq });
      } else {
        grouped.set(comp.id, {
          id: comp.id,
          slug: comp.slug,
          name: comp.name,
          is_featured: comp.is_featured,
          max_frequency: freq,
          timeframes: [{ timeframe: row.timeframe, frequency: freq }],
        });
      }
    }

    const companies = Array.from(grouped.values()).sort(
      (a, b) =>
        Number(b.is_featured) - Number(a.is_featured) ||
        b.max_frequency - a.max_frequency ||
        a.name.localeCompare(b.name)
    );

    return NextResponse.json({
      problemId,
      totalCompanies: companies.length,
      companies,
    });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to load problem companies",
      500
    );
  }
}
