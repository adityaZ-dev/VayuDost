import type {
  CommunitySummary,
  GeoLocation,
  HouseholdProfile,
} from "@/types";
import { DEFAULT_USER_ID } from "./repository";

export const DEFAULT_HOUSEHOLD_PROFILE: HouseholdProfile = {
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

export const DEFAULT_SAVED_LOCATIONS: GeoLocation[] = [
  {
    id: "default-delhi",
    name: "New Delhi",
    country: "India",
    admin1: "Delhi",
    lat: 28.6139,
    lon: 77.209,
    isDefault: true,
  },
];

export const EMPTY_COMMUNITY_SUMMARY: CommunitySummary = {
  totalActive: 0,
  corroboratedCount: 0,
  resolvedCount: 0,
  topCategory: null,
  categoryCounts: {
    waste_burning: 0,
    construction_dust: 0,
    road_dust: 0,
    industrial_smoke: 0,
    vehicle_exhaust: 0,
    other: 0,
  },
};

export async function safeDbRead<T>(
  label: string,
  fn: () => Promise<T>,
  fallback: T
): Promise<{ data: T; dbUnavailable: boolean }> {
  try {
    return { data: await fn(), dbUnavailable: false };
  } catch (err) {
    console.warn(
      `[${label}] Database unavailable/unmigrated; using safe fallback:`,
      err instanceof Error ? err.message : err
    );
    return { data: fallback, dbUnavailable: true };
  }
}
