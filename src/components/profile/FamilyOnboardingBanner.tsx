"use client";

import React, { useState } from "react";
import { ArrowRight, Check, Sparkles, X } from "lucide-react";
import type { HouseholdProfile } from "@/types";

interface FamilyOnboardingBannerProps {
  profile: HouseholdProfile;
  onComplete: (
    patch: Partial<Omit<HouseholdProfile, "userId" | "updatedAt">>
  ) => Promise<void>;
}

export function FamilyOnboardingBanner({
  profile,
  onComplete,
}: FamilyOnboardingBannerProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [hasChildren, setHasChildren] = useState(profile.hasChildren);
  const [hasElderly, setHasElderly] = useState(profile.hasElderly);
  const [hasRespiratory, setHasRespiratory] = useState(
    profile.hasRespiratorySensitivity
  );
  const [hasPurifier, setHasPurifier] = useState(profile.hasAirPurifier);
  const [saving, setSaving] = useState(false);

  if (profile.onboardingComplete) return null;

  const finish = async () => {
    setSaving(true);
    try {
      await onComplete({
        hasChildren,
        hasElderly,
        hasRespiratorySensitivity: hasRespiratory,
        hasAirPurifier: hasPurifier,
        onboardingComplete: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label="Quick household setup"
      className="vayu-card border-[#287A55]/35 bg-[var(--vayu-mint)] p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#287A55] dark:text-[#6EE7B7]">
          <Sparkles className="h-4 w-4" />
          Quick Setup · Step {step} of 2
        </div>
        <button
          type="button"
          onClick={() => void onComplete({ onboardingComplete: true })}
          aria-label="Dismiss quick setup"
          className="rounded-full p-1 text-[var(--vayu-text-secondary)] hover:bg-black/5 dark:hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {step === 1 ? (
        <div className="mt-2.5 space-y-3">
          <h3 className="text-base font-semibold text-[var(--vayu-text)]">
            Who are we looking out for today?
          </h3>
          <div className="flex flex-wrap gap-2">
            {[
              {
                label: "Children",
                active: hasChildren,
                toggle: () => setHasChildren((v) => !v),
              },
              {
                label: "Elderly parents",
                active: hasElderly,
                toggle: () => setHasElderly((v) => !v),
              },
              {
                label: "Respiratory sensitivity",
                active: hasRespiratory,
                toggle: () => setHasRespiratory((v) => !v),
              },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={chip.toggle}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  chip.active
                    ? "border-[#287A55] bg-[#287A55] text-white"
                    : "border-[var(--vayu-border)] bg-[var(--vayu-surface)] text-[var(--vayu-text)]"
                }`}
              >
                {chip.active && <Check className="h-3.5 w-3.5" />}
                {chip.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setStep(2)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#287A55] px-4 py-2 text-xs font-semibold text-white hover:bg-[#206445]"
          >
            Next
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div className="mt-2.5 space-y-3">
          <h3 className="text-base font-semibold text-[var(--vayu-text)]">
            Do you use a HEPA air purifier at home?
          </h3>
          <div className="flex flex-wrap gap-2">
            {[
              { val: true, label: "Yes, we have one" },
              { val: false, label: "No, natural ventilation" },
            ].map((opt) => (
              <button
                key={String(opt.val)}
                type="button"
                onClick={() => setHasPurifier(opt.val)}
                className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                  hasPurifier === opt.val
                    ? "border-[#287A55] bg-[#287A55] text-white"
                    : "border-[var(--vayu-border)] bg-[var(--vayu-surface)] text-[var(--vayu-text)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => void finish()}
              className="rounded-full bg-[#287A55] px-4 py-2 text-xs font-semibold text-white hover:bg-[#206445] disabled:opacity-60"
            >
              {saving ? "Personalizing..." : "Personalize my plan"}
            </button>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-xs font-medium text-[var(--vayu-text-secondary)] hover:underline"
            >
              Back
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
