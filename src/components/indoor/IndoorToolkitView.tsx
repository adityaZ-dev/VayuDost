"use client";

import React, { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Check,
  Flame,
  ShieldCheck,
  Sparkles,
  Wind,
} from "lucide-react";
import type { HouseholdProfile, LiveAqiPayload } from "@/types";

interface IndoorToolkitViewProps {
  aqi: LiveAqiPayload | null;
  profile: HouseholdProfile;
}

const ROOM_SIZES = [
  { id: "small", label: "Bedroom (~150 sq ft)", recommendedCadr: "200+ m³/h" },
  {
    id: "medium",
    label: "Living room (~300 sq ft)",
    recommendedCadr: "350+ m³/h",
  },
  { id: "large", label: "Open hall (~500 sq ft)", recommendedCadr: "550+ m³/h" },
] as const;

export function IndoorToolkitView({ aqi, profile }: IndoorToolkitViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [roomSize, setRoomSize] =
    useState<(typeof ROOM_SIZES)[number]["id"]>("medium");
  const [checks, setChecks] = useState<Record<string, boolean>>({});

  const naqi = aqi?.current.cpcb.naqi ?? null;
  const cleanestWin = aqi?.cleanestWindow ?? null;
  const selectedRoom = useMemo(
    () => ROOM_SIZES.find((r) => r.id === roomSize) ?? ROOM_SIZES[1],
    [roomSize]
  );

  const toggle = (key: string) =>
    setChecks((prev) => ({ ...prev, [key]: !prev[key] }));

  const purifierModeGuidance =
    naqi === null
      ? "Run on Auto or Medium when windows are shut and check pre-filter dust weekly."
      : naqi > 250
        ? "Outdoor smog is heavy: seal door/window gaps and run HEPA on High while occupied, switching to Sleep mode at night."
        : naqi > 150
          ? "Run HEPA on Medium during evening/morning peaks and keep doors shut."
          : "Outdoor air is relatively mild — Low/Auto keeps indoor allergens and dust low effortlessly.";

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      {/* Header Card */}
      <section className="vayu-card p-6 sm:p-7">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#287A55] dark:text-[#6EE7B7]">
          Indoor Air Quality Toolkit
        </span>
        <h2 className="mt-1 text-xl font-semibold text-[var(--vayu-text)] sm:text-2xl">
          Practical ways to keep indoor air cleaner
        </h2>
        <p className="mt-1 text-sm text-[var(--vayu-text-secondary)]">
          Adapted to{" "}
          <strong className="text-[var(--vayu-text)]">
            {aqi?.location.name ?? profile.homeCity}
          </strong>{" "}
          (currently {naqi !== null ? `NAQI ${naqi}` : "awaiting live score"})
          and your home setup.
        </p>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        {/* 1. Smart Ventilation Guidance */}
        <article className="vayu-card p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--vayu-blue)] text-[#215987] dark:text-[#93C5FD]">
              <Wind className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--vayu-text)]">
                Ventilation Guidance
              </h3>
              <p className="text-xs text-[var(--vayu-text-secondary)]">
                When to open vs seal windows
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-2xl bg-[var(--vayu-surface-muted)] p-4 text-sm text-[var(--vayu-text)]">
            {naqi !== null && naqi > 220 ? (
              <p>
                Keep windows closed right now while outdoor NAQI is elevated.
                {cleanestWin
                  ? ` Forecast indicates a slightly milder slot around ${cleanestWin.startTime.slice(11, 16)}–${cleanestWin.endTime.slice(11, 16)} for a short 10-minute airing.`
                  : " Wait until afternoon haze disperses before airing rooms."}
              </p>
            ) : (
              <p>
                Cross-ventilate opposite windows for 15–20 minutes
                {cleanestWin
                  ? ` around ${cleanestWin.startTime.slice(11, 16)}–${cleanestWin.endTime.slice(11, 16)}`
                  : " mid-afternoon"}{" "}
                to clear indoor CO₂ and kitchen moisture.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => toggle("seal-drafts")}
            className={`mt-4 flex w-full items-center justify-between rounded-2xl border px-4 py-2.5 text-left text-xs font-medium transition ${
              checks["seal-drafts"]
                ? "border-[#287A55] bg-[var(--vayu-mint)] text-[#287A55] dark:text-[#6EE7B7]"
                : "border-[var(--vayu-border)] text-[var(--vayu-text-secondary)]"
            }`}
          >
            <span>Check door &amp; window seals on main road side</span>
            <Check
              className={`h-4 w-4 ${
                checks["seal-drafts"] ? "opacity-100" : "opacity-25"
              }`}
            />
          </button>
        </article>

        {/* 2. Indoor Smoke Reduction */}
        <article className="vayu-card p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--vayu-orange)] text-[#9A4A0B] dark:text-amber-300">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--vayu-text)]">
                Indoor Smoke Reduction
              </h3>
              <p className="text-xs text-[var(--vayu-text-secondary)]">
                Kitchen, incense &amp; combustion habits
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[var(--vayu-text-secondary)]">
            {profile.cookingFuel === "biomass_solid"
              ? "Solid/biomass fuels release dense indoor smoke: always vent cooking exhaust directly outdoors and keep children out of the kitchen."
              : "Even clean LPG or electric frying emits fine aerosol spikes. Switch on your chimney or exhaust fan 5 minutes before cooking and leave it on for 10 minutes after."}
          </p>

          <div className="mt-4 space-y-2">
            {[
              { id: "chimney", label: "Run kitchen exhaust during tadka/frying" },
              {
                id: "no-smoke",
                label: "Pause indoor agarbatti, dhoop & scented candles today",
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => toggle(item.id)}
                className={`flex w-full items-center justify-between rounded-2xl border px-4 py-2.5 text-left text-xs font-medium transition ${
                  checks[item.id]
                    ? "border-[#287A55] bg-[var(--vayu-mint)] text-[#287A55] dark:text-[#6EE7B7]"
                    : "border-[var(--vayu-border)] text-[var(--vayu-text-secondary)]"
                }`}
              >
                <span>{item.label}</span>
                <Check
                  className={`h-4 w-4 ${
                    checks[item.id] ? "opacity-100" : "opacity-25"
                  }`}
                />
              </button>
            ))}
          </div>
        </article>

        {/* 3. Dust Control */}
        <article className="vayu-card p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--vayu-lavender)] text-[#5B458C] dark:text-[#C4B5FD]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--vayu-text)]">
                Dust Control
              </h3>
              <p className="text-xs text-[var(--vayu-text-secondary)]">
                Stop settled dust from resuspending
              </p>
            </div>
          </div>

          <ul className="mt-4 space-y-2.5 text-sm text-[var(--vayu-text-secondary)]">
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#287A55]" />
              Use a damp microfiber mop or cloth instead of dry jhadu/brooming.
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#287A55]" />
              Leave outdoor shoes at the entrance mat so road dust stays outside.
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#287A55]" />
              Wash pillowcases and soft throws weekly to reduce trapped PM10.
            </li>
          </ul>
        </article>

        {/* 4. Interactive HEPA Purifier Sizing & Usage Guide */}
        <article className="vayu-card p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--vayu-mint)] text-[#287A55] dark:text-[#6EE7B7]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--vayu-text)]">
                HEPA Purifier Guidance
              </h3>
              <p className="text-xs text-[var(--vayu-text-secondary)]">
                Room sizing &amp; speed advisor
              </p>
            </div>
          </div>

          <div className="mt-4">
            <span className="text-xs font-medium text-[var(--vayu-text-secondary)]">
              Select room size:
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {ROOM_SIZES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRoomSize(r.id)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    roomSize === r.id
                      ? "border-[#287A55] bg-[#287A55] text-white"
                      : "border-[var(--vayu-border)] text-[var(--vayu-text-secondary)] hover:text-[var(--vayu-text)]"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 rounded-2xl bg-[var(--vayu-mint)] p-4 text-xs leading-relaxed text-[#1B4332] dark:text-[#D1EFE0]">
            <div>
              Recommended CADR target:{" "}
              <strong className="font-semibold">
                {selectedRoom.recommendedCadr}
              </strong>{" "}
              (True HEPA H13, zero ionizer/ozone).
            </div>
            <p className="mt-1.5">{purifierModeGuidance}</p>
          </div>
        </article>
      </div>
    </motion.div>
  );
}
