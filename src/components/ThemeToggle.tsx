"use client";

import { Moon, Sun } from "lucide-react";
import { ACCENT_OPTIONS, useTheme } from "./ThemeProvider";

export function ThemeToggle({ showAccents = false }: { showAccents?: boolean }) {
  const { theme, accent, setTheme, setAccent } = useTheme();

  return (
    <div className="inline-flex items-center gap-2">
      {showAccents && (
        <div
          className="hidden items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 sm:inline-flex"
          role="group"
          aria-label="Accent color switcher"
        >
          {ACCENT_OPTIONS.map((opt) => {
            const active = accent === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAccent(opt.id)}
                title={`${opt.label} accent`}
                aria-label={`Set ${opt.label} accent`}
                aria-pressed={active}
                className={`h-3.5 w-3.5 rounded-full transition ${
                  active
                    ? "scale-110 ring-2 ring-[var(--text-primary)] ring-offset-1 ring-offset-[var(--bg-subtle)]"
                    : "opacity-70 hover:opacity-100"
                }`}
                style={{ backgroundColor: opt.swatch }}
              />
            );
          })}
        </div>
      )}

      <div
        className="inline-flex items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5"
        role="group"
        aria-label="Theme switcher"
      >
        <button
          type="button"
          onClick={() => setTheme("light")}
          className={`inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1 text-xs font-medium transition ${
            theme === "light"
              ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
          aria-pressed={theme === "light"}
        >
          <Sun className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Light</span>
        </button>
        <button
          type="button"
          onClick={() => setTheme("dark")}
          className={`inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1 text-xs font-medium transition ${
            theme === "dark"
              ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
          aria-pressed={theme === "dark"}
        >
          <Moon className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Dark</span>
        </button>
      </div>
    </div>
  );
}
