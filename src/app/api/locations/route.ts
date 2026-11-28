import { NextResponse } from "next/server";
import { z } from "zod";
import { searchLocations } from "@/lib/aqi";
import {
  DEFAULT_SAVED_LOCATIONS,
  listSavedLocations,
  removeSavedLocation,
  safeDbRead,
  saveLocation,
} from "@/lib/db";
import { getRequestUserId } from "@/lib/db/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const saveLocationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  country: z.string().trim().max(80).optional(),
  admin1: z.string().trim().max(80).optional(),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  isDefault: z.boolean().optional(),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim();

    if (query) {
      const results = await searchLocations(query);
      return NextResponse.json(
        { results },
        {
          headers: {
            "Cache-Control": "private, max-age=120, stale-while-revalidate=600",
          },
        }
      );
    }

    const userId = getRequestUserId(request);
    const { data: locations, dbUnavailable } = await safeDbRead(
      "/api/locations GET",
      () => listSavedLocations(userId),
      DEFAULT_SAVED_LOCATIONS
    );
    return NextResponse.json({ locations, dbUnavailable });
  } catch (err) {
    console.error("[/api/locations GET] failed:", err);
    return NextResponse.json(
      { error: "Failed to load locations." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = saveLocationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid location payload." },
        { status: 400 }
      );
    }

    const userId = getRequestUserId(request);
    const location = await saveLocation(userId, parsed.data);
    const locations = await listSavedLocations(userId);
    return NextResponse.json({ location, locations }, { status: 201 });
  } catch (err) {
    console.error("[/api/locations POST] failed:", err);
    return NextResponse.json(
      { error: "Failed to save location." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json(
        { error: "Missing location id." },
        { status: 400 }
      );
    }

    const userId = getRequestUserId(request);
    const removed = await removeSavedLocation(userId, id);
    if (!removed) {
      return NextResponse.json(
        { error: "Location not found." },
        { status: 404 }
      );
    }

    const locations = await listSavedLocations(userId);
    return NextResponse.json({ removed: true, locations });
  } catch (err) {
    console.error("[/api/locations DELETE] failed:", err);
    return NextResponse.json(
      { error: "Failed to remove location." },
      { status: 500 }
    );
  }
}
