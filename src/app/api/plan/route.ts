import { NextResponse } from "next/server";
import { z } from "zod";
import { buildTodaysPlan, getLiveAqiPayload } from "@/lib/aqi";
import {
  DEFAULT_HOUSEHOLD_PROFILE,
  getCompletedPlanIdsForDate,
  getHouseholdProfile,
  getTodayDateKey,
  safeDbRead,
  togglePlanCompletion,
} from "@/lib/db";
import { getRequestUserId } from "@/lib/db/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const toggleSchema = z.object({
  actionId: z.string().trim().min(1).max(100),
  completed: z.boolean(),
  dateKey: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = getRequestUserId(request);
    const { data: profile } = await safeDbRead(
      "/api/plan profile",
      () => getHouseholdProfile(userId),
      DEFAULT_HOUSEHOLD_PROFILE
    );

    const latRaw = searchParams.get("lat");
    const lonRaw = searchParams.get("lon");
    const nameParam = searchParams.get("name")?.trim();

    const lat = latRaw ? Number(latRaw) : profile.homeLat;
    const lon = lonRaw ? Number(lonRaw) : profile.homeLon;
    const name = nameParam || profile.homeCity;

    let aqi = null;
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      try {
        aqi = await getLiveAqiPayload({ name, lat, lon });
      } catch {
        aqi = null;
      }
    }

    const dateKey = getTodayDateKey();
    const { data: completedIds } = await safeDbRead(
      "/api/plan completions",
      () => getCompletedPlanIdsForDate(userId, dateKey),
      [] as string[]
    );
    const items = buildTodaysPlan(aqi, profile, new Set(completedIds));

    return NextResponse.json({ dateKey, items });
  } catch (err) {
    console.error("[/api/plan GET] failed:", err);
    return NextResponse.json(
      { error: "Failed to build today's plan." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid plan update payload." },
        { status: 400 }
      );
    }

    const userId = getRequestUserId(request);
    const dateKey = parsed.data.dateKey ?? getTodayDateKey();
    const result = await togglePlanCompletion(
      userId,
      dateKey,
      parsed.data.actionId,
      parsed.data.completed
    );

    return NextResponse.json({ dateKey, ...result });
  } catch (err) {
    console.error("[/api/plan POST] failed:", err);
    return NextResponse.json(
      { error: "Failed to save plan progress." },
      { status: 500 }
    );
  }
}
