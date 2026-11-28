"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MapPin,
  Megaphone,
  Plus,
  ShieldAlert,
  ThumbsUp,
  X,
} from "lucide-react";
import type {
  CommunitySummary,
  PollutionCategory,
  PollutionReportRecord,
  PollutionSeverity,
} from "@/types";

interface CommunityViewProps {
  cityName: string;
}

const CATEGORY_META: Record<
  PollutionCategory,
  { label: string; badgeCls: string }
> = {
  waste_burning: {
    label: "Waste Burning",
    badgeCls:
      "bg-[var(--vayu-orange)] text-[#7C3A06] dark:text-amber-200",
  },
  construction_dust: {
    label: "Construction Dust",
    badgeCls:
      "bg-[var(--vayu-lavender)] text-[#4C1D95] dark:text-[#DDD6FE]",
  },
  road_dust: {
    label: "Road Dust",
    badgeCls:
      "bg-[var(--vayu-blue)] text-[#1D4E78] dark:text-[#BFDBFE]",
  },
  industrial_smoke: {
    label: "Industrial Smoke",
    badgeCls:
      "bg-[var(--vayu-orange)] text-[#7C3A06] dark:text-amber-200",
  },
  vehicle_exhaust: {
    label: "Vehicle Exhaust",
    badgeCls:
      "bg-[var(--vayu-blue)] text-[#1D4E78] dark:text-[#BFDBFE]",
  },
  other: {
    label: "Other",
    badgeCls:
      "bg-[var(--vayu-surface-muted)] text-[var(--vayu-text-secondary)]",
  },
};

const SEVERITY_DOT: Record<PollutionSeverity, string> = {
  low: "bg-emerald-500",
  moderate: "bg-amber-500",
  high: "bg-rose-500",
};

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return "1d ago";
}

function computeSummaryFromReports(
  items: ReadonlyArray<PollutionReportRecord>
): CommunitySummary {
  const categoryCounts: Record<PollutionCategory, number> = {
    waste_burning: 0,
    construction_dust: 0,
    road_dust: 0,
    industrial_smoke: 0,
    vehicle_exhaust: 0,
    other: 0,
  };
  let corroboratedCount = 0;
  let resolvedCount = 0;
  for (const r of items) {
    categoryCounts[r.category] = (categoryCounts[r.category] ?? 0) + 1;
    if (r.status === "corroborated") corroboratedCount += 1;
    if (r.status === "resolved") resolvedCount += 1;
  }
  let topCategory: PollutionCategory | null = null;
  let maxCount = 0;
  for (const cat of Object.keys(categoryCounts) as PollutionCategory[]) {
    if (categoryCounts[cat] > maxCount) {
      maxCount = categoryCounts[cat];
      topCategory = cat;
    }
  }
  return {
    totalActive: items.length,
    corroboratedCount,
    resolvedCount,
    topCategory,
    categoryCounts,
  };
}

