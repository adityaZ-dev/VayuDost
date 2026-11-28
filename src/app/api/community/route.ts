import { NextResponse } from "next/server";
import { z } from "zod";
import {
  EMPTY_COMMUNITY_SUMMARY,
  createCommunityReport,
  listActiveCommunityReports,
  safeDbRead,
} from "@/lib/db";
import { checkRateLimit, getClientIdentifier } from "@/lib/db/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createReportSchema = z.object({
  city: z.string().trim().min(1).max(120),
  locality: z.string().trim().min(2).max(160),
  category: z.enum([
    "waste_burning",
    "construction_dust",
    "road_dust",
    "industrial_smoke",
    "vehicle_exhaust",
    "other",
  ]),
  severity: z.enum(["low", "moderate", "high"]),
  description: z.string().trim().min(3).max(600),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const city = searchParams.get("city")?.trim() || undefined;
    const sortParam = searchParams.get("sort");
    const sort = sortParam === "top" ? "top" : "recent";

    const { data, dbUnavailable } = await safeDbRead(
      "/api/community GET",
      () => listActiveCommunityReports({ city, sort }),
      { reports: [], summary: EMPTY_COMMUNITY_SUMMARY }
    );
    return NextResponse.json(
      { ...data, dbUnavailable },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, max-age=15, stale-while-revalidate=60",
        },
      }
    );
  } catch (err) {
    console.error("[/api/community GET] failed:", err);
    return NextResponse.json(
      { error: "Unable to load community pollution reports right now." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const actor = getClientIdentifier(request);
    const rl = checkRateLimit({
      key: `community:post:${actor}`,
      limit: 10,
      windowMs: 5 * 60 * 1000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error:
            "Too many reports submitted in a short period. Please wait a moment.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSec) },
        }
      );
    }

    const body = await request.json();
    const parsed = createReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            "Please complete category, locality, severity, and a short note.",
        },
        { status: 400 }
      );
    }

    const report = await createCommunityReport(parsed.data);
    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    console.error("[/api/community POST] failed:", err);
    return NextResponse.json(
      { error: "Failed to submit pollution report." },
      { status: 500 }
    );
  }
}
