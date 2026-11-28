"use client";

import React, { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Clock,
  Info,
  MapPin,
  TrendingDown,
  TrendingUp,
  Minus,
  AlertTriangle,
} from "lucide-react";
import { getCpcbHealthTone } from "@/lib/aqi/cpcb";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import type { HouseholdProfile, LiveAqiPayload } from "@/types";

interface AqiCenterpieceCardProps {
  aqi: LiveAqiPayload | null;
  profile: HouseholdProfile;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

function getOneDailyRecommendation(
  naqi: number | null,
  profile: HouseholdProfile,
  cleanestWindow: LiveAqiPayload["cleanestWindow"]
): string {
  const windowStr = cleanestWindow
    ? `${cleanestWindow.startTime.slice(11, 16)}–${cleanestWindow.endTime.slice(11, 16)}`
    : null;

  if (naqi === null) {
    return "Fresh live readings are unavailable right now — stick to light indoor routines until they refresh.";
  }
  if (naqi <= 100) {
    return windowStr
      ? `Great time for fresh air — open windows briefly around ${windowStr} or enjoy an easy outdoor walk.`
      : "Enjoy outdoor movement today and let fresh air circulate through your home.";
  }
  if (naqi <= 200) {
    return profile.hasChildren || profile.hasElderly || profile.hasRespiratorySensitivity
      ? "Keep outdoor play and brisk exercise lighter today, and ventilate briefly during the milder afternoon window."
      : "Choose gentler outdoor walks away from busy roads and keep windows closed near traffic peaks.";
  }
  if (naqi <= 300) {
    return profile.hasAirPurifier
      ? "Keep windows shut, run your HEPA purifier indoors, and wear a well-fitted N95 if stepping out."
      : "Avoid heavy outdoor exercise, wear a well-fitted N95 outdoors, and keep indoor cooking well-ventilated.";
  }
  return "Stay indoors with windows sealed today, use clean indoor air if available, and postpone non-essential outdoor trips.";
}

function formatObservedTime(iso: string | null | undefined): string {
  if (!iso) return "Unavailable";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    day: "numeric",
    month: "short",
  }).format(dt);
}

