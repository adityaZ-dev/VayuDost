import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { checkRateLimit } from "@/lib/db/session";
import { GET as getAqi } from "@/app/api/aqi/route";
import { GET as getProfile, PUT as putProfile } from "@/app/api/profile/route";
import { POST as postPlan } from "@/app/api/plan/route";
import { normalizeGeminiContents } from "@/lib/ai/chat-helpers";
import { POST as postChat } from "@/app/api/chat/route";
import {
  GET as getCommunity,
  POST as postCommunity,
} from "@/app/api/community/route";
import { PATCH as patchCommunity } from "@/app/api/community/[id]/route";

describe("API routes integration & server safety", () => {
  it("reads and persists household profile updates in SQLite via /api/profile", async () => {
    const uid = `vitest-user-${Date.now()}`;
    const putReq = new Request("http://localhost/api/profile", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "x-vayudost-user": uid,
      },
      body: JSON.stringify({
        hasChildren: true,
        hasRespiratorySensitivity: true,
        onboardingComplete: true,
        hasAirPurifier: true,
        commuteMode: "cycling",
      }),
    });

    const putRes = await putProfile(putReq);
    expect(putRes.status).toBe(200);
    const putJson = (await putRes.json()) as {
      profile: {
        hasChildren: boolean;
        hasRespiratorySensitivity: boolean;
        onboardingComplete: boolean;
        hasAirPurifier: boolean;
        commuteMode: string;
      };
    };
    expect(putJson.profile.hasChildren).toBe(true);
    expect(putJson.profile.hasRespiratorySensitivity).toBe(true);
    expect(putJson.profile.onboardingComplete).toBe(true);
    expect(putJson.profile.hasAirPurifier).toBe(true);
    expect(putJson.profile.commuteMode).toBe("cycling");

    const getReq = new Request("http://localhost/api/profile", {
      headers: { "x-vayudost-user": uid },
    });
    const getRes = await getProfile(getReq);
    expect(getRes.status).toBe(200);
    const getJson = (await getRes.json()) as {
      profile: { commuteMode: string };
    };
    expect(getJson.profile.commuteMode).toBe("cycling");
  });

  it("persists Today's Plan checkbox completion via /api/plan", async () => {
    const uid = `vitest-plan-${Date.now()}`;
    const req = new Request("http://localhost/api/plan", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-vayudost-user": uid,
      },
      body: JSON.stringify({
        actionId: "check-aqi-morning",
        completed: true,
      }),
    });
    const res = await postPlan(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { actionId: string; completed: boolean };
    expect(json.actionId).toBe("check-aqi-morning");
    expect(json.completed).toBe(true);
  });

  it("keeps GEMINI_API_KEY private and returns honest 503 fallback when unconfigured", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    try {
      const req = new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: "Is it safe to walk outside?" }],
        }),
      });
      const res = await postChat(req);
      expect(res.status).toBe(503);
      const json = (await res.json()) as { unavailable?: boolean; error?: string };
      expect(json.unavailable).toBe(true);
      expect(json.error).toBeTruthy();
      expect(json.error).not.toContain("GEMINI_API_KEY");
    } finally {
      if (prevKey !== undefined) {
        process.env.GEMINI_API_KEY = prevKey;
      }
    }
  });

  it("normalizes Gemini chat history by stripping leading assistant messages and merging consecutive roles", () => {
    const normalized = normalizeGeminiContents([
      { role: "assistant", content: "Welcome to Vayu!" },
      { role: "user", content: "Hello" },
      { role: "user", content: "How is air today?" },
      { role: "assistant", content: "Moderate today." },
    ]);
    expect(normalized[0]?.role).toBe("user");
    expect(normalized[0]?.parts).toHaveLength(2);
    expect(normalized[1]?.role).toBe("model");
  });

  it("accepts singular { message } payload shape cleanly when validated", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const req = new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "hello" }),
      });
      const res = await postChat(req);
      // Fails cleanly at API-key check (503) rather than schema 400
      expect(res.status).toBe(503);
    } finally {
      if (prevKey !== undefined) {
        process.env.GEMINI_API_KEY = prevKey;
      }
    }
  });

  it("creates, queries, deduplicates votes, corroborates (>=3 upvotes), and resolves a community pollution report", async () => {
    const city = `TestCity-${Date.now()}`;
    const createReq = new Request("http://localhost/api/community", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        city,
        locality: "Block B Park",
        category: "waste_burning",
        severity: "high",
        description: "Dry leaves burning near corner plot",
      }),
    });
    const createRes = await postCommunity(createReq);
    expect(createRes.status).toBe(201);
    const createdJson = (await createRes.json()) as {
      report: { id: string; upvotes: number; status: string; expiresAt: string };
    };
    const reportId = createdJson.report.id;
    expect(createdJson.report.upvotes).toBe(1);
    expect(createdJson.report.status).toBe("reported");

    // 2nd upvote by neighbor A -> still reported (2 < 3)
    const up1 = await patchCommunity(
      new Request(`http://localhost/api/community/${reportId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-vayudost-user": "neighbor-a-test",
        },
        body: JSON.stringify({ action: "confirm" }),
      }),
      { params: Promise.resolve({ id: reportId }) }
    );
    expect(up1.status).toBe(200);
    const up1Json = (await up1.json()) as {
      report: { upvotes: number; status: string };
    };
    expect(up1Json.report.upvotes).toBe(2);
    expect(up1Json.report.status).toBe("reported");

    // Duplicate upvote attempt by same neighbor A -> 409 Conflict
    const dupUp1 = await patchCommunity(
      new Request(`http://localhost/api/community/${reportId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-vayudost-user": "neighbor-a-test",
        },
        body: JSON.stringify({ action: "confirm" }),
      }),
      { params: Promise.resolve({ id: reportId }) }
    );
    expect(dupUp1.status).toBe(409);

    // 3rd upvote by neighbor B -> upgrades status to corroborated
    const up2 = await patchCommunity(
      new Request(`http://localhost/api/community/${reportId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-vayudost-user": "neighbor-b-test",
        },
        body: JSON.stringify({ action: "confirm" }),
      }),
      { params: Promise.resolve({ id: reportId }) }
    );
    expect(up2.status).toBe(200);
    const up2Json = (await up2.json()) as {
      report: { upvotes: number; status: string };
    };
    expect(up2Json.report.upvotes).toBe(3);
    expect(up2Json.report.status).toBe("corroborated");

    // Verify GET summary + list
    const listRes = await getCommunity(
      new Request(`http://localhost/api/community?city=${encodeURIComponent(city)}`)
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      reports: Array<{ id: string }>;
      summary: { totalActive: number; topCategory: string; corroboratedCount: number };
    };
    expect(listJson.summary.totalActive).toBe(1);
    expect(listJson.summary.topCategory).toBe("waste_burning");
    expect(listJson.summary.corroboratedCount).toBe(1);

    // Resolve cleanly
    const resDone = await patchCommunity(
      new Request(`http://localhost/api/community/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resolve" }),
      }),
      { params: Promise.resolve({ id: reportId }) }
    );
    expect(resDone.status).toBe(200);
    const doneJson = (await resDone.json()) as {
      report: { status: string };
    };
    expect(doneJson.report.status).toBe("resolved");

    await prisma.pollutionReport.delete({ where: { id: reportId } });
  });

  it("enforces sliding-window rate limits and rejects invalid AQI coordinates", async () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit({ key, limit: 2, windowMs: 60_000 }).allowed).toBe(true);
    expect(checkRateLimit({ key, limit: 2, windowMs: 60_000 }).allowed).toBe(true);
    const blocked = checkRateLimit({ key, limit: 2, windowMs: 60_000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);

    const badAqiRes = await getAqi(
      new Request("http://localhost/api/aqi?lat=999&lon=77.2")
    );
    expect(badAqiRes.status).toBe(400);
  });
});
