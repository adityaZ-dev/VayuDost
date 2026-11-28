import { NextResponse } from "next/server";
import { z } from "zod";
import {
  DEFAULT_HOUSEHOLD_PROFILE,
  getHouseholdProfile,
  safeDbRead,
  upsertHouseholdProfile,
} from "@/lib/db";
import { getRequestUserId } from "@/lib/db/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const profilePatchSchema = z.object({
  homeCity: z.string().trim().min(1).max(120).optional(),
  homeLat: z.number().min(-90).max(90).optional(),
  homeLon: z.number().min(-180).max(180).optional(),
  hasAdults: z.boolean().optional(),
  hasChildren: z.boolean().optional(),
  hasElderly: z.boolean().optional(),
  hasRespiratorySensitivity: z.boolean().optional(),
  onboardingComplete: z.boolean().optional(),
  commuteMode: z
    .enum(["car", "public_transport", "walking", "cycling"])
    .optional(),
  exerciseHabit: z
    .enum(["indoor", "light_outdoor", "intense_outdoor"])
    .optional(),
  cookingFuel: z.enum(["lpg_electric", "mixed", "biomass_solid"]).optional(),
  hasAirPurifier: z.boolean().optional(),
});

export async function GET(request: Request) {
  try {
    const userId = getRequestUserId(request);
    const { data: profile, dbUnavailable } = await safeDbRead(
      "/api/profile GET",
      () => getHouseholdProfile(userId),
      DEFAULT_HOUSEHOLD_PROFILE
    );
    return NextResponse.json({ profile, dbUnavailable });
  } catch (err) {
    console.error("[/api/profile GET] failed:", err);
    return NextResponse.json(
      { error: "Failed to load household profile." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const parsed = profilePatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid profile values supplied." },
        { status: 400 }
      );
    }

    const userId = getRequestUserId(request);
    const profile = await upsertHouseholdProfile(userId, parsed.data);
    return NextResponse.json({ profile });
  } catch (err) {
    console.error("[/api/profile PUT] failed:", err);
    return NextResponse.json(
      { error: "Failed to save household profile." },
      { status: 500 }
    );
  }
}
