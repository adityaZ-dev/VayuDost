"use client";

import React, { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp, Leaf, Sparkles } from "lucide-react";
import {
  computeChoiceImpacts,
  getDefaultSelectedSwaps,
} from "@/lib/aqi/impact-calculator";
import type { ChoiceSwapId, HouseholdProfile, LiveAqiPayload } from "@/types";

interface ChoiceImpactSimulatorProps {
  aqi: LiveAqiPayload | null;
  profile: HouseholdProfile;
}

export const ChoiceImpactSimulator = React.memo(function ChoiceImpactSimulator({
  aqi,
  profile,
}: ChoiceImpactSimulatorProps) {
  const [selected, setSelected] = useState<ReadonlySet<ChoiceSwapId>>(() =>
    getDefaultSelectedSwaps(profile)
  );
  const [methodOpen, setMethodOpen] = useState(false);

  const summary = useMemo(
    () => computeChoiceImpacts(aqi, profile, selected),
    [aqi, profile, selected]
  );

  const toggleSwap = (id: ChoiceSwapId) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <section
      aria-label="Sustainable choices and direct impact"
      className="vayu-card p-6 sm:p-7"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1E6042] dark:text-[#6EE7B7]">
            <Sparkles className="h-3.5 w-3.5" />
            Sustainable Alternatives &amp; Direct Impact
          </div>
          <h2 className="mt-1 text-xl font-semibold text-[var(--vayu-text)]">
            How Your Daily Swaps Add Up
          </h2>
          <p className="mt-0.5 text-sm text-[var(--vayu-text-secondary)]">
            Toggle low-emission habits for{" "}
            <strong className="text-[var(--vayu-text)]">
              {aqi?.location.name ?? profile.homeCity}
            </strong>{" "}
            to see their direct impact.
          </p>
        </div>

        {/* Two clear, bold summary KPIs */}
        <div className="flex shrink-0 flex-wrap gap-2.5">
          <div className="rounded-2xl bg-[var(--vayu-mint)] px-4 py-2.5 text-center">
            <div className="text-lg font-bold text-[#1E6042] dark:text-[#6EE7B7]">
              -{summary.totalCo2SavedKgWeek} kg
            </div>
            <div className="text-[11px] font-medium text-[var(--vayu-text-secondary)]">
              Est. CO₂ / week
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--vayu-blue)] px-4 py-2.5 text-center">
            <div className="text-lg font-bold text-[#1D4E78] dark:text-[#BFDBFE]">
              ~{summary.estimatedExposureDropPct}%
            </div>
            <div className="text-[11px] font-medium text-[var(--vayu-text-secondary)]">
              Personal PM drop
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Toggle Cards */}
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {summary.swaps.map((swap) => (
          <button
            key={swap.id}
            type="button"
            onClick={() => toggleSwap(swap.id)}
            aria-pressed={swap.enabled}
            className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition active:scale-[0.98] ${
              swap.enabled
                ? "border-[#287A55] bg-[var(--vayu-mint)]/80"
                : "border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] hover:border-[#287A55]/50"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--vayu-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E6042] dark:text-[#6EE7B7]">
                  <Leaf className="h-3 w-3" />
                  {swap.categoryLabel}
                </span>
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
                    swap.enabled
                      ? "border-[#287A55] bg-[#287A55] text-white"
                      : "border-[var(--vayu-border)] bg-[var(--vayu-surface)] text-transparent"
                  }`}
                >
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                </span>
              </div>

              <h3 className="mt-2.5 text-sm font-semibold text-[var(--vayu-text)]">
                {swap.title}
              </h3>
              <p className="mt-1 text-[11px] text-[var(--vayu-text-secondary)]">
                {swap.replacesLabel}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[var(--vayu-text-secondary)]">
                {swap.smogRelevanceNote}
              </p>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-[var(--vayu-border)] pt-2.5 text-[11px] font-semibold text-[#1E6042] dark:text-[#6EE7B7]">
              <span>-{swap.co2SavedKgWeek} kg CO₂/wk</span>
              <span>~{swap.exposureReductionPct}% less PM</span>
            </div>
          </button>
        ))}
      </div>

      {/* Progressive Disclosure Methodology */}
      <div className="mt-4">
        <button
          type="button"
          onClick={() => setMethodOpen((v) => !v)}
          aria-expanded={methodOpen}
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--vayu-text-secondary)] hover:text-[#287A55]"
        >
          Methodology &amp; estimate assumptions
          {methodOpen ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        {methodOpen && (
          <p className="mt-2 rounded-xl bg-[var(--vayu-surface-muted)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--vayu-text-secondary)]">
            {summary.methodologyNote}
          </p>
        )}
      </div>
    </section>
  );
});
