import { redirect } from "next/navigation";
import { SettingsClient, type SettingsTab } from "@/components/SettingsClient";
import { createClient } from "@/lib/supabase/server";
import type { UserApiKey, UserProfile } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: sessionData }, { data: profileData }, { data: keysData }] =
    await Promise.all([
      supabase.auth.getSession(),
      supabase
        .from("profiles")
        .select(
          "id, email, full_name, username, target_role, daily_goal, leetcode_username, leetcode_auto_sync, leetcode_last_synced_at"
        )
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("user_api_keys")
        .select("id, name, key_prefix, scopes, last_used_at, revoked_at, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

  const initialProfile: UserProfile = (profileData as UserProfile | null) ?? {
    id: user.id,
    email: user.email ?? null,
    full_name: (user.user_metadata?.full_name as string | undefined) ?? null,
    username: null,
    target_role: "Software Engineer",
    daily_goal: 3,
    leetcode_username: null,
    leetcode_auto_sync: true,
    leetcode_last_synced_at: null,
  };

  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000");

  const initialTab: SettingsTab =
    params.tab === "sync" || params.tab === "keys" || params.tab === "theme"
      ? params.tab
      : "profile";

  return (
    <SettingsClient
      userEmail={user.email ?? ""}
      initialProfile={initialProfile}
      initialKeys={(keysData ?? []) as UserApiKey[]}
      accessToken={sessionData.session?.access_token ?? null}
      publishableKey={publishableKey}
      appUrl={appUrl}
      initialTab={initialTab}
    />
  );
}
