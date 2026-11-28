import React from "react";
import { buildTodaysPlan, getLiveAqiPayload } from "@/lib/aqi";
import {
  DEFAULT_USER_ID,
  getCompletedPlanIdsForDate,
  getHouseholdProfile,
  getTodayDateKey,
  listSavedLocations,
} from "@/lib/db";
import { VayuDostShell } from "@/components/VayuDostShell";
import type { LiveAqiPayload } from "@/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const userId = DEFAULT_USER_ID;
  const profile = await getHouseholdProfile(userId);
  const locations = await listSavedLocations(userId);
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

  const completedIds = await getCompletedPlanIdsForDate(
    userId,
    getTodayDateKey()
  );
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
