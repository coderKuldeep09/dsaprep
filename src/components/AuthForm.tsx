"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Code2, Lock, Mail, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ThemeToggle } from "./ThemeToggle";

interface AuthFormProps {
  mode: "login" | "signup";
  initialError?: string | null;
}

interface EnabledProviders {
  google: boolean;
  github: boolean;
}

export function AuthForm({ mode, initialError = null }: AuthFormProps) {
  const router = useRouter();
  const isSignup = mode === "signup";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthProvider, setOauthProvider] = useState<"google" | "github" | null>(
    null
  );
  const [enabledOAuth, setEnabledOAuth] = useState<EnabledProviders | null>(null);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!url || !key) return;

    fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.external) return;
        setEnabledOAuth({
          google: Boolean(json.external.google),
          github: Boolean(json.external.github),
        });
      })
      .catch(() => {
        // Ignore network errors while checking optional OAuth providers
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleOAuth(provider: "google" | "github") {
    setError(null);
    setNotice(null);

    if (enabledOAuth && !enabledOAuth[provider]) {
      const label = provider === "google" ? "Google" : "GitHub";
      setError(
        `${label} OAuth is not enabled in your Supabase project yet. Use Email & Password below, or enable ${label} inside Supabase Dashboard -> Authentication -> Providers.`
      );
      return;
    }

    setOauthProvider(provider);
    try {
      const supabase = createClient();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/confirm?next=/`,
        },
      });
      if (oauthError) {
        setError(oauthError.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "OAuth sign-in failed");
    } finally {
      setOauthProvider(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      const supabase = createClient();

      if (isSignup) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim() || email.trim().split("@")[0],
            },
            emailRedirectTo: `${window.location.origin}/auth/confirm`,
          },
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (data.session) {
          router.push("/");
          router.refresh();
          return;
        }

        setNotice(
          `Confirmation link sent to ${email.trim()}. Check your inbox (or spam) and click the link to activate your account. Tip: For instant local testing without email confirmation, toggle off "Confirm email" in Supabase Dashboard -> Authentication -> Providers -> Email.`
        );
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (signInError) {
          setError(signInError.message);
          return;
        }

        router.push("/");
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  const anyOAuthEnabled =
    enabledOAuth === null || enabledOAuth.google || enabledOAuth.github;

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[var(--bg-canvas)] px-4 py-6 sm:px-6">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-xs"
            style={{ backgroundColor: "var(--accent)" }}
          >
            <Code2 className="h-4 w-4" />
          </span>
          <span className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
            PrepPulse
          </span>
        </Link>
        <ThemeToggle />
      </div>

      <div className="mx-auto my-8 w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xs sm:p-8">
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            {isSignup ? "Create your personal tracker" : "Welcome back"}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {isSignup
              ? "Every user gets an isolated DSA progress tracker, bookmarks, notes, and API keys."
              : "Sign in to access your solved problems, bookmarks, and notes."}
          </p>
        </div>

        {/* OAuth Providers (only active when enabled in Supabase) */}
        {anyOAuthEnabled ? (
          <>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={oauthProvider !== null || loading}
                onClick={() => handleOAuth("google")}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-subtle)] disabled:opacity-60"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
                  />
                </svg>
                {oauthProvider === "google" ? "Redirecting..." : "Google"}
              </button>

              <button
                type="button"
                disabled={oauthProvider !== null || loading}
                onClick={() => handleOAuth("github")}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-subtle)] disabled:opacity-60"
              >
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2.17c-3.2.7-3.87-1.35-3.87-1.35-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.38-5.26 5.67.41.36.78 1.07.78 2.15v3.19c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
                </svg>
                {oauthProvider === "github" ? "Redirecting..." : "GitHub"}
              </button>
            </div>

            <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
              <div className="h-px flex-1 bg-[var(--border-hairline)]" />
              <span>or continue with email</span>
              <div className="h-px flex-1 bg-[var(--border-hairline)]" />
            </div>
          </>
        ) : (
          <div className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[11px] text-[var(--text-secondary)]">
            Sign {isSignup ? "up" : "in"} with your email and password below. (Google/GitHub OAuth can be enabled anytime in Supabase Dashboard.)
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </div>
        )}

        {notice && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {isSignup && (
            <div className="space-y-1.5">
              <label
                htmlFor="full-name"
                className="block text-xs font-medium text-[var(--text-primary)]"
              >
                Full Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-secondary)]" />
                <input
                  id="full-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-secondary)]" />
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="password"
                className="block text-xs font-medium text-[var(--text-primary)]"
              >
                Password
              </label>
              {!isSignup && (
                <Link
                  href="/forgot-password"
                  style={{ color: "var(--accent-text)" }}
                  className="text-xs font-medium hover:underline"
                >
                  Forgot password?
                </Link>
              )}
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-secondary)]" />
              <input
                id="password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || oauthProvider !== null}
            style={{ backgroundColor: "var(--accent)" }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {loading
              ? isSignup
                ? "Creating account..."
                : "Signing in..."
              : isSignup
                ? "Create Account"
                : "Sign In"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-6 border-t border-[var(--border-hairline)] pt-4 text-center text-xs text-[var(--text-secondary)]">
          {isSignup ? (
            <>
              Already have an account?{" "}
              <Link
                href="/login"
                style={{ color: "var(--accent-text)" }}
                className="font-medium hover:underline"
              >
                Sign in
              </Link>
            </>
          ) : (
            <>
              New to PrepPulse?{" "}
              <Link
                href="/signup"
                style={{ color: "var(--accent-text)" }}
                className="font-medium hover:underline"
              >
                Create an account
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-md text-center text-xs text-[var(--text-secondary)]">
        <Link href="/" className="hover:text-[var(--text-primary)] hover:underline">
          ← Browse company questions without signing in
        </Link>
      </div>
    </div>
  );
}
