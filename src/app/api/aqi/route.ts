import { NextResponse } from "next/server";
import { z } from "zod";
import { getLiveAqiPayload } from "@/lib/aqi";
import {
  DEFAULT_HOUSEHOLD_PROFILE,
  getHouseholdProfile,
  safeDbRead,
} from "@/lib/db";
import { getRequestUserId } from "@/lib/db/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const coordQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const latRaw = searchParams.get("lat");
    const lonRaw = searchParams.get("lon");
    const nameParam = searchParams.get("name")?.trim();
    const admin1Param = searchParams.get("admin1")?.trim();
    const countryParam = searchParams.get("country")?.trim();

    let lat: number;
    let lon: number;
    let name = nameParam || "New Delhi";

    if (latRaw !== null && lonRaw !== null) {
      const parsedCoords = coordQuerySchema.safeParse({
        lat: latRaw,
        lon: lonRaw,
      });
      if (!parsedCoords.success) {
        return NextResponse.json(
          { error: "Invalid coordinates supplied." },
          { status: 400 }
        );
      }
      lat = parsedCoords.data.lat;
      lon = parsedCoords.data.lon;
    } else {
      const userId = getRequestUserId(request);
      const { data: profile } = await safeDbRead(
        "/api/aqi profile",
        () => getHouseholdProfile(userId),
        DEFAULT_HOUSEHOLD_PROFILE
      );
      lat = profile.homeLat;
      lon = profile.homeLon;
      if (!nameParam) {
        name = profile.homeCity;
      }
    }

    const payload = await getLiveAqiPayload({
      name,
      lat,
      lon,
      admin1: admin1Param || undefined,
      country: countryParam || undefined,
    });

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "private, max-age=60, stale-while-revalidate=300",
      },
    });
  } catch (err) {
    console.error("[/api/aqi] failed:", err);
    return NextResponse.json(
      { error: "Unable to retrieve live air quality data right now." },
      { status: 502 }
    );
  }
}
