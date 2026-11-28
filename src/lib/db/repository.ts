import { prisma } from "./prisma";
import type {
  CommuteMode,
  CookingFuel,
  ExerciseHabit,
  GeoLocation,
  HouseholdProfile,
} from "@/types";

export const DEFAULT_USER_ID = "default-household";

const DEFAULT_HOME: Pick<HouseholdProfile, "homeCity" | "homeLat" | "homeLon"> = {
  homeCity: "New Delhi",
  homeLat: 28.6139,
  homeLon: 77.209,
};

export function getTodayDateKey(date: Date = new Date()): string {
  // Format YYYY-MM-DD in IST so India households roll over cleanly at midnight
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function mapProfileRow(row: {
  userId: string;
  homeCity: string;
  homeLat: number;
  homeLon: number;
  hasAdults: boolean;
  hasChildren: boolean;
  hasElderly: boolean;
  hasRespiratorySensitivity: boolean;
  onboardingComplete: boolean;
  commuteMode: string;
  exerciseHabit: string;
  cookingFuel: string;
  hasAirPurifier: boolean;
  updatedAt: Date;
}): HouseholdProfile {
  return {
    userId: row.userId,
    homeCity: row.homeCity,
    homeLat: row.homeLat,
    homeLon: row.homeLon,
    hasAdults: row.hasAdults,
    hasChildren: row.hasChildren,
    hasElderly: row.hasElderly,
    hasRespiratorySensitivity: row.hasRespiratorySensitivity,
    onboardingComplete: row.onboardingComplete,
    commuteMode: row.commuteMode as CommuteMode,
    exerciseHabit: row.exerciseHabit as ExerciseHabit,
    cookingFuel: row.cookingFuel as CookingFuel,
    hasAirPurifier: row.hasAirPurifier,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getHouseholdProfile(
  userId: string = DEFAULT_USER_ID
): Promise<HouseholdProfile> {
  const existing = await prisma.householdProfile.findUnique({
    where: { userId },
  });
  if (existing) {
    return mapProfileRow(existing);
  }

  const created = await prisma.householdProfile.create({
    data: {
      userId,
      homeCity: DEFAULT_HOME.homeCity,
      homeLat: DEFAULT_HOME.homeLat,
      homeLon: DEFAULT_HOME.homeLon,
      hasAdults: true,
      hasChildren: false,
      hasElderly: false,
      hasRespiratorySensitivity: false,
      onboardingComplete: false,
      commuteMode: "public_transport",
      exerciseHabit: "light_outdoor",
      cookingFuel: "lpg_electric",
      hasAirPurifier: false,
    },
  });
  return mapProfileRow(created);
}

export async function upsertHouseholdProfile(
  userId: string = DEFAULT_USER_ID,
  patch: Partial<Omit<HouseholdProfile, "userId" | "updatedAt">>
): Promise<HouseholdProfile> {
  const current = await getHouseholdProfile(userId);
  const updated = await prisma.householdProfile.update({
    where: { userId },
    data: {
      homeCity: patch.homeCity ?? current.homeCity,
      homeLat: patch.homeLat ?? current.homeLat,
      homeLon: patch.homeLon ?? current.homeLon,
      hasAdults: patch.hasAdults ?? current.hasAdults,
      hasChildren: patch.hasChildren ?? current.hasChildren,
      hasElderly: patch.hasElderly ?? current.hasElderly,
      hasRespiratorySensitivity:
        patch.hasRespiratorySensitivity ?? current.hasRespiratorySensitivity,
      onboardingComplete:
        patch.onboardingComplete ?? current.onboardingComplete,
      commuteMode: patch.commuteMode ?? current.commuteMode,
      exerciseHabit: patch.exerciseHabit ?? current.exerciseHabit,
      cookingFuel: patch.cookingFuel ?? current.cookingFuel,
      hasAirPurifier: patch.hasAirPurifier ?? current.hasAirPurifier,
    },
  });
  return mapProfileRow(updated);
}

export async function listSavedLocations(
  userId: string = DEFAULT_USER_ID
): Promise<GeoLocation[]> {
  let rows = await prisma.savedLocation.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });

  if (rows.length === 0) {
    const profile = await getHouseholdProfile(userId);
    const initial = await prisma.savedLocation.create({
      data: {
        userId,
        name: profile.homeCity,
        country: "India",
        admin1: "Delhi",
        lat: profile.homeLat,
        lon: profile.homeLon,
        isDefault: true,
      },
    });
    rows = [initial];
  }

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    country: row.country ?? undefined,
    admin1: row.admin1 ?? undefined,
    lat: row.lat,
    lon: row.lon,
    isDefault: row.isDefault,
  }));
}

