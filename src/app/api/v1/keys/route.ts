import { NextResponse, type NextRequest } from "next/server";
import {
  createSupabaseForRequest,
  generateApiKey,
  jsonError,
} from "@/lib/supabase/api-auth";

export const dynamic = "force-dynamic";

const ALLOWED_SCOPES = new Set(["read:problems", "write:progress", "read:profile"]);

export async function GET(request: NextRequest) {
  try {
    const { supabase, userId, apiKeyError } = await createSupabaseForRequest(request);
    if (apiKeyError) {
      return jsonError(apiKeyError, 403);
    }
    if (!userId) {
      return jsonError("Authentication required", 401);
    }

    const { data, error } = await supabase
      .from("user_api_keys")
      .select("id, name, key_prefix, scopes, last_used_at, revoked_at, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      return jsonError(error.message, 500);
    }

    return NextResponse.json({ keys: data ?? [] });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to load API keys",
      500
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase, userId, apiKeyError } = await createSupabaseForRequest(request);
    if (apiKeyError) {
      return jsonError(apiKeyError, 403);
    }
    if (!userId) {
      return jsonError("Authentication required", 401);
    }

    const body = (await request.json().catch(() => null)) as {
      name?: unknown;
      scopes?: unknown;
    } | null;

    const rawName = typeof body?.name === "string" ? body.name.trim() : "";
    if (rawName.length < 2 || rawName.length > 64) {
      return jsonError("Key name must be between 2 and 64 characters", 400);
    }

    const requestedScopes = Array.isArray(body?.scopes)
      ? body.scopes.filter((s): s is string => typeof s === "string" && ALLOWED_SCOPES.has(s))
      : ["read:problems", "write:progress"];

    const scopes =
      requestedScopes.length > 0
        ? Array.from(new Set(requestedScopes))
        : ["read:problems", "write:progress"];

    const { rawKey, keyPrefix, keyHash } = generateApiKey();

    const { data, error } = await supabase
      .from("user_api_keys")
      .insert({
        user_id: userId,
        name: rawName,
        key_prefix: keyPrefix,
        key_hash: keyHash,
        scopes,
      })
      .select("id, name, key_prefix, scopes, last_used_at, revoked_at, created_at")
      .single();

    if (error) {
      return jsonError(error.message, 400);
    }

    return NextResponse.json({ key: data, rawKey }, { status: 201 });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to create API key",
      500
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { supabase, userId, apiKeyError } = await createSupabaseForRequest(request);
    if (apiKeyError) {
      return jsonError(apiKeyError, 403);
    }
    if (!userId) {
      return jsonError("Authentication required", 401);
    }

    const idParam = (request.nextUrl.searchParams.get("id") || "").trim();
    const permanent = request.nextUrl.searchParams.get("permanent") === "true";

    let keyId = idParam;
    if (!keyId) {
      const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
      if (typeof body?.id === "string") {
        keyId = body.id.trim();
      }
    }

    if (!keyId) {
      return jsonError("API key id is required", 400);
    }

    if (permanent) {
      const { error } = await supabase
        .from("user_api_keys")
        .delete()
        .eq("id", keyId)
        .eq("user_id", userId);

      if (error) {
        return jsonError(error.message, 400);
      }
      return NextResponse.json({ ok: true, id: keyId, deleted: true });
    }

    const { data, error } = await supabase
      .from("user_api_keys")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", keyId)
      .eq("user_id", userId)
      .select("id, name, key_prefix, scopes, last_used_at, revoked_at, created_at")
      .maybeSingle();

    if (error) {
      return jsonError(error.message, 400);
    }
    if (!data) {
      return jsonError("API key not found", 404);
    }

    return NextResponse.json({ ok: true, key: data });
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to revoke API key",
      500
    );
  }
}
