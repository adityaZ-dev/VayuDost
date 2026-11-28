import { NextResponse } from "next/server";
import { getLiveAqiPayload } from "@/lib/aqi";
import {
  DEFAULT_SAVED_LOCATIONS,
  listSavedLocations,
  safeDbRead,
} from "@/lib/db";
import { getRequestUserId } from "@/lib/db/session";
import type { CityComparisonItem } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const userId = getRequestUserId(request);
    const { data: locations } = await safeDbRead(
      "/api/compare locations",
      () => listSavedLocations(userId),
      DEFAULT_SAVED_LOCATIONS
    );

    const results = await Promise.all(
      locations.slice(0, 6).map(async (loc): Promise<CityComparisonItem> => {
        try {
          const payload = await getLiveAqiPayload(loc);
          return {
            location: payload.location,
            naqi: payload.current.cpcb.naqi,
            band: payload.current.cpcb.band,
            prominentPollutant: payload.current.cpcb.prominentPollutant,
            pm25: payload.current.concentrations.pm25,
            pm10: payload.current.concentrations.pm10,
            temperatureC: payload.current.weather.temperatureC,
            windSpeedKmh: payload.current.weather.windSpeedKmh,
            sourceLabel: payload.sourceLabel,
            fetchedAt: payload.fetchedAt,
          };
        } catch {
          return {
            location: loc,
            naqi: null,
            band: "Insufficient Data",
            prominentPollutant: null,
            pm25: null,
            pm10: null,
            temperatureC: null,
            windSpeedKmh: null,
            sourceLabel: "Unavailable",
            fetchedAt: new Date().toISOString(),
          };
        }
      })
    );

    return NextResponse.json(
      { comparisons: results },
      {
        headers: {
          "Cache-Control": "private, max-age=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (err) {
    console.error("[/api/compare GET] failed:", err);
    return NextResponse.json(
      { error: "Unable to compare saved locations right now." },
      { status: 500 }
    );
  }
}
