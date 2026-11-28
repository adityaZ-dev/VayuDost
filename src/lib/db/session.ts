import crypto from "node:crypto";
import { DEFAULT_USER_ID } from "./repository";

const SAFE_UID_RE = /^[a-zA-Z0-9_-]{3,64}$/;

interface RateBucket {
  timestamps: number[];
}

const globalRate = globalThis as typeof globalThis & {
  __vayuRateBuckets?: Map<string, RateBucket>;
};

function getRateMap(): Map<string, RateBucket> {
  if (!globalRate.__vayuRateBuckets) {
    globalRate.__vayuRateBuckets = new Map();
  }
  return globalRate.__vayuRateBuckets;
}

export function getRequestUserId(request?: Request): string {
  if (!request) return DEFAULT_USER_ID;

  const headerUid = request.headers.get("x-vayudost-user")?.trim();
  if (headerUid && SAFE_UID_RE.test(headerUid)) {
    return headerUid;
  }

  const cookieHeader = request.headers.get("cookie") ?? "";
  for (const part of cookieHeader.split(";")) {
    const [k, v] = part.trim().split("=");
    if (k === "vayudost_uid" && v && SAFE_UID_RE.test(decodeURIComponent(v))) {
      return decodeURIComponent(v);
    }
  }

  return DEFAULT_USER_ID;
}

export function getClientIdentifier(request: Request): string {
  const uid = getRequestUserId(request);
  if (uid !== DEFAULT_USER_ID) {
    return `uid:${uid}`;
  }

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const ua = request.headers.get("user-agent") ?? "";
  const raw = `${forwarded || realIp || "local"}|${ua.slice(0, 64)}`;
  const hash = crypto.createHash("sha256").update(raw).digest("hex").slice(0, 16);
  return `anon:${hash}`;
}

export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - params.windowMs;
  const map = getRateMap();

  // Opportunistic sweep to keep memory bounded
  if (map.size > 2000) {
    for (const [k, bucket] of map.entries()) {
      const active = bucket.timestamps.filter((t) => t > cutoff);
      if (active.length === 0) {
        map.delete(k);
      } else {
        bucket.timestamps = active;
      }
    }
  }

  const bucket = map.get(params.key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= params.limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + params.windowMs - now) / 1000));
    map.set(params.key, bucket);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec,
    };
  }

  bucket.timestamps.push(now);
  map.set(params.key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, params.limit - bucket.timestamps.length),
    retryAfterSec: 0,
  };
}
