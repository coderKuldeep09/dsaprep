"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Bookmark,
  Building2,
  Code2,
  Flame,
  KeyRound,
  Layers,
  LogIn,
  LogOut,
  Menu,
  Settings,
  Timer,
  UserPlus,
  X,
} from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";

export type AppNavSection =
  | "dashboard"
  | "all"
  | "top50"
  | "bookmarks"
  | "progress"
  | "settings";

interface AppShellProps {
  userEmail: string | null;
  userName?: string | null;
  activeNav?: AppNavSection;
  onSelectBookmarksView?: () => void;
  onSelectDashboardView?: () => void;
  onSelectAllView?: () => void;
  onSelectTop50View?: () => void;
  onSelectProgressView?: () => void;
  headerRightSlot?: React.ReactNode;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function AppShell({
  userEmail,
  userName,
  activeNav,
  onSelectBookmarksView,
  onSelectDashboardView,
  onSelectAllView,
  onSelectTop50View,
  onSelectProgressView,
  headerRightSlot,
  title = "Company Prep",
  subtitle = "Curated company-wise DSA questions",
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const currentNav =
    activeNav ?? (pathname.startsWith("/settings") ? "settings" : "dashboard");

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/auth/signout", {
        method: "POST",
        headers: { accept: "application/json" },
      });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  function navItemStyle(isActive: boolean) {
    return isActive
      ? {
          backgroundColor: "var(--accent-soft)",
          color: "var(--accent-text)",
        }
      : undefined;
  }

  function renderNavButton({
    keyName,
    label,
    icon,
    href,
    onClick,
  }: {
    keyName: AppNavSection;
    label: string;
    icon: React.ReactNode;
    href: string;
    onClick?: () => void;
  }) {
    const isActive = currentNav === keyName;
    const baseClass = `flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium transition ${
      isActive
        ? ""
        : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
    }`;

    if (onClick) {
      return (
        <button
          key={keyName}
          type="button"
          onClick={() => {
            onClick();
            setMobileOpen(false);
          }}
          style={navItemStyle(isActive)}
          className={baseClass}
        >
          {icon}
          {label}
        </button>
      );
    }

    return (
      <Link
        key={keyName}
        href={href}
        onClick={() => setMobileOpen(false)}
        style={navItemStyle(isActive)}
        className={baseClass}
      >
        {icon}
        {label}
      </Link>
    );
  }

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 px-2 py-1"
          onClick={() => setMobileOpen(false)}
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-xs"
            style={{ backgroundColor: "var(--accent)" }}
          >
            <Code2 className="h-4 w-4" />
          </span>
          <div>
            <div className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">
              PrepPulse
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              DSA Workspace
            </div>
          </div>
        </Link>

        <nav className="space-y-5" aria-label="Primary navigation">
          {/* Group 1: Practice Lists */}
          <div className="space-y-1">
            <div className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
              Practice Lists
            </div>
            {renderNavButton({
              keyName: "dashboard",
              label: "By Company",
              icon: <Building2 className="h-4 w-4" />,
              href: "/",
              onClick: onSelectDashboardView,
            })}
            {renderNavButton({
              keyName: "all",
              label: "All Questions",
              icon: <Layers className="h-4 w-4" />,
              href: "/?view=all",
              onClick: onSelectAllView,
            })}
            {renderNavButton({
              keyName: "top50",
              label: "Must-Do Top 50",
              icon: <Flame className="h-4 w-4" />,
              href: "/?view=top50",
              onClick: onSelectTop50View,
            })}
            {renderNavButton({
              keyName: "bookmarks",
              label: "Bookmarked",
              icon: <Bookmark className="h-4 w-4" />,
              href: "/?bookmarked=true",
              onClick: onSelectBookmarksView,
            })}
          </div>

          {/* Group 2: Tools & Insights */}
          <div className="space-y-1">
            <div className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
              Tools & Account
            </div>
            {renderNavButton({
              keyName: "progress",
              label: "Timer & Progress",
              icon: <Timer className="h-4 w-4" />,
              href: "/?view=progress",
              onClick: onSelectProgressView,
            })}
            {renderNavButton({
              keyName: "settings",
              label: "Settings & Sync",
              icon: <KeyRound className="h-4 w-4" />,
              href: "/settings",
            })}
          </div>
        </nav>
      </div>

      <div className="space-y-3 border-t border-[var(--border-hairline)] pt-4">
        {userEmail ? (
          <div className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                {userName || userEmail.split("@")[0]}
              </div>
              <div className="truncate text-[11px] text-[var(--text-secondary)]">
                {userEmail}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/settings"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-subtle)]"
              >
                <Settings className="h-3.5 w-3.5" />
                Settings
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                {signingOut ? "..." : "Out"}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
            <div className="text-xs font-medium text-[var(--text-primary)]">
              Personal Progress Sync
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
              Sign in so your solved list, notes, and LeetCode sync stay private.
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-subtle)]"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Link>
              <Link
                href="/signup"
                style={{ backgroundColor: "var(--accent)" }}
                className="inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-white transition hover:opacity-90"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Sign Up
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{navContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex rounded-lg border border-[var(--border-hairline)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-base font-semibold tracking-tight text-[var(--text-primary)] sm:text-lg">
                  {title}
                </h1>
                <p className="hidden truncate text-xs text-[var(--text-secondary)] sm:block">
                  {subtitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              {headerRightSlot}
              <ThemeToggle showAccents={false} />
              {!userEmail && (
                <Link
                  href="/signup"
                  style={{ backgroundColor: "var(--accent)" }}
                  className="rounded-xl px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90"
                >
                  Sign Up
                </Link>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-7 sm:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
