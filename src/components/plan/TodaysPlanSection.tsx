"use client";

import React, { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  Heart,
  Home,
  Route,
  Shield,
  Wind,
} from "lucide-react";
import type { DailyPlanItem, PlanPriority } from "@/types";

interface TodaysPlanSectionProps {
  items: DailyPlanItem[];
  onToggle: (actionId: string, nextCompleted: boolean) => Promise<void>;
  loading: boolean;
}

function PlanIcon({ icon }: { icon: DailyPlanItem["icon"] }) {
  const cls = "h-5 w-5";
  switch (icon) {
    case "eye":
      return <Eye className={cls} />;
    case "heart":
      return <Heart className={cls} />;
    case "route":
      return <Route className={cls} />;
    case "wind":
      return <Wind className={cls} />;
    case "home":
      return <Home className={cls} />;
    case "shield":
      return <Shield className={cls} />;
  }
}

function priorityStyle(priority: PlanPriority): string {
  switch (priority) {
    case "High":
      return "bg-[var(--vayu-orange)] text-[#9A4A0B] dark:text-amber-300";
    case "Medium":
      return "bg-[var(--vayu-blue)] text-[#215987] dark:text-[#93C5FD]";
    case "Helpful":
      return "bg-[var(--vayu-mint)] text-[#287A55] dark:text-[#6EE7B7]";
  }
}

export const TodaysPlanSection = React.memo(function TodaysPlanSection({
  items,
  onToggle,
  loading,
}: TodaysPlanSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [expandedWhy, setExpandedWhy] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const completedCount = items.filter((item) => item.completed).length;
  const totalCount = items.length;
  const ratio = totalCount === 0 ? 0 : completedCount / totalCount;
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - ratio);

  const handleToggle = async (item: DailyPlanItem) => {
    setBusyId(item.id);
    try {
      await onToggle(item.id, !item.completed);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-label="Today's Plan" className="vayu-card p-6 sm:p-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#287A55] dark:text-[#6EE7B7]">
            Personalized for your household
          </span>
          <h2 className="mt-1 text-xl font-semibold text-[var(--vayu-text)]">
            Today&apos;s Clean-Air Plan
          </h2>
          <p className="mt-0.5 text-sm text-[var(--vayu-text-secondary)]">
            Prioritized everyday habits matched to local AQI, weather, and your
            family.
          </p>
        </div>

        {/* Google Fit style Daily Progress Ring */}
        <div className="flex items-center gap-3 self-start rounded-2xl bg-[var(--vayu-mint)] px-4 py-2.5 sm:self-auto">
          <div className="relative flex h-12 w-12 items-center justify-center">
            <svg className="h-12 w-12 -rotate-90" viewBox="0 0 48 48">
              <circle
                cx="24"
                cy="24"
                r={radius}
                className="stroke-[#C9E4D4] dark:stroke-[#234331]"
                strokeWidth="4.5"
                fill="none"
              />
              <circle
                cx="24"
                cy="24"
                r={radius}
                stroke="#287A55"
                strokeWidth="4.5"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute text-xs font-bold text-[var(--vayu-text)]">
              {completedCount}/{totalCount}
            </span>
          </div>
          <div>
            <div className="text-xs font-semibold text-[var(--vayu-text)]">
              Daily goal
            </div>
            <div className="text-xs text-[#287A55] dark:text-[#6EE7B7]">
              {totalCount > 0 && completedCount === totalCount
                ? "All done for today!"
                : `${totalCount - completedCount} left today`}
            </div>
          </div>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <div className="mt-5 space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-2xl bg-[var(--vayu-surface-muted)]"
            />
          ))}
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {items.map((item, idx) => {
            const isWhyOpen = Boolean(expandedWhy[item.id]);
            const isBusy = busyId === item.id;
            return (
              <motion.li
                key={item.id}
                initial={
                  prefersReducedMotion ? false : { opacity: 0, y: 8 }
                }
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: idx * 0.04 }}
                className={`rounded-2xl border transition ${
                  item.completed
                    ? "border-[#287A55]/35 bg-[var(--vayu-mint)]"
                    : "border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] hover:border-[#287A55]/50"
                }`}
              >
                <div className="flex items-start gap-3.5 p-4">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={item.completed}
                    aria-label={`Mark "${item.title}" as ${
                      item.completed ? "not completed" : "completed"
                    }`}
                    disabled={isBusy}
                    onClick={() => handleToggle(item)}
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-95 ${
                      item.completed
                        ? "border-[#287A55] bg-[#287A55] text-white"
                        : "border-[var(--vayu-text-secondary)]/45 bg-[var(--vayu-surface)] text-transparent hover:border-[#287A55]"
                    }`}
                  >
                    <Check className="h-4 w-4 stroke-[2.5]" />
                  </button>

                  <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--vayu-mint)] text-[#287A55] dark:text-[#6EE7B7] sm:flex">
                    <PlanIcon icon={item.icon} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3
                        className={`text-sm font-semibold sm:text-base ${
                          item.completed
                            ? "text-[#287A55] line-through dark:text-[#6EE7B7]"
                            : "text-[var(--vayu-text)]"
                        }`}
                      >
                        {item.title}
                      </h3>
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                        <span
                          className={`rounded-full px-2.5 py-0.5 ${priorityStyle(item.priority)}`}
                        >
                          {item.priority} priority
                        </span>
                        <span className="rounded-full bg-[var(--vayu-surface)] px-2.5 py-0.5 text-[var(--vayu-text-secondary)]">
                          {item.estimatedTime}
                        </span>
                      </div>
                    </div>

                    <p className="mt-1 text-sm text-[var(--vayu-text-secondary)]">
                      {item.description}
                    </p>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedWhy((prev) => ({
                          ...prev,
                          [item.id]: !prev[item.id],
                        }))
                      }
                      aria-expanded={isWhyOpen}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#287A55] hover:underline dark:text-[#6EE7B7]"
                    >
                      Why it matters
                      {isWhyOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>

                    {isWhyOpen && (
                      <div className="mt-2 space-y-1.5 rounded-xl bg-[var(--vayu-surface)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--vayu-text-secondary)]">
                        <p>{item.whyItMatters}</p>
                        {item.directImpact && (
                          <p className="font-medium text-[#1E6042] dark:text-[#6EE7B7]">
                            Direct impact: {item.directImpact}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </motion.li>
            );
          })}
        </ul>
      )}
    </section>
  );
});
