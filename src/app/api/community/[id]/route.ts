import { NextResponse } from "next/server";
import { z } from "zod";
import { patchCommunityReport } from "@/lib/db";
import { checkRateLimit, getClientIdentifier } from "@/lib/db/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const patchSchema = z.object({
  action: z.enum(["confirm", "resolve"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id?.trim()) {
      return NextResponse.json(
        { error: "Missing report id." },
        { status: 400 }
      );
    }

    const actor = getClientIdentifier(request);
    const rl = checkRateLimit({
      key: `community:patch:${actor}`,
      limit: 30,
      windowMs: 5 * 60 * 1000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many updates right now. Please slow down." },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSec) },
        }
      );
    }

    const body = await request.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update action. Expected confirm or resolve." },
        { status: 400 }
      );
    }

    const result = await patchCommunityReport(
      id.trim(),
      parsed.data.action,
      actor
    );
    if (!result) {
      return NextResponse.json(
        { error: "Pollution report not found." },
        { status: 404 }
      );
    }

    if (result.alreadyVoted) {
      return NextResponse.json(
        {
          report: result.report,
          alreadyConfirmed: true,
          error: "You already confirmed this report.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({ report: result.report }, { status: 200 });
  } catch (err) {
    console.error("[/api/community/[id] PATCH] failed:", err);
    return NextResponse.json(
      { error: "Failed to update pollution report." },
      { status: 500 }
    );
  }
}
