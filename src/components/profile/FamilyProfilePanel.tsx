"use client";

import React, { useState } from "react";
import { Check, MapPin, Trash2, Users } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeProvider";
import type {
  CommuteMode,
  CookingFuel,
  ExerciseHabit,
  GeoLocation,
  HouseholdProfile,
} from "@/types";

interface FamilyProfilePanelProps {
  profile: HouseholdProfile;
  savedLocations: GeoLocation[];
  onSaveProfile: (
    patch: Partial<Omit<HouseholdProfile, "userId" | "updatedAt">>
  ) => Promise<void>;
  onSelectLocation: (loc: GeoLocation) => void;
  onRemoveLocation: (id: string) => Promise<void>;
}

export function FamilyProfilePanel({
  profile,
  savedLocations,
  onSaveProfile,
  onSelectLocation,
  onRemoveLocation,
}: FamilyProfilePanelProps) {
  const [hasAdults, setHasAdults] = useState(profile.hasAdults);
  const [hasChildren, setHasChildren] = useState(profile.hasChildren);
  const [hasElderly, setHasElderly] = useState(profile.hasElderly);
  const [hasRespiratorySensitivity, setHasRespiratorySensitivity] = useState(
    profile.hasRespiratorySensitivity
  );
  const [commuteMode, setCommuteMode] = useState<CommuteMode>(
    profile.commuteMode
  );
  const [exerciseHabit, setExerciseHabit] = useState<ExerciseHabit>(
    profile.exerciseHabit
  );
  const [cookingFuel, setCookingFuel] = useState<CookingFuel>(
    profile.cookingFuel
  );
  const [hasAirPurifier, setHasAirPurifier] = useState(profile.hasAirPurifier);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedToast(false);
    try {
      await onSaveProfile({
        hasAdults,
        hasChildren,
        hasElderly,
        hasRespiratorySensitivity,
        onboardingComplete: true,
        commuteMode,
        exerciseHabit,
        cookingFuel,
        hasAirPurifier,
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Appearance Settings Card */}
      <section className="vayu-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h3 className="text-base font-semibold text-[var(--vayu-text)]">
            Appearance &amp; Theme
          </h3>
          <p className="mt-0.5 text-xs text-[var(--vayu-text-secondary)]">
            Switch cleanly between Light, Dark charcoal forest, or System
            default.
          </p>
        </div>
        <ThemeToggle />
      </section>

      <section className="vayu-card p-6 sm:p-8">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--vayu-mint)] text-[#287A55] dark:text-[#6EE7B7]">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-[var(--vayu-text)]">
              Household Profile
            </h2>
            <p className="mt-1 text-sm text-[var(--vayu-text-secondary)]">
              Personalizes Today&apos;s Clean-Air Plan, Indoor Toolkit, and Vayu
              guidance.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {/* 1. Household members & sensitivities */}
          <div>
            <label className="text-sm font-semibold text-[var(--vayu-text)]">
              1. Who lives in your home?
            </label>
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {[
                {
                  key: "adults",
                  label: "Adults",
                  checked: hasAdults,
                  toggle: () => setHasAdults((v) => !v),
                },
                {
                  key: "children",
                  label: "Children",
                  checked: hasChildren,
                  toggle: () => setHasChildren((v) => !v),
                },
                {
                  key: "elderly",
                  label: "Elderly parents / seniors",
                  checked: hasElderly,
                  toggle: () => setHasElderly((v) => !v),
                },
                {
                  key: "respiratory",
                  label: "Respiratory sensitivities (asthma / allergies)",
                  checked: hasRespiratorySensitivity,
                  toggle: () => setHasRespiratorySensitivity((v) => !v),
                },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={opt.toggle}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ${
                    opt.checked
                      ? "border-[#287A55] bg-[var(--vayu-mint)] text-[#287A55] dark:text-[#6EE7B7]"
                      : "border-[var(--vayu-border)] bg-[var(--vayu-surface)] text-[var(--vayu-text-secondary)] hover:text-[var(--vayu-text)]"
                  }`}
                >
                  {opt.checked && <Check className="h-4 w-4" />}
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Daily commute */}
          <div>
            <label className="text-sm font-semibold text-[var(--vayu-text)]">
              2. Main daily commute
            </label>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {(
                [
                  { id: "car", label: "Car" },
                  { id: "public_transport", label: "Public transport" },
                  { id: "walking", label: "Walking" },
                  { id: "cycling", label: "Cycling" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCommuteMode(opt.id)}
                  className={`rounded-2xl border px-3.5 py-2.5 text-sm font-medium transition ${
                    commuteMode === opt.id
                      ? "border-[#287A55] bg-[var(--vayu-mint)] text-[#287A55] dark:text-[#6EE7B7]"
                      : "border-[var(--vayu-border)] bg-[var(--vayu-surface)] text-[var(--vayu-text-secondary)] hover:text-[var(--vayu-text)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Exercise habits */}
          <div>
            <label className="text-sm font-semibold text-[var(--vayu-text)]">
              3. Typical exercise habit
            </label>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {(
                [
                  { id: "indoor", label: "Mostly indoors" },
                  { id: "light_outdoor", label: "Light outdoor walks" },
                  { id: "intense_outdoor", label: "Running / outdoor sport" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setExerciseHabit(opt.id)}
                  className={`rounded-2xl border px-3.5 py-2.5 text-sm font-medium transition ${
                    exerciseHabit === opt.id
                      ? "border-[#287A55] bg-[var(--vayu-mint)] text-[#287A55] dark:text-[#6EE7B7]"
                      : "border-[var(--vayu-border)] bg-[var(--vayu-surface)] text-[var(--vayu-text-secondary)] hover:text-[var(--vayu-text)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Cooking fuel */}
          <div>
            <label className="text-sm font-semibold text-[var(--vayu-text)]">
              4. Home cooking fuel
            </label>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {(
                [
                  { id: "lpg_electric", label: "LPG / Electric induction" },
                  { id: "mixed", label: "Mixed" },
                  { id: "biomass_solid", label: "Solid fuel / Biomass" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCookingFuel(opt.id)}
                  className={`rounded-2xl border px-3.5 py-2.5 text-sm font-medium transition ${
                    cookingFuel === opt.id
                      ? "border-[#287A55] bg-[var(--vayu-mint)] text-[#287A55] dark:text-[#6EE7B7]"
                      : "border-[var(--vayu-border)] bg-[var(--vayu-surface)] text-[var(--vayu-text-secondary)] hover:text-[var(--vayu-text)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 5. Air purifier */}
          <div>
            <label className="text-sm font-semibold text-[var(--vayu-text)]">
              5. Do you have a HEPA air purifier at home?
            </label>
            <div className="mt-2.5 flex gap-3">
              {[
                { val: true, label: "Yes, we use one" },
                { val: false, label: "No purifier at home" },
              ].map((opt) => (
                <button
                  key={String(opt.val)}
                  type="button"
                  onClick={() => setHasAirPurifier(opt.val)}
                  className={`rounded-2xl border px-4 py-2.5 text-sm font-medium transition ${
                    hasAirPurifier === opt.val
                      ? "border-[#287A55] bg-[var(--vayu-mint)] text-[#287A55] dark:text-[#6EE7B7]"
                      : "border-[var(--vayu-border)] bg-[var(--vayu-surface)] text-[var(--vayu-text-secondary)] hover:text-[var(--vayu-text)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-[var(--vayu-border)] pt-5">
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[#287A55] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#206445] disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save household profile"}
            </button>
            {savedToast && (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#287A55] dark:text-[#6EE7B7]">
                <Check className="h-4 w-4" />
                Saved &amp; Today&apos;s Plan updated
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Saved Locations Section */}
      <section className="vayu-card p-6 sm:p-7">
        <h3 className="text-base font-semibold text-[var(--vayu-text)]">
          Saved Locations
        </h3>
        <p className="mt-1 text-xs text-[var(--vayu-text-secondary)]">
          Switch between family neighbourhoods or remove old pins.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          {savedLocations.map((loc) => (
            <div
              key={loc.id ?? `${loc.lat}-${loc.lon}`}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] py-1.5 pl-3.5 pr-2"
            >
              <button
                type="button"
                onClick={() => onSelectLocation(loc)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--vayu-text)] hover:text-[#287A55]"
              >
                <MapPin className="h-3.5 w-3.5 text-[#287A55] dark:text-[#6EE7B7]" />
                {loc.name}
                {loc.isDefault && (
                  <span className="rounded-full bg-[var(--vayu-mint)] px-2 py-0.5 text-[10px] font-semibold text-[#287A55] dark:text-[#6EE7B7]">
                    Home
                  </span>
                )}
              </button>
              {loc.id && savedLocations.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remove ${loc.name}`}
                  onClick={() => onRemoveLocation(loc.id!)}
                  className="rounded-full p-1 text-[var(--vayu-text-secondary)] transition hover:bg-[var(--vayu-orange)] hover:text-[#B45309]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