export async function saveLocation(
  userId: string = DEFAULT_USER_ID,
  loc: Omit<GeoLocation, "id">
): Promise<GeoLocation> {
  const existing = await prisma.savedLocation.findMany({
    where: { userId },
  });

  const duplicate = existing.find(
    (item) =>
      Math.abs(item.lat - loc.lat) < 0.01 && Math.abs(item.lon - loc.lon) < 0.01
  );

  if (loc.isDefault) {
    await prisma.savedLocation.updateMany({
      where: { userId, isDefault: true },
      data: { isDefault: false },
    });
  }

  if (duplicate) {
    const updated = await prisma.savedLocation.update({
      where: { id: duplicate.id },
      data: {
        name: loc.name,
        country: loc.country ?? duplicate.country,
        admin1: loc.admin1 ?? duplicate.admin1,
        isDefault: loc.isDefault ?? duplicate.isDefault,
      },
    });
    return {
      id: updated.id,
      name: updated.name,
      country: updated.country ?? undefined,
      admin1: updated.admin1 ?? undefined,
      lat: updated.lat,
      lon: updated.lon,
      isDefault: updated.isDefault,
    };
  }

  const created = await prisma.savedLocation.create({
    data: {
      userId,
      name: loc.name,
      country: loc.country ?? null,
      admin1: loc.admin1 ?? null,
      lat: loc.lat,
      lon: loc.lon,
      isDefault: Boolean(loc.isDefault),
    },
  });

  if (created.isDefault) {
    await upsertHouseholdProfile(userId, {
      homeCity: created.name,
      homeLat: created.lat,
      homeLon: created.lon,
    });
  }

  return {
    id: created.id,
    name: created.name,
    country: created.country ?? undefined,
    admin1: created.admin1 ?? undefined,
    lat: created.lat,
    lon: created.lon,
    isDefault: created.isDefault,
  };
}

export async function removeSavedLocation(
  userId: string = DEFAULT_USER_ID,
  id: string
): Promise<boolean> {
  const row = await prisma.savedLocation.findFirst({
    where: { id, userId },
  });
  if (!row) return false;

  await prisma.savedLocation.delete({ where: { id: row.id } });

  if (row.isDefault) {
    const next = await prisma.savedLocation.findFirst({
      where: { userId },
      orderBy: { createdAt: "asc" },
    });
    if (next) {
      await prisma.savedLocation.update({
        where: { id: next.id },
        data: { isDefault: true },
      });
    }
  }
  return true;
}

export async function getCompletedPlanIdsForDate(
  userId: string = DEFAULT_USER_ID,
  dateKey: string = getTodayDateKey()
): Promise<string[]> {
  const rows = await prisma.dailyPlanCompletion.findMany({
    where: { userId, dateKey, completed: true },
    select: { actionId: true },
  });
  return rows.map((r) => r.actionId);
}

export async function togglePlanCompletion(
  userId: string = DEFAULT_USER_ID,
  dateKey: string,
  actionId: string,
  completed: boolean
): Promise<{ actionId: string; completed: boolean }> {
  await prisma.dailyPlanCompletion.upsert({
    where: {
      userId_dateKey_actionId: { userId, dateKey, actionId },
    },
    update: {
      completed,
      completedAt: new Date(),
    },
    create: {
      userId,
      dateKey,
      actionId,
      completed,
    },
  });
  return { actionId, completed };
}

const POLLUTION_CATEGORIES: ReadonlyArray<
  import("@/types").PollutionCategory
> = [
  "waste_burning",
  "construction_dust",
  "road_dust",
  "industrial_smoke",
  "vehicle_exhaust",
  "other",
];

