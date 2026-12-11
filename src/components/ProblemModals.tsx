"use client";

import { Building2, ExternalLink, X } from "lucide-react";
import type { Company, Timeframe } from "@/types/database";

export interface ModalProblemRef {
  id: number;
  title: string;
  leetcode_url: string;
}

export interface ProblemCompanyDetail {
  id: number;
  slug: string;
  name: string;
  is_featured: boolean;
  max_frequency: number;
  timeframes: Array<{ timeframe: Timeframe; frequency: number }>;
}

export function NotesModal({
  target,
  draft,
  saving,
  onChangeDraft,
  onClose,
  onSubmit,
}: {
  target: ModalProblemRef | null;
  draft: string;
  saving: boolean;
  onChangeDraft: (val: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  if (!target) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Personal Notes
            </h2>
            <a
              href={target.leetcode_url}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--accent-text)" }}
              className="mt-0.5 inline-flex items-center gap-1 text-xs hover:underline"
            >
              {target.title}
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <textarea
            rows={6}
            value={draft}
            onChange={(e) => onChangeDraft(e.target.value)}
            placeholder="Write time/space complexity, key pattern, or edge cases to remember..."
            className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{ backgroundColor: "var(--accent)" }}
              className="rounded-xl px-4 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Note"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ProblemCompaniesModal({
  target,
  loading,
  companies,
  onClose,
  onSelectCompany,
}: {
  target: ModalProblemRef | null;
  loading: boolean;
  companies: ProblemCompanyDetail[];
  onClose: () => void;
  onSelectCompany: (company: Company) => void;
}) {
  if (!target) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
      <div className="flex max-h-[82vh] w-full max-w-2xl flex-col rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Companies Asking This Question
            </h2>
            <a
              href={target.leetcode_url}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--accent-text)" }}
              className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium hover:underline"
            >
              {target.title}
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto">
          {loading ? (
            <div className="py-10 text-center text-xs text-[var(--text-secondary)]">
              Loading all companies & frequency details...
            </div>
          ) : companies.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-secondary)]">
              No company records found for this problem.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {companies.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectCompany({
                      id: c.id,
                      slug: c.slug,
                      name: c.name,
                      problem_count: 0,
                      thirty_days_count: 0,
                      is_featured: c.is_featured,
                    });
                  }}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-left transition hover:border-[var(--accent)]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
                      <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {c.name}
                      </span>
                      {c.is_featured && (
                        <span
                          style={{
                            backgroundColor: "var(--accent-soft)",
                            color: "var(--accent-text)",
                          }}
                          className="rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                        >
                          Top MNC
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1 font-mono text-[10px] text-[var(--text-secondary)]">
                      {c.timeframes.map((tf) => (
                        <span key={tf.timeframe}>
                          {tf.timeframe}:{tf.frequency.toFixed(0)}%
                        </span>
                      ))}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-[var(--text-primary)]">
                    {c.max_frequency.toFixed(0)}%
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
