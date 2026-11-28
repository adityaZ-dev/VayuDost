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
import type { GeoLocation, HouseholdProfile, LiveAqiPayload } from "@/types";

export const dynamic = "force-dynamic";

const FALLBACK_PROFILE: HouseholdProfile = {
  userId: DEFAULT_USER_ID,
  homeCity: "New Delhi",
  homeLat: 28.6139,
  homeLon: 77.209,
  hasAdults: true,
  hasChildren: false,
  hasElderly: false,
  hasRespiratorySensitivity: false,
  onboardingComplete: false,
  commuteMode: "public_transport",
  exerciseHabit: "light_outdoor",
  cookingFuel: "lpg_electric",
  hasAirPurifier: false,
};

const FALLBACK_LOCATIONS: GeoLocation[] = [
  {
    id: "fallback-delhi",
    name: "New Delhi",
    country: "India",
    admin1: "Delhi",
    lat: 28.6139,
    lon: 77.209,
    isDefault: true,
  },
];

export default async function HomePage() {
  const userId = DEFAULT_USER_ID;

  let profile = FALLBACK_PROFILE;
  let locations = FALLBACK_LOCATIONS;
  let completedIds: string[] = [];

  try {
    profile = await getHouseholdProfile(userId);
    locations = await listSavedLocations(userId);
    completedIds = await getCompletedPlanIdsForDate(
      userId,
      getTodayDateKey()
    );
  } catch (dbErr) {
    console.warn(
      "[HomePage] Database unavailable or unmigrated; using safe defaults:",
      dbErr instanceof Error ? dbErr.message : dbErr
    );
  }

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