export const AqiCenterpieceCard = React.memo(function AqiCenterpieceCard({
  aqi,
  profile,
  loading,
  error,
  onRetry,
}: AqiCenterpieceCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [whyOpen, setWhyOpen] = useState(false);
  const [techOpen, setTechOpen] = useState(false);

  if (loading && !aqi) {
    return (
      <section
        aria-label="Current air quality"
        className="vayu-card p-6 sm:p-8"
      >
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
          <div className="h-44 w-44 shrink-0 animate-pulse rounded-full bg-[var(--vayu-mint)]" />
          <div className="w-full space-y-3">
            <div className="h-5 w-40 animate-pulse rounded-full bg-[var(--vayu-surface-muted)]" />
            <div className="h-8 w-64 animate-pulse rounded-xl bg-[var(--vayu-surface-muted)]" />
            <div className="h-4 w-full max-w-md animate-pulse rounded-lg bg-[var(--vayu-surface-muted)]" />
            <div className="h-12 w-full max-w-lg animate-pulse rounded-2xl bg-[var(--vayu-mint)]" />
          </div>
        </div>
      </section>
    );
  }

  if (error && !aqi) {
    return (
      <section
        aria-label="Current air quality unavailable"
        className="vayu-card border-amber-300/60 bg-[var(--vayu-orange)] p-6 sm:p-8"
      >
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-sm font-medium text-amber-800 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4" />
              Live readings unavailable
            </div>
            <p className="text-base text-[var(--vayu-text-secondary)]">{error}</p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-full bg-[#287A55] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#206445]"
          >
            Try again
          </button>
        </div>
      </section>
    );
  }

  const naqi = aqi?.current.cpcb.naqi ?? null;
  const band = aqi?.current.cpcb.band ?? "Insufficient Data";
  const tone = getCpcbHealthTone(band);
  const progressRatio =
    naqi === null ? 0 : Math.min(1, Math.max(0.05, naqi / 450));
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progressRatio);

  const trend = aqi?.current.trend ?? null;
  const recommendation = getOneDailyRecommendation(
    naqi,
    profile,
    aqi?.cleanestWindow ?? null
  );

  return (
    <motion.section
      aria-label="Air quality overview"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32 }}
      className="vayu-card relative overflow-hidden p-6 sm:p-8"
    >
      {/* Lightweight atmospheric wind streamlines + particles accent */}
      <svg
        aria-hidden="true"
        className="vayu-wind-drift pointer-events-none absolute -right-8 top-4 h-32 w-56 opacity-25 dark:opacity-20"
        viewBox="0 0 240 120"
        fill="none"
      >
        <path
          d="M12 38C55 38 72 18 118 18C152 18 164 34 186 34C202 34 214 25 224 18"
          stroke={tone.ringColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M28 66C72 66 95 52 142 52C175 52 192 66 218 60"
          stroke="#287A55"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeDasharray="6 6"
        />
        <circle cx="96" cy="24" r="2.6" fill={tone.ringColor} />
        <circle cx="168" cy="46" r="2" fill="#287A55" />
        <circle cx="198" cy="78" r="2.4" fill={tone.ringColor} />
      </svg>

      {aqi?.isStaleFallback && (
        <div className="mb-5 flex items-center gap-2 rounded-2xl bg-[var(--vayu-orange)] px-4 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          Showing last saved readings because the live feed didn&apos;t respond just now.
        </div>
      )}

      <div className="relative flex flex-col items-center gap-7 lg:flex-row lg:items-center lg:gap-10">
        {/* Circular AQI gauge with ambient halo */}
        <div className="relative flex h-44 w-44 shrink-0 items-center justify-center">
          <div
            style={{ backgroundColor: tone.ringColor }}
            className="vayu-halo-pulse pointer-events-none absolute inset-4 rounded-full blur-xl"
          />
          <svg
            className="relative h-44 w-44 -rotate-90"
            viewBox="0 0 168 168"
            role="img"
            aria-label={
              naqi !== null
                ? `Indian CPCB NAQI score ${naqi}, ${band}`
                : "AQI score unavailable"
            }
          >
            <circle
              cx="84"
              cy="84"
              r={radius}
              className="stroke-[#E7EFE9] dark:stroke-[#23352B]"
              strokeWidth="12"
              fill="none"
            />
            <motion.circle
              cx="84"
              cy="84"
              r={radius}
              stroke={tone.ringColor}
              strokeWidth="12"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              initial={
                prefersReducedMotion
                  ? { strokeDashoffset: dashOffset }
                  : { strokeDashoffset: circumference }
              }
              animate={{ strokeDashoffset: dashOffset }}
              transition={{ duration: 0.75, ease: "easeOut" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--vayu-text-secondary)]">
              CPCB NAQI
            </span>
            <span className="mt-0.5 text-4xl font-bold tracking-tight text-[var(--vayu-text)]">
              <AnimatedNumber value={naqi} />
            </span>
            <span
              style={{
                backgroundColor: tone.pillBg,
                color: tone.pillText,
              }}
              className="mt-1.5 rounded-full px-3 py-0.5 text-xs font-semibold shadow-2xs"
            >
              {band}
            </span>
          </div>
        </div>

        {/* Essential Everyday View */}
        <div className="flex-1 text-center lg:text-left">
          <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-start">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--vayu-mint)] px-3 py-1 text-xs font-medium text-[#287A55] dark:text-[#6EE7B7]">
              <MapPin className="h-3.5 w-3.5" />
              {aqi?.location.name ?? profile.homeCity}
            </span>

            {trend && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${
                  trend.direction === "improving"
                    ? "bg-[var(--vayu-mint)] text-[#287A55] dark:text-[#6EE7B7]"
                    : trend.direction === "worsening"
                      ? "bg-[var(--vayu-orange)] text-amber-800 dark:text-amber-300"
                      : "bg-[var(--vayu-surface-muted)] text-[var(--vayu-text-secondary)]"
                }`}
              >
                {trend.direction === "improving" ? (
                  <TrendingDown className="h-3.5 w-3.5" />
                ) : trend.direction === "worsening" ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : (
                  <Minus className="h-3.5 w-3.5" />
                )}
                {trend.direction === "steady"
                  ? `Steady (${trend.comparedToLabel})`
                  : `${trend.delta > 0 ? `+${trend.delta}` : trend.delta} ${trend.comparedToLabel}`}
              </span>
            )}

            {loading && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--vayu-surface-muted)] px-3 py-1 text-[11px] font-medium text-[var(--vayu-text-secondary)]">
                <span className="h-1.5 w-1.5 animate-ping rounded-full bg-[#287A55]" />
                Updating...
              </span>
            )}
          </div>

          <h2 className="mt-3 text-xl font-semibold text-[var(--vayu-text)] sm:text-2xl">
            {tone.friendlyMessage}
          </h2>

          <div className="mt-3 rounded-2xl bg-[var(--vayu-mint)] px-4 py-3 text-sm leading-relaxed text-[#1B4332] dark:text-[#D1EFE0]">
            <span className="font-semibold text-[#287A55] dark:text-[#6EE7B7]">
              Today&apos;s main tip:{" "}
            </span>
            {recommendation}
          </div>

          {/* Transparent source & timestamp metadata */}
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-[var(--vayu-text-secondary)] lg:justify-start">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#287A55] dark:text-[#5CD399]" />
              Updated{" "}
              {formatObservedTime(
                aqi?.station?.observedAt ?? aqi?.fetchedAt
              )}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-[#287A55] dark:text-[#5CD399]" />
              {aqi?.station?.name
                ? `${aqi.station.name} (${aqi.sourceLabel})`
                : aqi?.sourceLabel ?? "Source loading"}
            </span>
          </div>

          {/* Progressive Disclosure Controls */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <button
              type="button"
              onClick={() => setWhyOpen((prev) => !prev)}
              aria-expanded={whyOpen}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--vayu-border)] bg-[var(--vayu-surface)] px-4 py-2 text-xs font-medium text-[#287A55] transition hover:bg-[var(--vayu-mint)] dark:text-[#6EE7B7]"
            >
              <Info className="h-3.5 w-3.5" />
              Why does this matter?
              {whyOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setTechOpen((prev) => !prev)}
              aria-expanded={techOpen}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] px-4 py-2 text-xs font-medium text-[var(--vayu-text-secondary)] transition hover:text-[var(--vayu-text)]"
            >
              View technical pollutant details
              {techOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Expandable "Why does this matter?" */}
      <AnimatePresence initial={false}>
        {whyOpen && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-5 rounded-2xl border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] p-4 text-sm leading-relaxed text-[var(--vayu-text-secondary)]">
              <p>
                VayuDost scores air using India&apos;s{" "}
                <strong className="font-semibold text-[var(--vayu-text)]">
                  CPCB National Air Quality Index (NAQI)
                </strong>{" "}
                from 0–500, driven by the highest pollutant sub-index (currently{" "}
                <strong className="font-semibold text-[var(--vayu-text)]">
                  {aqi?.current.cpcb.prominentPollutant ?? "fine particles"}
                </strong>
                ).
              </p>
              {aqi?.cleanestWindow && (
                <p className="mt-2">
                  Forecasted mildest 2-hour window:{" "}
                  <strong className="font-semibold text-[#287A55] dark:text-[#6EE7B7]">
                    {aqi.cleanestWindow.startTime.slice(11, 16)}–
                    {aqi.cleanestWindow.endTime.slice(11, 16)}
                  </strong>{" "}
                  (est. NAQI {aqi.cleanestWindow.avgNaqi}) — useful for brief
                  cross-ventilation, though outdoor haze can still shift.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Optional Technical Pollutant Breakdown */}
      <AnimatePresence initial={false}>
        {techOpen && aqi && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            <div className="mt-4 rounded-2xl border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--vayu-text)]">
                    Pollutant Breakdown &amp; Measurement Details
                  </h3>
                  <p className="text-xs text-[var(--vayu-text-secondary)]">
                    {aqi.sourceDetail} · {aqi.current.cpcb.validityNote}
                  </p>
                </div>
                {aqi.current.usAqi !== null && (
                  <span className="rounded-full bg-[var(--vayu-blue)] px-3 py-1 text-xs font-medium text-[#215987] dark:text-[#93C5FD]">
                    US AQI (separate scale): {aqi.current.usAqi}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                {aqi.current.cpcb.breakdown.map((item) => (
                  <div
                    key={item.pollutant}
                    className="rounded-2xl border border-[var(--vayu-border)] bg-[var(--vayu-surface)] p-3"
                  >
                    <div className="text-xs font-medium text-[var(--vayu-text-secondary)]">
                      {item.pollutant}
                    </div>
                    <div className="mt-1 text-base font-semibold text-[var(--vayu-text)]">
                      {item.concentration}{" "}
                      <span className="text-[11px] font-normal text-[var(--vayu-text-secondary)]">
                        {item.unit}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-[#287A55] dark:text-[#6EE7B7]">
                      Sub-index {item.subIndex}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
});
