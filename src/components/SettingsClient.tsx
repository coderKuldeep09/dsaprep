"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Palette,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
} from "lucide-react";
import type { UserApiKey, UserProfile } from "@/types/database";
import { AppShell } from "./AppShell";
import { ACCENT_OPTIONS, useTheme } from "./ThemeProvider";

export type SettingsTab = "profile" | "sync" | "keys" | "theme";

interface SettingsClientProps {
  userEmail: string;
  initialProfile: UserProfile;
  initialKeys: UserApiKey[];
  accessToken: string | null;
  publishableKey: string;
  appUrl: string;
  initialTab?: SettingsTab;
}

const TABS: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
  { id: "profile", label: "Profile & Goal", icon: <UserCheck className="h-3.5 w-3.5" /> },
  { id: "sync", label: "LeetCode Sync", icon: <Link2 className="h-3.5 w-3.5" /> },
  { id: "keys", label: "API Keys & Auth", icon: <KeyRound className="h-3.5 w-3.5" /> },
  { id: "theme", label: "Theme & Accent", icon: <Palette className="h-3.5 w-3.5" /> },
];

export function SettingsClient({
  userEmail,
  initialProfile,
  initialKeys,
  accessToken,
  publishableKey,
  appUrl,
  initialTab = "profile",
}: SettingsClientProps) {
  const { theme, accent, setTheme, setAccent } = useTheme();
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);

  const [fullName, setFullName] = useState(initialProfile.full_name ?? "");
  const [username, setUsername] = useState(initialProfile.username ?? "");
  const [targetRole, setTargetRole] = useState(
    initialProfile.target_role || "Software Engineer"
  );
  const [dailyGoal, setDailyGoal] = useState(String(initialProfile.daily_goal || 3));
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [leetcodeUsername, setLeetcodeUsername] = useState(
    initialProfile.leetcode_username ?? ""
  );
  const [leetcodeAutoSync, setLeetcodeAutoSync] = useState(
    initialProfile.leetcode_auto_sync ?? true
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(
    initialProfile.leetcode_last_synced_at
  );
  const [savingLeetCode, setSavingLeetCode] = useState(false);
  const [lcMsg, setLcMsg] = useState<string | null>(null);
  const [lcErr, setLcErr] = useState<string | null>(null);
  const [bulkSlugsText, setBulkSlugsText] = useState("");
  const [syncingBulk, setSyncingBulk] = useState(false);

  const [keys, setKeys] = useState<UserApiKey[]>(initialKeys);
  const [newKeyName, setNewKeyName] = useState("");
  const [creatingKey, setCreatingKey] = useState(false);
  const [createdRawKey, setCreatedRawKey] = useState<string | null>(null);
  const [keyErr, setKeyErr] = useState<string | null>(null);

  const [showJwt, setShowJwt] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    setProfileErr(null);

    try {
      const res = await fetch("/api/v1/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          username,
          target_role: targetRole,
          daily_goal: Number(dailyGoal),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setProfileErr(json.error || "Failed to save profile");
        return;
      }
      setProfileMsg("Profile and daily goal saved.");
    } catch {
      setProfileErr("Network error while updating profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveLeetCodeLink(e: React.FormEvent) {
    e.preventDefault();
    setSavingLeetCode(true);
    setLcMsg(null);
    setLcErr(null);

    try {
      const res = await fetch("/api/v1/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leetcode_username: leetcodeUsername.trim(),
          leetcode_auto_sync: leetcodeAutoSync,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLcErr(json.error || "Failed to link LeetCode handle");
        return;
      }
      setLcMsg(
        leetcodeUsername.trim()
          ? `Linked LeetCode handle @${leetcodeUsername.trim()}.`
          : "Unlinked LeetCode handle."
      );
    } catch {
      setLcErr("Network error while saving LeetCode handle.");
    } finally {
      setSavingLeetCode(false);
    }
  }

  async function handleBulkSync(e: React.FormEvent) {
    e.preventDefault();
    setLcMsg(null);
    setLcErr(null);

    const slugs = bulkSlugsText
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (slugs.length === 0) {
      setLcErr("Paste at least one problem slug or URL (e.g. two-sum).");
      return;
    }

    setSyncingBulk(true);
    try {
      const res = await fetch("/api/v1/leetcode/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slugs,
          status: "solved",
          leetcode_username: leetcodeUsername.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLcErr(json.error || "Failed to sync solved questions");
        return;
      }
      setLastSyncedAt(json.lastSyncedAt ?? new Date().toISOString());
      setBulkSlugsText("");
      setLcMsg(`Synced ${json.syncedCount} solved question(s) to your account.`);
    } catch {
      setLcErr("Network error during sync.");
    } finally {
      setSyncingBulk(false);
    }
  }

  function downloadUserscript() {
    const token = accessToken || "<PASTE_YOUR_BEARER_JWT>";
    const cleanBase = appUrl.replace(/\/+$/, "");
    const script = `// ==UserScript==
// @name         PrepPulse LeetCode Auto-Sync
// @namespace    preppulse.local
// @version      1.0.0
// @description  Auto-mark Accepted LeetCode problems as Solved in PrepPulse
// @match        https://leetcode.com/problems/*
// @grant        GM_xmlhttpRequest
// ==/UserScript==

(function () {
  const APP_URL = "${cleanBase}";
  const BEARER = "${token}";
  const LC_USER = "${leetcodeUsername.trim()}";
  const synced = new Set();

  function syncSlug(slug) {
    if (synced.has(slug)) return;
    synced.add(slug);
    GM_xmlhttpRequest({
      method: "POST",
      url: APP_URL + "/api/v1/leetcode/sync",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + BEARER
      },
      data: JSON.stringify({ slug: slug, status: "solved", leetcode_username: LC_USER || undefined })
    });
  }

  setInterval(function () {
    const m = window.location.pathname.match(/^\\/problems\\/([^/]+)/);
    const el = document.querySelector('[data-e2e-locator="submission-result"]');
    if (m && el && (el.textContent || "").trim() === "Accepted") {
      syncSlug(m[1].toLowerCase());
    }
  }, 2500);
})();
`;
    const blob = new Blob([script], { type: "text/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "preppulse-leetcode-sync.user.js";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleCreateKey(e: React.FormEvent) {
    e.preventDefault();
    setCreatingKey(true);
    setKeyErr(null);
    setCreatedRawKey(null);

    try {
      const res = await fetch("/api/v1/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newKeyName.trim(),
          scopes: ["read:problems", "write:progress", "read:profile"],
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setKeyErr(json.error || "Failed to create API key");
        return;
      }
      setKeys((prev) => [json.key, ...prev]);
      setCreatedRawKey(json.rawKey);
      setNewKeyName("");
    } catch {
      setKeyErr("Network error while generating API key.");
    } finally {
      setCreatingKey(false);
    }
  }

  async function handleRevokeOrDelete(keyId: string, permanent: boolean) {
    setKeyErr(null);
    try {
      const res = await fetch(
        `/api/v1/keys?id=${encodeURIComponent(keyId)}${permanent ? "&permanent=true" : ""}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) {
        setKeyErr(json.error || "Unable to update API key");
        return;
      }

      if (permanent) {
        setKeys((prev) => prev.filter((k) => k.id !== keyId));
      } else {
        setKeys((prev) => prev.map((k) => (k.id === keyId ? json.key : k)));
      }
    } catch {
      setKeyErr("Network error while revoking key.");
    }
  }

  const maskedJwt = accessToken
    ? `${accessToken.slice(0, 18)}••••••••••••••••••••${accessToken.slice(-10)}`
    : "Sign in again to refresh token";

  const curlSnippet = `curl -s "${appUrl}/api/v1/problems?company=google&timeframe=30d" \\\n  -H "Authorization: Bearer ${
    accessToken ? (showJwt ? accessToken : "<YOUR_BEARER_JWT>") : "<YOUR_BEARER_JWT>"
  }" \\\n  -H "x-api-key: <YOUR_PP_LIVE_KEY>"`;

  return (
    <AppShell
      userEmail={userEmail}
      userName={fullName || userEmail.split("@")[0]}
      activeNav="settings"
      title="Settings & Integrations"
      subtitle="Manage your profile, LeetCode sync, API keys, and workspace theme"
    >
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Clean Section Tabs */}
        <div
          className="inline-flex flex-wrap gap-1 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5"
          role="tablist"
        >
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.id)}
                style={
                  active
                    ? {
                        backgroundColor: "var(--accent-soft)",
                        color: "var(--accent-text)",
                      }
                    : undefined
                }
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition ${
                  active
                    ? ""
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Profile & Goal */}
        {activeTab === "profile" && (
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Account & Daily Goal
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Solved problems, notes, and bookmarks are private to{" "}
              <span className="font-medium text-[var(--text-primary)]">{userEmail}</span>.
            </p>

            {profileErr && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                {profileErr}
              </div>
            )}
            {profileMsg && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                {profileMsg}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--text-primary)]">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--text-primary)]">
                    Username
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. alex_dsa"
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--text-primary)]">
                    Target Role
                  </label>
                  <input
                    type="text"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--text-primary)]">
                    Daily Problem Goal
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={dailyGoal}
                    onChange={(e) => setDailyGoal(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                style={{ backgroundColor: "var(--accent)" }}
                className="rounded-xl px-4 py-2 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-60"
              >
                {savingProfile ? "Saving..." : "Save Profile"}
              </button>
            </form>
          </section>
        )}

        {/* Tab 2: LeetCode Auto-Sync */}
        {activeTab === "sync" && (
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                LeetCode Account & Auto-Sync
              </h2>
              {leetcodeUsername.trim() && (
                <a
                  href={`https://leetcode.com/u/${leetcodeUsername.trim()}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "var(--accent-text)" }}
                  className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                >
                  @{leetcodeUsername.trim()}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Link your LeetCode handle and enable browser sync so solved questions update PrepPulse automatically.
            </p>

            {lcErr && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                {lcErr}
              </div>
            )}
            {lcMsg && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                {lcMsg}
              </div>
            )}

            <form onSubmit={handleSaveLeetCodeLink} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-primary)]">
                  LeetCode Username
                </label>
                <input
                  type="text"
                  value={leetcodeUsername}
                  onChange={(e) => setLeetcodeUsername(e.target.value)}
                  placeholder="e.g. your_leetcode_handle"
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={leetcodeAutoSync}
                  onChange={(e) => setLeetcodeAutoSync(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                Auto-refresh dashboard when switching back from LeetCode
              </label>

              {lastSyncedAt && (
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Last synced: {new Date(lastSyncedAt).toLocaleString()}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={savingLeetCode}
                  style={{ backgroundColor: "var(--accent)" }}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-60"
                >
                  {savingLeetCode ? "Saving..." : "Save LeetCode Link"}
                </button>
                <button
                  type="button"
                  onClick={downloadUserscript}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Userscript (.user.js)
                </button>
              </div>
            </form>

            <div className="mt-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
              <div className="font-semibold text-[var(--text-primary)]">
                Chrome Extension Setup:
              </div>
              <ol className="mt-1.5 list-inside list-decimal space-y-1">
                <li>
                  Open <code className="font-mono">chrome://extensions</code> and enable{" "}
                  <strong className="text-[var(--text-primary)]">Developer mode</strong>.
                </li>
                <li>
                  Click <strong className="text-[var(--text-primary)]">Load unpacked</strong> and select{" "}
                  <code className="font-mono">public/leetcode-extension</code>.
                </li>
                <li>
                  Paste your <strong className="text-[var(--text-primary)]">Bearer JWT Token</strong> (from the{" "}
                  <button
                    type="button"
                    onClick={() => setActiveTab("keys")}
                    className="underline"
                  >
                    API Keys & Auth
                  </button>{" "}
                  tab) and click Save.
                </li>
              </ol>
            </div>

            <form
              onSubmit={handleBulkSync}
              className="mt-6 space-y-2.5 border-t border-[var(--border-hairline)] pt-5"
            >
              <label className="block text-xs font-medium text-[var(--text-primary)]">
                Quick Sync Solved Problems (Slugs or URLs)
              </label>
              <textarea
                rows={3}
                value={bulkSlugsText}
                onChange={(e) => setBulkSlugsText(e.target.value)}
                placeholder="two-sum, lru-cache, https://leetcode.com/problems/merge-intervals/"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                disabled={syncingBulk}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {syncingBulk ? "Syncing..." : "Sync Solved Now"}
              </button>
            </form>
          </section>
        )}

        {/* Tab 3: API Keys & Auth */}
        {activeTab === "keys" && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Bearer Token & Publishable Key
                </h2>
              </div>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Use your Bearer JWT for the Chrome Extension, Userscript, or `/api/v1/*` requests.
              </p>

              <div className="mt-4 space-y-4">
                <div>
                  <div className="mb-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                    Active Bearer JWT Token
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                    <code className="min-w-0 flex-1 truncate font-mono text-xs text-[var(--text-primary)]">
                      {accessToken ? (showJwt ? accessToken : maskedJwt) : maskedJwt}
                    </code>
                    {accessToken && (
                      <>
                        <button
                          type="button"
                          onClick={() => setShowJwt((s) => !s)}
                          className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                          aria-label="Toggle token visibility"
                        >
                          {showJwt ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText("jwt", accessToken)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          {copiedId === "jwt" ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-500" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div>
                  <div className="mb-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                    Supabase Publishable Key
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2">
                    <code className="min-w-0 flex-1 truncate font-mono text-xs text-[var(--text-primary)]">
                      {publishableKey}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyText("pub", publishableKey)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      {copiedId === "pub" ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-500" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                    <span>cURL Example</span>
                    <button
                      type="button"
                      onClick={() => copyText("curl", curlSnippet)}
                      style={{ color: "var(--accent-text)" }}
                      className="hover:underline"
                    >
                      {copiedId === "curl" ? "Copied" : "Copy cURL"}
                    </button>
                  </div>
                  <pre className="overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 font-mono text-[11px] leading-relaxed text-[var(--text-primary)]">
                    {curlSnippet}
                  </pre>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Personal Authorization Keys (`pp_live_*`)
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                SHA-256 hashed keys stored in Postgres (`user_api_keys`). Secrets appear once when generated.
              </p>

              {keyErr && (
                <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                  {keyErr}
                </div>
              )}

              {createdRawKey && (
                <div className="mt-3 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                  <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                    Copy your new authorization key now:
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-lg bg-white/80 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:bg-slate-950/60 dark:text-emerald-200">
                      {createdRawKey}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyText("new-key", createdRawKey)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                    >
                      {copiedId === "new-key" ? "Copied" : "Copy Key"}
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleCreateKey} className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={64}
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="Key label (e.g. CLI Sync Script)"
                  className="flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="submit"
                  disabled={creatingKey}
                  style={{ backgroundColor: "var(--accent)" }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {creatingKey ? "Generating..." : "Generate Key"}
                </button>
              </form>

              <div className="mt-4 divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)]">
                {keys.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[var(--text-secondary)]">
                    No personal API keys created yet.
                  </div>
                ) : (
                  keys.map((k) => {
                    const isRevoked = Boolean(k.revoked_at);
                    return (
                      <div
                        key={k.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {k.name}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                                isRevoked
                                  ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                              }`}
                            >
                              {isRevoked ? "Revoked" : "Active"}
                            </span>
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-[var(--text-secondary)]">
                            {k.key_prefix}•••• · {k.scopes.join(", ")}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {!isRevoked && (
                            <button
                              type="button"
                              onClick={() => handleRevokeOrDelete(k.id, false)}
                              className="rounded-lg border border-[var(--border-hairline)] px-2.5 py-1 text-xs font-medium text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-500/10"
                            >
                              Revoke
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRevokeOrDelete(k.id, true)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                            title="Delete key record"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        )}

        {/* Tab 4: Theme & Accent */}
        {activeTab === "theme" && (
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Workspace Theme & Accent
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Customize Light/Dark mode and accent palette across PrepPulse.
            </p>

            <div className="mt-5 space-y-5">
              <div>
                <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                  Color Mode
                </div>
                <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
                  <button
                    type="button"
                    onClick={() => setTheme("light")}
                    style={
                      theme === "light"
                        ? {
                            backgroundColor: "var(--accent-soft)",
                            borderColor: "var(--accent)",
                            color: "var(--accent-text)",
                          }
                        : undefined
                    }
                    className={`rounded-xl border px-4 py-2.5 text-xs font-medium transition ${
                      theme === "light"
                        ? ""
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                    }`}
                  >
                    Light Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme("dark")}
                    style={
                      theme === "dark"
                        ? {
                            backgroundColor: "var(--accent-soft)",
                            borderColor: "var(--accent)",
                            color: "var(--accent-text)",
                          }
                        : undefined
                    }
                    className={`rounded-xl border px-4 py-2.5 text-xs font-medium transition ${
                      theme === "dark"
                        ? ""
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                    }`}
                  >
                    Dark Mode
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                  Accent Color
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {ACCENT_OPTIONS.map((opt) => {
                    const active = accent === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAccent(opt.id)}
                        className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                          active
                            ? "border-[var(--text-primary)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: opt.swatch }}
                        />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
