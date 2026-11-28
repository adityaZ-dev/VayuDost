import { describe, expect, it, vi } from "vitest";

interface MemProfile {
  id: string;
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
}

interface MemReport {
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
}

interface MemVote {
  id: string;
  reportId: string;
  voterId: string;
  createdAt: Date;
}

interface MemCompletion {
  id: string;
  userId: string;
  dateKey: string;
  actionId: string;
  completed: boolean;
  completedAt: Date;
}

const { mockPrisma } = vi.hoisted(() => {
  const memProfiles = new Map<string, MemProfile>();
  const memCompletions = new Map<string, MemCompletion>();
  const memReports = new Map<string, MemReport>();
  const memVotes = new Map<string, MemVote>();
  let idCounter = 1;

  const core = {
    householdProfile: {
      findUnique: async ({ where }: { where: { userId: string } }) =>
        memProfiles.get(where.userId) ?? null,
      create: async ({ data }: { data: Omit<MemProfile, "id" | "updatedAt"> }) => {
        const row: MemProfile = {
          ...data,
          id: `prof-${idCounter++}`,
          updatedAt: new Date(),
        };
        memProfiles.set(data.userId, row);
        return row;
      },
      update: async ({
        where,
        data,
      }: {
        where: { userId: string };
        data: Partial<MemProfile>;
      }) => {
        const existing = memProfiles.get(where.userId)!;
        const updated = { ...existing, ...data, updatedAt: new Date() };
        memProfiles.set(where.userId, updated);
        return updated;
      },
    },
    savedLocation: {
      findMany: async () => [],
      findFirst: async () => null,
      create: async ({ data }: { data: Record<string, unknown> }) => ({
        id: `loc-${idCounter++}`,
        createdAt: new Date(),
        ...data,
      }),
      updateMany: async () => ({ count: 0 }),
      update: async ({ data }: { data: Record<string, unknown> }) => data,
      delete: async () => ({}),
    },
    dailyPlanCompletion: {
      findMany: async ({
        where,
      }: {
        where: { userId: string; dateKey: string; completed: boolean };
      }) =>
        Array.from(memCompletions.values()).filter(
          (c) =>
            c.userId === where.userId &&
            c.dateKey === where.dateKey &&
            c.completed === where.completed
        ),
      upsert: async ({
        where,
        update,
        create,
      }: {
        where: {
          userId_dateKey_actionId: { userId: string; dateKey: string; actionId: string };
        };
        update: Partial<MemCompletion>;
        create: Omit<MemCompletion, "id" | "completedAt">;
      }) => {
        const k = `${where.userId_dateKey_actionId.userId}|${where.userId_dateKey_actionId.dateKey}|${where.userId_dateKey_actionId.actionId}`;
        const existing = memCompletions.get(k);
        if (existing) {
          const next = { ...existing, ...update };
          memCompletions.set(k, next);
          return next;
        }
        const row: MemCompletion = {
          ...create,
          id: `comp-${idCounter++}`,
          completedAt: new Date(),
        };
        memCompletions.set(k, row);
        return row;
      },
    },
    pollutionReport: {
      findMany: async ({ where }: { where: { expiresAt: { gt: Date } } }) =>
        Array.from(memReports.values())
          .filter((r) => r.expiresAt > where.expiresAt.gt)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
      findUnique: async ({ where }: { where: { id: string } }) =>
        memReports.get(where.id) ?? null,
      create: async ({ data }: { data: Omit<MemReport, "id" | "createdAt"> }) => {
        const row: MemReport = {
          ...data,
          id: `rep-${idCounter++}`,
          createdAt: new Date(),
        };
        memReports.set(row.id, row);
        return row;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<MemReport>;
      }) => {
        const existing = memReports.get(where.id)!;
        const next = { ...existing, ...data };
        memReports.set(where.id, next);
        return next;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        memReports.delete(where.id);
      },
    },
    pollutionVote: {
      findUnique: async ({
        where,
      }: {
        where: { reportId_voterId: { reportId: string; voterId: string } };
      }) => {
        const k = `${where.reportId_voterId.reportId}|${where.reportId_voterId.voterId}`;
        return memVotes.get(k) ?? null;
      },
      create: async ({ data }: { data: { reportId: string; voterId: string } }) => {
        const row: MemVote = {
          id: `vote-${idCounter++}`,
          reportId: data.reportId,
          voterId: data.voterId,
          createdAt: new Date(),
        };
        memVotes.set(`${data.reportId}|${data.voterId}`, row);
        return row;
      },
    },
  };

  return {
    mockPrisma: {
      ...core,
      $transaction: async <T>(fn: (tx: typeof core) => Promise<T>) => fn(core),
    },
  };
});

vi.mock("@/lib/db/prisma", () => ({
  prisma: mockPrisma,
}));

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
  it("reads and persists household profile updates via /api/profile", async () => {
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