function mapReportRow(row: {
  id: string;
  city: string;
  locality: string;
  category: string;
  severity: string;
  description: string;
  status: string;
  upvotes: number;
  createdAt: Date;
  expiresAt: Date;
}): import("@/types").PollutionReportRecord {
  return {
    id: row.id,
    city: row.city,
    locality: row.locality,
    category: row.category as import("@/types").PollutionCategory,
    severity: row.severity as import("@/types").PollutionSeverity,
    description: row.description,
    status: row.status as import("@/types").PollutionStatus,
    upvotes: row.upvotes,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
  };
}

export async function listActiveCommunityReports(params: {
  city?: string;
  sort?: "recent" | "top";
}): Promise<{
  reports: import("@/types").PollutionReportRecord[];
  summary: import("@/types").CommunitySummary;
}> {
  const now = new Date();
  const cityFilter = params.city?.trim();
  const orderBy =
    params.sort === "top"
      ? [{ upvotes: "desc" as const }, { createdAt: "desc" as const }]
      : [{ createdAt: "desc" as const }];

  const allActive = await prisma.pollutionReport.findMany({
    where: {
      expiresAt: { gt: now },
    },
    orderBy,
  });

  // SQLite default LIKE/equals can be case-sensitive for non-ASCII or mixed casing; match cleanly
  const matching = cityFilter
    ? allActive.filter(
        (r) => r.city.toLowerCase() === cityFilter.toLowerCase()
      )
    : allActive;

  const categoryCounts: Record<import("@/types").PollutionCategory, number> = {
    waste_burning: 0,
    construction_dust: 0,
    road_dust: 0,
    industrial_smoke: 0,
    vehicle_exhaust: 0,
    other: 0,
  };

  let corroboratedCount = 0;
  let resolvedCount = 0;

  for (const r of matching) {
    if (
      POLLUTION_CATEGORIES.includes(
        r.category as import("@/types").PollutionCategory
      )
    ) {
      categoryCounts[r.category as import("@/types").PollutionCategory] += 1;
    }
    if (r.status === "corroborated") corroboratedCount += 1;
    if (r.status === "resolved") resolvedCount += 1;
  }

  let topCategory: import("@/types").PollutionCategory | null = null;
  let topCount = 0;
  for (const cat of POLLUTION_CATEGORIES) {
    if (categoryCounts[cat] > topCount) {
      topCount = categoryCounts[cat];
      topCategory = cat;
    }
  }

  return {
    reports: matching.map(mapReportRow),
    summary: {
      totalActive: matching.length,
      corroboratedCount,
      resolvedCount,
      topCategory,
      categoryCounts,
    },
  };
}

export async function createCommunityReport(input: {
  city: string;
  locality: string;
  category: import("@/types").PollutionCategory;
  severity: import("@/types").PollutionSeverity;
  description: string;
}): Promise<import("@/types").PollutionReportRecord> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const created = await prisma.pollutionReport.create({
    data: {
      city: input.city.trim(),
      locality: input.locality.trim(),
      category: input.category,
      severity: input.severity,
      description: input.description.trim(),
      status: "reported",
      upvotes: 1,
      expiresAt,
    },
  });
  return mapReportRow(created);
}

export async function patchCommunityReport(
  id: string,
  action: "confirm" | "resolve",
  voterId: string = DEFAULT_USER_ID
): Promise<{
  report: import("@/types").PollutionReportRecord;
  alreadyVoted: boolean;
} | null> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.pollutionReport.findUnique({ where: { id } });
    if (!existing) return null;

    if (action === "resolve") {
      const updated = await tx.pollutionReport.update({
        where: { id },
        data: { status: "resolved" },
      });
      return { report: mapReportRow(updated), alreadyVoted: false };
    }

    const existingVote = await tx.pollutionVote.findUnique({
      where: { reportId_voterId: { reportId: id, voterId } },
    });
    if (existingVote) {
      return { report: mapReportRow(existing), alreadyVoted: true };
    }

    await tx.pollutionVote.create({
      data: { reportId: id, voterId },
    });

    const nextUpvotes = existing.upvotes + 1;
    const nextStatus =
      existing.status === "resolved"
        ? "resolved"
        : nextUpvotes >= 3
          ? "corroborated"
          : existing.status;

    const updated = await tx.pollutionReport.update({
      where: { id },
      data: {
        upvotes: nextUpvotes,
        status: nextStatus,
      },
    });
    return { report: mapReportRow(updated), alreadyVoted: false };
  });
}
