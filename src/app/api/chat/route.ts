import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  normalizeGeminiContents,
  resolveGeminiApiKey,
} from "@/lib/ai/chat-helpers";
import {
  buildTodaysPlan,
  buildVayuSystemPrompt,
  getLiveAqiPayload,
} from "@/lib/aqi";
import {
  DEFAULT_HOUSEHOLD_PROFILE,
  DEFAULT_SAVED_LOCATIONS,
  getCompletedPlanIdsForDate,
  getHouseholdProfile,
  getTodayDateKey,
  listSavedLocations,
  safeDbRead,
} from "@/lib/db";
import {
  checkRateLimit,
  getClientIdentifier,
  getRequestUserId,
} from "@/lib/db/session";
import type { CityComparisonItem, LiveAqiPayload } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const GEMINI_MODEL = "gemini-3.8-flash";
const GEMINI_MODEL_FALLBACKS = [
  GEMINI_MODEL,
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-flash-lite-latest",
] as const;

const messageSchema = z.object({
  role: z.enum(["user", "assistant", "model"]),
  content: z.string().trim().min(1).max(3000),
});

const locationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  admin1: z.string().optional(),
  country: z.string().optional(),
});

const chatRequestSchema = z.union([
  z.object({
    messages: z.array(messageSchema).min(1).max(24),
    location: locationSchema.optional(),
  }),
  z.object({
    message: z.string().trim().min(1).max(3000),
    history: z.array(messageSchema).max(24).optional(),
    location: locationSchema.optional(),
  }),
]);

function logChatServerError(context: string, err: unknown) {
  if (err instanceof Error) {
    const status =
      "status" in err ? (err as { status?: unknown }).status : undefined;
    console.error(`[${context}]`, {
      name: err.name,
      status,
      message: err.message,
      stack: err.stack,
    });
  } else {
    console.error(`[${context}]`, err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = getClientIdentifier(request);
    const rl = checkRateLimit({
      key: `chat:post:${actor}`,
      limit: 20,
      windowMs: 60 * 1000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        {
          unavailable: true,
          error:
            "You're asking Vayu fast! Please wait a few seconds before sending another message.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSec) },
        }
      );
    }

    const body = await request.json();
    const parsed = chatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid question for Vayu." },
        { status: 400 }
      );
    }

    const rawMessages =
      "messages" in parsed.data
        ? parsed.data.messages
        : [
            ...(parsed.data.history ?? []),
            { role: "user" as const, content: parsed.data.message },
          ];

    const contents = normalizeGeminiContents(rawMessages);
    if (contents.length === 0) {
      return NextResponse.json(
        { error: "Please send a user question to start the chat." },
        { status: 400 }
      );
    }

    const apiKey = resolveGeminiApiKey();
    if (!apiKey) {
      console.warn(
        "[/api/chat] AI key missing in server environment (.env / .env.local); returning 503."
      );
      return NextResponse.json(
        {
          unavailable: true,
          error:
            "Vayu's live AI assistant is taking a breather right now because no AI API key is configured on the server. Add your key in .env.local and restart.",
        },
        { status: 503 }
      );
    }

    const userId = getRequestUserId(request);
    const { data: profile } = await safeDbRead(
      "/api/chat profile",
      () => getHouseholdProfile(userId),
      DEFAULT_HOUSEHOLD_PROFILE
    );
    const loc = parsed.data.location ?? {
      name: profile.homeCity,
      lat: profile.homeLat,
      lon: profile.homeLon,
    };

    let liveAqi: LiveAqiPayload | null = null;
    try {
      liveAqi = await getLiveAqiPayload(loc);
    } catch (aqiErr) {
      console.warn("[/api/chat] Live AQI fetch failed:", aqiErr);
    }

    const [{ data: completedIds }, { data: saved }] = await Promise.all([
      safeDbRead(
        "/api/chat completions",
        () => getCompletedPlanIdsForDate(userId, getTodayDateKey()),
        [] as string[]
      ),
      safeDbRead(
        "/api/chat savedLocations",
        () => listSavedLocations(userId),
        DEFAULT_SAVED_LOCATIONS
      ),
    ]);
    const planItems = buildTodaysPlan(liveAqi, profile, new Set(completedIds));
    const comparisons: CityComparisonItem[] = [];
    await Promise.all(
      saved.slice(0, 4).map(async (sLoc) => {
        try {
          const payload = await getLiveAqiPayload(sLoc);
          comparisons.push({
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
          });
        } catch {
          // ignore individual saved city error
        }
      })
    );

    const systemInstruction = buildVayuSystemPrompt({
      aqi: liveAqi,
      profile,
      planItems,
      comparisons,
    });

    const ai = new GoogleGenAI({ apiKey });

    let stream: Awaited<ReturnType<typeof ai.models.generateContentStream>> | null = null;
    let lastModelErr: unknown = null;

    for (const modelId of GEMINI_MODEL_FALLBACKS) {
      try {
        stream = await ai.models.generateContentStream({
          model: modelId,
          contents,
          config: {
            systemInstruction,
            temperature: 0.4,
            maxOutputTokens: 1024,
            abortSignal: AbortSignal.timeout(
              modelId === GEMINI_MODEL ? 3500 : 5000
            ),
          },
        });
        break;
      } catch (err) {
        lastModelErr = err;
        const status =
          err && typeof err === "object" && "status" in err
            ? Number((err as { status?: unknown }).status)
            : 0;
        const isAbort = err instanceof Error && err.name === "AbortError";
        console.warn(
          `[/api/chat] Model ${modelId} failed (status=${status || (isAbort ? "timeout" : "unknown")}), checking next fallback if transient.`
        );
        if (status === 503 || status === 429 || status === 404 || isAbort) {
          continue;
        }
        throw err;
      }
    }

    if (!stream) {
      throw lastModelErr ?? new Error("Gemini stream did not initialize.");
    }

    const encoder = new TextEncoder();
    const readable = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            const text = chunk.text;
            if (text) {
              controller.enqueue(encoder.encode(text));
            }
          }
          controller.close();
        } catch (streamErr) {
          logChatServerError("/api/chat stream", streamErr);
          controller.enqueue(
            encoder.encode(
              "\n\n(Connection interrupted — please tap Retry to ask again.)"
            )
          );
          controller.close();
        }
      },
    });

    return new Response(readable, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    logChatServerError("/api/chat POST", err);
    const status =
      err && typeof err === "object" && "status" in err
        ? Number((err as { status?: unknown }).status)
        : 0;
    const message =
      status === 400 || status === 401 || status === 403
        ? "AI key rejected or unauthorized — verify GEMINI_API_KEY in your deployment environment."
        : status === 429
          ? "Gemini API quota is temporarily busy — please tap Retry in a few seconds."
          : "Vayu couldn't connect right now. Check server logs or try again in a moment.";
    return NextResponse.json(
      {
        unavailable: true,
        error: message,
      },
      { status: 503 }
    );
  }
}
