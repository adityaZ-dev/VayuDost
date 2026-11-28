"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Cloud,
  CloudFog,
  CloudRain,
  CloudSun,
  Droplets,
  Home,
  Sun,
  Trees,
  Wind,
} from "lucide-react";
import type { HouseholdProfile, LiveAqiPayload } from "@/types";

interface SupportingCardsProps {
  aqi: LiveAqiPayload | null;
  profile: HouseholdProfile;
  loading: boolean;
}

function WeatherGlyph({ summary }: { summary: string | undefined }) {
  const s = (summary ?? "").toLowerCase();
  const cls = "h-5 w-5";
  if (s.includes("clear")) return <Sun className={cls} />;
  if (s.includes("fog") || s.includes("mist")) return <CloudFog className={cls} />;
  if (s.includes("rain") || s.includes("shower") || s.includes("storm"))
    return <CloudRain className={cls} />;
  if (s.includes("partly")) return <CloudSun className={cls} />;
  return <Cloud className={cls} />;
}

export const SupportingCards = React.memo(function SupportingCards({
  aqi,
  profile,
  loading,
}: SupportingCardsProps) {
  const prefersReducedMotion = useReducedMotion();

  if (loading && !aqi) {
    return (
      <section
        aria-label="Daily conditions summary"
        className="grid gap-4 md:grid-cols-3"
      >
        {[0, 1, 2].map((i) => (
          <div key={i} className="vayu-card h-40 animate-pulse p-5" />
        ))}
      </section>
    );
  }

  const naqi = aqi?.current.cpcb.naqi ?? null;
  const prominent = aqi?.current.cpcb.prominentPollutant;
  const weather = aqi?.current.weather;
  const wind = weather?.windSpeedKmh ?? null;

  const outdoorSummary =
    naqi === null
      ? "Waiting for live local readings before outdoor guidance."
      : naqi <= 100
        ? "Outdoor air is comfortable for walks, kids' play, and light sports."
        : naqi <= 200
          ? "Fine for brief errands; choose calmer streets away from busy traffic."
          : "Limit vigorous outdoor activity and wear a snug N95 in traffic.";

  const indoorGuidance =
    naqi !== null && naqi > 200
      ? profile.hasAirPurifier
        ? "Keep windows closed, run your air purifier on medium in occupied rooms, and use exhaust while cooking."
        : "Keep windows closed during smog peaks, damp-mop floors instead of dry sweeping, and run the kitchen exhaust."
      : aqi?.cleanestWindow
        ? `Air looks mildest around ${aqi.cleanestWindow.startTime.slice(11, 16)}–${aqi.cleanestWindow.endTime.slice(11, 16)} for 15–20 min cross-ventilation.`
        : "Open windows briefly when outdoor haze clears and vent kitchen smoke right away.";

  const cardMotion = (delay: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.28, delay },
        };

  return (
    <section
      aria-label="Outdoor, indoor, and weather snapshot"
      className="grid gap-4 md:grid-cols-3"
    >
      {/* Card 1: Outdoor Air Conditions */}
      <motion.article
        {...cardMotion(0.05)}
        className="vayu-card vayu-card-interactive flex flex-col justify-between p-5"
      >
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--vayu-mint)] text-[#287A55] dark:text-[#6EE7B7]">
              <Trees className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--vayu-text)]">
                Outdoor Air
              </h3>
              <p className="text-xs text-[var(--vayu-text-secondary)]">
                {prominent
                  ? `Main driver: ${prominent}`
                  : "Local outdoor guidance"}
              </p>
            </div>
          </div>
          <p className="mt-3.5 text-sm leading-relaxed text-[var(--vayu-text-secondary)]">
            {outdoorSummary}
          </p>
        </div>
        {aqi?.cleanestWindow && (
          <div className="mt-4 inline-flex w-fit items-center rounded-full bg-[var(--vayu-mint)] px-3 py-1 text-xs font-medium text-[#287A55] dark:text-[#6EE7B7]">
            Mildest est.: {aqi.cleanestWindow.startTime.slice(11, 16)}–
            {aqi.cleanestWindow.endTime.slice(11, 16)}
          </div>
        )}
      </motion.article>

      {/* Card 2: Indoor Air Guidance */}
      <motion.article
        {...cardMotion(0.11)}
        className="vayu-card vayu-card-interactive flex flex-col justify-between p-5"
      >
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--vayu-lavender)] text-[#5B458C] dark:text-[#C4B5FD]">
              <Home className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--vayu-text)]">
                Indoor Guidance
              </h3>
              <p className="text-xs text-[var(--vayu-text-secondary)]">
                {profile.hasAirPurifier
                  ? "Purifier-ready home"
                  : "Natural ventilation"}
              </p>
            </div>
          </div>
          <p className="mt-3.5 text-sm leading-relaxed text-[var(--vayu-text-secondary)]">
            {indoorGuidance}
          </p>
        </div>
        <div className="mt-4 inline-flex w-fit items-center rounded-full bg-[var(--vayu-lavender)] px-3 py-1 text-xs font-medium text-[#5B458C] dark:text-[#DDD6FE]">
          Cooking fuel:{" "}
          {profile.cookingFuel === "lpg_electric"
            ? "LPG / Electric"
            : profile.cookingFuel === "mixed"
              ? "Mixed"
              : "Solid / Biomass"}
        </div>
      </motion.article>

      {/* Card 3: Weather Conditions */}
      <motion.article
        {...cardMotion(0.17)}
        className="vayu-card vayu-card-interactive flex flex-col justify-between p-5"
      >
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--vayu-blue)] text-[#215987] dark:text-[#93C5FD]">
              <WeatherGlyph summary={weather?.weatherSummary} />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--vayu-text)]">
                Weather
              </h3>
              <p className="text-xs text-[var(--vayu-text-secondary)]">
                {weather?.weatherSummary ?? "Unavailable"}
              </p>
            </div>
          </div>

          <div className="mt-3.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[var(--vayu-text)]">
              {weather?.temperatureC !== null &&
              weather?.temperatureC !== undefined
                ? `${Math.round(weather.temperatureC)}°C`
                : "—"}
            </span>
            <span className="text-xs text-[var(--vayu-text-secondary)]">
              {wind !== null
                ? wind < 8
                  ? "Calm air — smoke disperses slowly"
                  : "Steady breeze helps clear haze"
                : "Wind reading unavailable"}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-xs font-medium text-[#215987] dark:text-[#BFDBFE]">
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--vayu-blue)] px-3 py-1">
            <Droplets className="h-3.5 w-3.5" />
            {weather?.humidityPct !== null && weather?.humidityPct !== undefined
              ? `${Math.round(weather.humidityPct)}% humidity`
              : "Humidity —"}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--vayu-blue)] px-3 py-1">
            <Wind className="h-3.5 w-3.5" />
            {wind !== null ? `${wind.toFixed(1)} km/h` : "Wind —"}
          </span>
        </div>
      </motion.article>
    </section>
  );
});
