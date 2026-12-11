import { createHash, randomBytes } from "node:crypto";
import { createClient as createSupabaseJsClient, type User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { createClient as createSsrClient } from "./server";

export type AuthMode = "cookie" | "bearer" | "api_key" | "anonymous";

export interface ApiAuthContext {
  supabase: Awaited<ReturnType<typeof createSsrClient>>;
  user: User | null;
  userId: string | null;
  authMode: AuthMode;
  scopes: string[];
  apiKeyError: string | null;
  usingServiceRole: boolean;
}

function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or Supabase public API key");
  }

  return {
    url,
    key,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || null,
  };
}

export function hashApiKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex");
}

export function generateApiKey(): {
  rawKey: string;
  keyPrefix: string;
  keyHash: string;
} {
  const secretPart = randomBytes(24).toString("base64url");
  const rawKey = `pp_live_${secretPart}`;
  return {
    rawKey,
    keyPrefix: rawKey.slice(0, 16),
    keyHash: hashApiKey(rawKey),
  };
}

export function hasRequiredScope(scopes: string[], requiredScope?: string): boolean {
  if (!requiredScope) return true;
  if (scopes.includes("*")) return true;
  return scopes.includes(requiredScope);
}

export async function createSupabaseForRequest(
  req?: Request,
  requiredScope?: string
): Promise<ApiAuthContext> {
  const { url, key, serviceRoleKey } = getSupabaseEnv();
  const rawApiKey = (req?.headers.get("x-api-key") || "").trim();
  const authHeader = req?.headers.get("authorization") ?? "";

  // 1. Standalone x-api-key flow when optional server SUPABASE_SERVICE_ROLE_KEY is configured
  if (rawApiKey && !authHeader.toLowerCase().startsWith("bearer ")) {
    if (serviceRoleKey) {
      const adminClient = createSupabaseJsClient(url, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const keyHash = hashApiKey(rawApiKey);
      const { data: keyRecord } = await adminClient
        .from("user_api_keys")
        .select("id, user_id, scopes, revoked_at")
        .eq("key_hash", keyHash)
        .maybeSingle();

      if (!keyRecord || keyRecord.revoked_at) {
        return {
          supabase: adminClient as unknown as Awaited<ReturnType<typeof createSsrClient>>,
          user: null,
          userId: null,
          authMode: "anonymous",
          scopes: [],
          apiKeyError: "Invalid or revoked x-api-key",
          usingServiceRole: false,
        };
      }

      const keyScopes = (keyRecord.scopes as string[] | null) ?? [];
      if (!hasRequiredScope(keyScopes, requiredScope)) {
        return {
          supabase: adminClient as unknown as Awaited<ReturnType<typeof createSsrClient>>,
          user: null,
          userId: keyRecord.user_id as string,
          authMode: "api_key",
          scopes: keyScopes,
          apiKeyError: `API key is missing required scope: ${requiredScope}`,
          usingServiceRole: true,
        };
      }

      await adminClient
        .from("user_api_keys")
        .update({ last_used_at: new Date().toISOString() })
        .eq("id", keyRecord.id);

      return {
        supabase: adminClient as unknown as Awaited<ReturnType<typeof createSsrClient>>,
        user: { id: keyRecord.user_id as string } as User,
        userId: keyRecord.user_id as string,
        authMode: "api_key",
        scopes: keyScopes,
        apiKeyError: null,
        usingServiceRole: true,
      };
    }

    const ssrAnon = await createSsrClient();
    const {
      data: { user },
    } = await ssrAnon.auth.getUser();

    if (!user) {
      return {
        supabase: ssrAnon,
        user: null,
        userId: null,
        authMode: "anonymous",
        scopes: [],
        apiKeyError:
          "Send Authorization: Bearer <jwt> with x-api-key (or set server SUPABASE_SERVICE_ROLE_KEY for standalone x-api-key auth).",
        usingServiceRole: false,
      };
    }
  }

  // 2. Bearer JWT flow (optionally verified & scoped by x-api-key)
  let supabase: Awaited<ReturnType<typeof createSsrClient>>;
  let user: User | null = null;
  let authMode: AuthMode = "anonymous";

  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const bearerClient = createSupabaseJsClient(url, key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
        global: {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      });
      const {
        data: { user: bearerUser },
      } = await bearerClient.auth.getUser(token);

      supabase = bearerClient as unknown as Awaited<ReturnType<typeof createSsrClient>>;
      user = bearerUser ?? null;
      authMode = user ? "bearer" : "anonymous";
    } else {
      supabase = await createSsrClient();
    }
  } else {
    supabase = await createSsrClient();
    const {
      data: { user: cookieUser },
    } = await supabase.auth.getUser();
    user = cookieUser ?? null;
    authMode = user ? "cookie" : "anonymous";
  }

  // Validate paired x-api-key against authenticated user's keys (RLS-enforced)
  if (user && rawApiKey) {
    const keyHash = hashApiKey(rawApiKey);
    const { data: keyRecord } = await supabase
      .from("user_api_keys")
      .select("id, scopes, revoked_at")
      .eq("user_id", user.id)
      .eq("key_hash", keyHash)
      .maybeSingle();

    if (!keyRecord || keyRecord.revoked_at) {
      return {
        supabase,
        user: null,
        userId: null,
        authMode: "anonymous",
        scopes: [],
        apiKeyError: "Invalid or revoked x-api-key for this account",
        usingServiceRole: false,
      };
    }

    const keyScopes = (keyRecord.scopes as string[] | null) ?? [];
    if (!hasRequiredScope(keyScopes, requiredScope)) {
      return {
        supabase,
        user: null,
        userId: user.id,
        authMode: "api_key",
        scopes: keyScopes,
        apiKeyError: `API key is missing required scope: ${requiredScope}`,
        usingServiceRole: false,
      };
    }

    await supabase
      .from("user_api_keys")
      .update({ last_used_at: new Date().toISOString() })
      .eq("id", keyRecord.id);

    return {
      supabase,
      user,
      userId: user.id,
      authMode: "api_key",
      scopes: keyScopes,
      apiKeyError: null,
      usingServiceRole: false,
    };
  }

  return {
    supabase,
    user,
    userId: user?.id ?? null,
    authMode,
    scopes: user ? ["*"] : [],
    apiKeyError: null,
    usingServiceRole: false,
  };
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}