export function CommunityView({ cityName }: CommunityViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [reports, setReports] = useState<PollutionReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dbUnavailable, setDbUnavailable] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<
    PollutionCategory | "all"
  >("all");
  const [sortBy, setSortBy] = useState<"recent" | "top">("recent");
  const [escalationOpen, setEscalationOpen] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [formCategory, setFormCategory] =
    useState<PollutionCategory>("waste_burning");
  const [formSeverity, setFormSeverity] =
    useState<PollutionSeverity>("moderate");
  const [formLocality, setFormLocality] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [confirmedIds, setConfirmedIds] = useState<Record<string, boolean>>({});
  const [busyReportId, setBusyReportId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("vayudost-confirmed-reports");
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, boolean>;
        if (parsed && typeof parsed === "object") {
          setConfirmedIds(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const fetchReports = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          city: cityName,
          sort: sortBy,
        });
        const res = await fetch(`/api/community?${params.toString()}`, {
          signal,
        });
        if (!res.ok) throw new Error("Load failed");
        const data = (await res.json()) as {
          reports: PollutionReportRecord[];
          dbUnavailable?: boolean;
        };
        setReports(data.reports ?? []);
        setDbUnavailable(Boolean(data.dbUnavailable));
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError("Could not load neighborhood reports right now.");
      } finally {
        setLoading(false);
      }
    },
    [cityName, sortBy]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchReports(controller.signal);
    return () => controller.abort();
  }, [fetchReports]);

  const summary = useMemo(
    () => computeSummaryFromReports(reports),
    [reports]
  );

  const filteredReports = useMemo(() => {
    if (categoryFilter === "all") return reports;
    return reports.filter((r) => r.category === categoryFilter);
  }, [reports, categoryFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (formLocality.trim().length < 2 || formDescription.trim().length < 3) {
      setFormError(
        "Please add a brief locality or landmark and short note."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city: cityName,
          locality: formLocality.trim(),
          category: formCategory,
          severity: formSeverity,
          description: formDescription.trim(),
        }),
      });
      if (!res.ok) {
        const errData = (await res.json()) as { error?: string };
        setFormError(errData.error ?? "Unable to post report.");
        return;
      }

      setModalOpen(false);
      setFormLocality("");
      setFormDescription("");
      await fetchReports();
    } catch {
      setFormError("Network error submitting report.");
    } finally {
      setSubmitting(false);
    }
  };

  // Optimistic update with automatic rollback if server call fails
  const handleAction = async (id: string, action: "confirm" | "resolve") => {
    setActionError(null);
    setBusyReportId(id);

    const prevReports = reports;
    const prevConfirmed = confirmedIds;

    setReports((current) =>
      current.map((item) => {
        if (item.id !== id) return item;
        if (action === "resolve") {
          return { ...item, status: "resolved" };
        }
        const nextUpvotes = item.upvotes + 1;
        return {
          ...item,
          upvotes: nextUpvotes,
          status:
            item.status === "resolved"
              ? "resolved"
              : nextUpvotes >= 3
                ? "corroborated"
                : item.status,
        };
      })
    );

    if (action === "confirm") {
      setConfirmedIds((prev) => ({ ...prev, [id]: true }));
    }

    try {
      const res = await fetch(`/api/community/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      if (res.status === 409 && action === "confirm") {
        const conflictData = (await res.json()) as {
          report?: PollutionReportRecord;
        };
        if (conflictData.report) {
          setReports((current) =>
            current.map((item) =>
              item.id === id ? conflictData.report! : item
            )
          );
        }
        const nextConfirmed = { ...prevConfirmed, [id]: true };
        setConfirmedIds(nextConfirmed);
        try {
          window.localStorage.setItem(
            "vayudost-confirmed-reports",
            JSON.stringify(nextConfirmed)
          );
        } catch {
          // ignore
        }
        return;
      }

      if (!res.ok) {
        throw new Error("PATCH failed");
      }
      const data = (await res.json()) as { report: PollutionReportRecord };
      setReports((current) =>
        current.map((item) => (item.id === id ? data.report : item))
      );
      if (action === "confirm") {
        const nextConfirmed = { ...prevConfirmed, [id]: true };
        setConfirmedIds(nextConfirmed);
        try {
          window.localStorage.setItem(
            "vayudost-confirmed-reports",
            JSON.stringify(nextConfirmed)
          );
        } catch {
          // ignore
        }
      }
    } catch {
      setReports(prevReports);
      setConfirmedIds(prevConfirmed);
      setActionError("Couldn't save your update. Changes were rolled back.");
    } finally {
      setBusyReportId(null);
    }
  };

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      {/* Clean Summary Strip + Primary CTA */}
      <section className="vayu-card p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1E6042] dark:text-[#6EE7B7]">
              <Megaphone className="h-3.5 w-3.5" />
              Neighborhood Pulse · 24h Window
            </div>
            <h2 className="mt-1 text-xl font-semibold text-[var(--vayu-text)]">
              Community Reports in {cityName}
            </h2>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-[var(--vayu-mint)] px-3 py-1 font-medium text-[#1E6042] dark:text-[#6EE7B7]">
                {summary.totalActive} active{" "}
                {summary.totalActive === 1 ? "report" : "reports"}
              </span>
              {summary.topCategory && (
                <span className="rounded-full bg-[var(--vayu-surface-muted)] px-3 py-1 font-medium text-[var(--vayu-text-secondary)]">
                  Top source: {CATEGORY_META[summary.topCategory].label}
                </span>
              )}
              {summary.corroboratedCount > 0 && (
                <span className="rounded-full bg-[var(--vayu-orange)] px-3 py-1 font-medium text-[#7C3A06] dark:text-amber-200">
                  {summary.corroboratedCount} neighbor-corroborated
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex w-fit items-center gap-2 rounded-full bg-[#287A55] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#206445] active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Report Pollution
          </button>
        </div>

        {/* Category Filter Pills & Sort */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--vayu-border)] pt-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className={`rounded-full px-3 py-1 text-xs font-medium transition active:scale-[0.98] ${
                categoryFilter === "all"
                  ? "bg-[#287A55] text-white"
                  : "bg-[var(--vayu-surface-muted)] text-[var(--vayu-text-secondary)] hover:text-[var(--vayu-text)]"
              }`}
            >
              All ({summary.totalActive})
            </button>
            {(Object.keys(CATEGORY_META) as PollutionCategory[]).map((cat) => {
              const count = summary.categoryCounts[cat] ?? 0;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition active:scale-[0.98] ${
                    categoryFilter === cat
                      ? "bg-[#287A55] text-white"
                      : "bg-[var(--vayu-surface-muted)] text-[var(--vayu-text-secondary)] hover:text-[var(--vayu-text)]"
                  }`}
                >
                  {CATEGORY_META[cat].label}
                  {count > 0 ? ` (${count})` : ""}
                </button>
              );
            })}
          </div>

          <div className="inline-flex rounded-full border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] p-0.5 text-xs">
            {(
              [
                { id: "recent", label: "Most Recent" },
                { id: "top", label: "Most Confirmed" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`rounded-full px-3 py-1 font-medium transition ${
                  sortBy === opt.id
                    ? "bg-[var(--vayu-surface)] text-[var(--vayu-text)] shadow-2xs"
                    : "text-[var(--vayu-text-secondary)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {actionError && (
        <div
          role="alert"
          className="vayu-card flex items-center justify-between border-amber-300/60 bg-[var(--vayu-orange)] px-4 py-3 text-xs font-medium text-[#7C3A06] dark:text-amber-200"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss alert"
            className="rounded-full p-1 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Active Reports Feed */}
      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="vayu-card h-28 animate-pulse p-5" />
          ))}
        </div>
      ) : error ? (
        <div className="vayu-card p-6 text-sm text-[#7C3A06] dark:text-amber-200">
          {error}
        </div>
      ) : dbUnavailable ? (
        <div className="vayu-card p-6 text-center">
          <p className="text-sm font-medium text-[var(--vayu-text)]">
            Community database is not initialized yet.
          </p>
          <p className="mt-1 text-xs text-[var(--vayu-text-secondary)]">
            Attach Vercel Postgres / Neon (`DATABASE_URL`) and redeploy so VayuDost automatically syncs Prisma tables.
          </p>
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="vayu-card p-8 text-center">
          <p className="text-sm font-medium text-[var(--vayu-text)]">
            No active community reports in {cityName} for this filter right now.
          </p>
          <p className="mt-1 text-xs text-[var(--vayu-text-secondary)]">
            Spot smoke, open burning, or heavy dust nearby? Share a 24h local
            update so neighbors can keep windows closed.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredReports.map((rep) => {
            const catMeta = CATEGORY_META[rep.category];
            const alreadyConfirmed = Boolean(confirmedIds[rep.id]);
            const isResolved = rep.status === "resolved";
            const busy = busyReportId === rep.id;

            return (
              <article
                key={rep.id}
                className="vayu-card vayu-card-interactive p-5"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${catMeta.badgeCls}`}
                      >
                        {catMeta.label}
                      </span>

                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--vayu-surface-muted)] px-2.5 py-0.5 text-xs font-medium capitalize text-[var(--vayu-text-secondary)]">
                        <span
                          className={`h-2 w-2 rounded-full ${SEVERITY_DOT[rep.severity]}`}
                        />
                        {rep.severity} severity
                      </span>

                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          rep.status === "corroborated"
                            ? "bg-[var(--vayu-orange)] text-[#7C3A06] dark:text-amber-200"
                            : rep.status === "resolved"
                              ? "bg-[var(--vayu-mint)] text-[#1E6042] dark:text-[#6EE7B7]"
                              : "bg-[var(--vayu-surface-muted)] text-[var(--vayu-text-secondary)]"
                        }`}
                      >
                        {rep.status}
                      </span>

                      <span className="text-xs text-[var(--vayu-text-secondary)]">
                        · {formatRelativeTime(rep.createdAt)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--vayu-text)]">
                      <MapPin className="h-3.5 w-3.5 text-[#287A55] dark:text-[#6EE7B7]" />
                      {rep.locality}
                    </div>

                    <p className="text-sm text-[var(--vayu-text-secondary)]">
                      {rep.description}
                    </p>
                  </div>

                  {/* Quick neighbor actions */}
                  <div className="flex shrink-0 items-center gap-2 self-start">
                    <button
                      type="button"
                      disabled={busy || alreadyConfirmed || isResolved}
                      onClick={() => void handleAction(rep.id, "confirm")}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
                        alreadyConfirmed
                          ? "border-[#287A55] bg-[var(--vayu-mint)] text-[#1E6042] dark:text-[#6EE7B7]"
                          : "border-[var(--vayu-border)] bg-[var(--vayu-surface)] text-[var(--vayu-text)] hover:border-[#287A55] hover:bg-[var(--vayu-mint)]"
                      } disabled:opacity-60`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      {alreadyConfirmed
                        ? `Confirmed (${rep.upvotes})`
                        : `Confirm (+1) · ${rep.upvotes}`}
                    </button>

                    {!isResolved && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleAction(rep.id, "resolve")}
                        title="Mark incident cleared"
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] px-3 py-1.5 text-xs font-medium text-[var(--vayu-text-secondary)] transition hover:text-[#287A55] active:scale-[0.98]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Resolved
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Subtle Progressive-Disclosure Official Escalation Bar */}
      <section className="vayu-card p-4 sm:p-5">
        <button
          type="button"
          onClick={() => setEscalationOpen((v) => !v)}
          aria-expanded={escalationOpen}
          className="flex w-full items-center justify-between text-left text-xs font-semibold text-[var(--vayu-text-secondary)] hover:text-[var(--vayu-text)]"
        >
          <span className="inline-flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#287A55] dark:text-[#6EE7B7]" />
            Official Escalation Links for Severe Incidents
          </span>
          {escalationOpen ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>

        {escalationOpen && (
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[var(--vayu-border)] pt-3 text-xs">
            <p className="w-full text-[var(--vayu-text-secondary)]">
              For persistent waste burning or industrial violations, report
              directly to municipal authorities with a photo or address:
            </p>
            <a
              href="https://cpcb.nic.in/sameer-app/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--vayu-mint)] px-3.5 py-1.5 font-semibold text-[#1E6042] hover:underline dark:text-[#6EE7B7]"
            >
              CPCB SAMEER Portal
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href="https://pgportal.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--vayu-blue)] px-3.5 py-1.5 font-semibold text-[#1D4E78] hover:underline dark:text-[#BFDBFE]"
            >
              CPGRAMS Public Grievance
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}
      </section>

      {/* Clean Submission Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Report local pollution"
            onClick={(e) => {
              if (e.target === e.currentTarget) setModalOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={
                prefersReducedMotion
                  ? false
                  : { opacity: 0, scale: 0.96, y: 8 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.18 }}
              className="vayu-card w-full max-w-lg p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[var(--vayu-text)]">
                  Report Local Pollution · {cityName}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close report modal"
                  className="rounded-full p-1.5 text-[var(--vayu-text-secondary)] hover:bg-[var(--vayu-surface-muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div>
                  <label className="text-xs font-semibold text-[var(--vayu-text)]">
                    Category
                  </label>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(Object.keys(CATEGORY_META) as PollutionCategory[]).map(
                      (cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setFormCategory(cat)}
                          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition active:scale-[0.98] ${
                            formCategory === cat
                              ? "border-[#287A55] bg-[#287A55] text-white"
                              : "border-[var(--vayu-border)] text-[var(--vayu-text-secondary)]"
                          }`}
                        >
                          {CATEGORY_META[cat].label}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="report-locality"
                    className="text-xs font-semibold text-[var(--vayu-text)]"
                  >
                    Locality or landmark
                  </label>
                  <input
                    id="report-locality"
                    type="text"
                    value={formLocality}
                    onChange={(e) => setFormLocality(e.target.value)}
                    placeholder="e.g., Lajpat Nagar Block C, near Metro Gate 2"
                    className="mt-1.5 w-full rounded-xl border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] px-3.5 py-2 text-sm text-[var(--vayu-text)] focus:border-[#287A55] focus:bg-[var(--vayu-surface)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[var(--vayu-text)]">
                    Severity
                  </label>
                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    {(["low", "moderate", "high"] as const).map((sev) => (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => setFormSeverity(sev)}
                        className={`rounded-full border px-3 py-2 text-xs font-semibold capitalize transition active:scale-[0.98] ${
                          formSeverity === sev
                            ? "border-[#287A55] bg-[var(--vayu-mint)] text-[#1E6042] dark:text-[#6EE7B7]"
                            : "border-[var(--vayu-border)] text-[var(--vayu-text-secondary)]"
                        }`}
                      >
                        {sev}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="report-desc"
                    className="text-xs font-semibold text-[var(--vayu-text)]"
                  >
                    Short observation
                  </label>
                  <textarea
                    id="report-desc"
                    rows={3}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="What are you noticing? (Reports auto-expire after 24 hours)"
                    className="mt-1.5 w-full rounded-xl border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] px-3.5 py-2 text-sm text-[var(--vayu-text)] focus:border-[#287A55] focus:bg-[var(--vayu-surface)] focus:outline-none"
                  />
                </div>

                {formError && (
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {formError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-full px-4 py-2 text-xs font-medium text-[var(--vayu-text-secondary)] hover:bg-[var(--vayu-surface-muted)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-full bg-[#287A55] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#206445] active:scale-[0.98] disabled:opacity-60"
                  >
                    {submitting ? "Sharing..." : "Submit Report"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
