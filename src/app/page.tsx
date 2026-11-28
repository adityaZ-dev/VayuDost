import React from "react";
import { buildTodaysPlan, getLiveAqiPayload } from "@/lib/aqi";
import {
  DEFAULT_HOUSEHOLD_PROFILE,
  DEFAULT_SAVED_LOCATIONS,
  DEFAULT_USER_ID,
  getCompletedPlanIdsForDate,
  getHouseholdProfile,
  getTodayDateKey,
  listSavedLocations,
  safeDbRead,
} from "@/lib/db";
import { VayuDostShell } from "@/components/VayuDostShell";
import type { LiveAqiPayload } from "@/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const userId = DEFAULT_USER_ID;

  const [{ data: profile }, { data: locations }, { data: completedIds }] =
    await Promise.all([
      safeDbRead(
        "HomePage profile",
        () => getHouseholdProfile(userId),
        DEFAULT_HOUSEHOLD_PROFILE
      ),
      safeDbRead(
        "HomePage locations",
        () => listSavedLocations(userId),
        DEFAULT_SAVED_LOCATIONS
      ),
      safeDbRead(
        "HomePage completions",
        () => getCompletedPlanIdsForDate(userId, getTodayDateKey()),
        [] as string[]
      ),
    ]);

  const primaryLoc = locations.find((l) => l.isDefault) ??
    locations[0] ?? {
      name: profile.homeCity,
      lat: profile.homeLat,
      lon: profile.homeLon,
    };

  let initialAqi: LiveAqiPayload | null = null;
  try {
    initialAqi = await getLiveAqiPayload(primaryLoc);
  } catch (err) {
    console.warn("[HomePage] Initial live AQI unavailable:", err);
  }

  const initialPlan = buildTodaysPlan(
    initialAqi,
    profile,
    new Set(completedIds)
  );

  return (
    <VayuDostShell
      initialProfile={profile}
      initialLocations={locations}
      initialAqi={initialAqi}
      initialPlan={initialPlan}
    />
  );
}
