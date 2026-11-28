import type {
  AqiTrend,
  GeoLocation,
  HourlyPoint,
  LiveAqiPayload,
  PollutantConcentrations,
  WeatherConditions,
} from "@/types";
import { calculateCpcbNaqi, usAqiToPm10UgM3, usAqiToPm25UgM3 } from "./cpcb";

interface CacheEntry {
  payload: Omit<LiveAqiPayload, "cached" | "isStaleFallback">;
  expiresAtMs: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000;

const globalAqi = globalThis as typeof globalThis & {
  __vayuDostCache?: Map<string, CacheEntry>;
  __vayuDostInflight?: Map<
    string,
    Promise<Omit<LiveAqiPayload, "cached" | "isStaleFallback">>
  >;
};

function getCache(): Map<string, CacheEntry> {
  if (!globalAqi.__vayuDostCache) globalAqi.__vayuDostCache = new Map();
  return globalAqi.__vayuDostCache;
}

function getInflight() {
  if (!globalAqi.__vayuDostInflight) globalAqi.__vayuDostInflight = new Map();
  return globalAqi.__vayuDostInflight;
}

export function roundCoord(val: number): number {
  return Math.round(val * 100) / 100;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function describeWeather(code: number | null): string {
  if (code === null) return "Unavailable";
  if (code === 0) return "Clear sky";
  if (code <= 3) return "Partly cloudy";
  if (code === 45 || code === 48) return "Foggy / Misty";
  if (code >= 51 && code <= 67) return "Light rain";
  if (code >= 80 && code <= 82) return "Showers";
  if (code >= 95) return "Thunderstorm";
  return "Cloudy";
}

async function fetchJson<T>(url: string, timeoutMs = 5500): Promise<T> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

export async function searchLocations(query: string): Promise<GeoLocation[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const data = await fetchJson<{
    results?: Array<{
      id?: number;
      name: string;
      country?: string;
      admin1?: string;
      latitude: number;
      longitude: number;
    }>;
  }>(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      trimmed
    )}&count=8&language=en&format=json`
  );

  return (data.results ?? []).map((item) => ({
    id: item.id ? String(item.id) : `${item.latitude},${item.longitude}`,
    name: item.name,
    country: item.country,
    admin1: item.admin1,
    lat: roundCoord(item.latitude),
    lon: roundCoord(item.longitude),
  }));
}

interface OpenMeteoAq {
  current?: {
    time?: string;
    pm2_5?: number | null;
    pm10?: number | null;
    nitrogen_dioxide?: number | null;
    sulphur_dioxide?: number | null;
    ozone?: number | null;
    carbon_monoxide?: number | null;
    us_aqi?: number | null;
  };
  hourly?: {
    time?: string[];
    pm2_5?: Array<number | null>;
    pm10?: Array<number | null>;
    nitrogen_dioxide?: Array<number | null>;
    sulphur_dioxide?: Array<number | null>;
    ozone?: Array<number | null>;
    carbon_monoxide?: Array<number | null>;
  };
}

interface OpenMeteoWeather {
  current?: {
    time?: string;
    temperature_2m?: number | null;
    relative_humidity_2m?: number | null;
    wind_speed_10m?: number | null;
    weather_code?: number | null;
  };
}

interface WaqiFeed {
  status?: string;
  data?: {
    city?: { name?: string; geo?: [number, number] };
    time?: { iso?: string };
    iaqi?: {
      pm25?: { v?: number };
      pm10?: { v?: number };
      no2?: { v?: number };
      so2?: { v?: number };
      o3?: { v?: number };
      co?: { v?: number };
    };
  };
}

function ugToMg(v: number | null | undefined): number | null {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  return Math.round((v / 1000) * 100) / 100;
}

async function fetchUpstream(
  loc: GeoLocation,
  cacheKey: string
): Promise<Omit<LiveAqiPayload, "cached" | "isStaleFallback">> {
  const { lat, lon } = loc;
  const aqUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality` +
    `?latitude=${lat}&longitude=${lon}` +
    `&current=pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide,us_aqi` +
    `&hourly=pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide` +
    `&forecast_days=2&past_days=1&timezone=auto`;

  const wxUrl =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code` +
    `&timezone=auto`;

  const waqiToken = process.env.WAQI_API_TOKEN?.trim();
  const waqiUrl = waqiToken
    ? `https://api.waqi.info/feed/geo:${lat};${lon}/?token=${encodeURIComponent(waqiToken)}`
    : null;

  const [aqSettled, wxSettled, waqiSettled] = await Promise.allSettled([
    fetchJson<OpenMeteoAq>(aqUrl, 6000),
    fetchJson<OpenMeteoWeather>(wxUrl, 5000),
    waqiUrl ? fetchJson<WaqiFeed>(waqiUrl, 4500) : Promise.resolve(null),
  ]);

  const aqData = aqSettled.status === "fulfilled" ? aqSettled.value : null;
  const wxData = wxSettled.status === "fulfilled" ? wxSettled.value : null;
  const waqiData =
    waqiSettled.status === "fulfilled" &&
    waqiSettled.value?.status === "ok" &&
    waqiSettled.value.data?.iaqi
      ? waqiSettled.value.data
      : null;

  const stationConc: Partial<PollutantConcentrations> | null = waqiData?.iaqi
    ? {
        pm25:
          typeof waqiData.iaqi.pm25?.v === "number"
            ? usAqiToPm25UgM3(waqiData.iaqi.pm25.v)
            : null,
        pm10:
          typeof waqiData.iaqi.pm10?.v === "number"
            ? usAqiToPm10UgM3(waqiData.iaqi.pm10.v)
            : null,
        no2: waqiData.iaqi.no2?.v ?? null,
        so2: waqiData.iaqi.so2?.v ?? null,
        o3: waqiData.iaqi.o3?.v ?? null,
        coMgM3: waqiData.iaqi.co?.v ?? null,
      }
    : null;

  const hasStationValues =
    stationConc !== null &&
    Object.values(stationConc).some((v) => typeof v === "number" && Number.isFinite(v));

  const modelConc: PollutantConcentrations = {
    pm25: aqData?.current?.pm2_5 ?? null,
    pm10: aqData?.current?.pm10 ?? null,
    no2: aqData?.current?.nitrogen_dioxide ?? null,
    so2: aqData?.current?.sulphur_dioxide ?? null,
    o3: aqData?.current?.ozone ?? null,
    coMgM3: ugToMg(aqData?.current?.carbon_monoxide),
  };

  const concentrations: PollutantConcentrations = {
    pm25: hasStationValues ? (stationConc.pm25 ?? modelConc.pm25) : modelConc.pm25,
    pm10: hasStationValues ? (stationConc.pm10 ?? modelConc.pm10) : modelConc.pm10,
    no2: hasStationValues ? (stationConc.no2 ?? modelConc.no2) : modelConc.no2,
    so2: hasStationValues ? (stationConc.so2 ?? modelConc.so2) : modelConc.so2,
    o3: hasStationValues ? (stationConc.o3 ?? modelConc.o3) : modelConc.o3,
    coMgM3: hasStationValues ? (stationConc.coMgM3 ?? modelConc.coMgM3) : modelConc.coMgM3,
  };

  const hasAny = Object.values(concentrations).some(
    (v) => typeof v === "number" && Number.isFinite(v)
  );
  if (!hasAny) {
    throw new Error("Live air quality data temporarily unavailable.");
  }

  const cpcb = calculateCpcbNaqi(concentrations);

  const weather: WeatherConditions = {
    temperatureC: wxData?.current?.temperature_2m ?? null,
    humidityPct: wxData?.current?.relative_humidity_2m ?? null,
    windSpeedKmh: wxData?.current?.wind_speed_10m ?? null,
    weatherSummary: describeWeather(wxData?.current?.weather_code ?? null),
    observedAt: wxData?.current?.time ?? null,
  };

  // Build hourly series (past 24h + 48h forecast) and compute real trend vs 3h ago
  const times = aqData?.hourly?.time ?? [];
  const currentHourPrefix = (aqData?.current?.time ?? new Date().toISOString()).slice(0, 13);
  const hourlySeries: HourlyPoint[] = [];

  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    if (!t) continue;
    const hConc: PollutantConcentrations = {
      pm25: aqData?.hourly?.pm2_5?.[i] ?? null,
      pm10: aqData?.hourly?.pm10?.[i] ?? null,
      no2: aqData?.hourly?.nitrogen_dioxide?.[i] ?? null,
      so2: aqData?.hourly?.sulphur_dioxide?.[i] ?? null,
      o3: aqData?.hourly?.ozone?.[i] ?? null,
      coMgM3: ugToMg(aqData?.hourly?.carbon_monoxide?.[i]),
    };
    const hCpcb = calculateCpcbNaqi(hConc);
    hourlySeries.push({
      time: t,
      isForecast: t.slice(0, 13) > currentHourPrefix,
      naqi: hCpcb.naqi,
      pm25: hConc.pm25,
      pm10: hConc.pm10,
    });
  }

  // Trend compared with 3 hours earlier in historical series
  let trend: AqiTrend | null = null;
  const pastHours = hourlySeries.filter((h) => !h.isForecast && h.naqi !== null);
  if (cpcb.naqi !== null && pastHours.length >= 4) {
    const prev = pastHours[pastHours.length - 4]!;
    const delta = cpcb.naqi - prev.naqi!;
    trend = {
      direction: delta <= -10 ? "improving" : delta >= 10 ? "worsening" : "steady",
      delta,
      comparedToLabel: "vs 3h ago",
    };
  }

  // Cleanest 2h forecast window in the next 24h
  let cleanestWindow: LiveAqiPayload["cleanestWindow"] = null;
  const next24 = hourlySeries.filter((h) => h.isForecast && h.naqi !== null).slice(0, 24);
  for (let i = 0; i < next24.length - 1; i++) {
    const a = next24[i]!;
    const b = next24[i + 1]!;
    const avgNaqi = Math.round(((a.naqi ?? 0) + (b.naqi ?? 0)) / 2);
    if (!cleanestWindow || avgNaqi < cleanestWindow.avgNaqi) {
      cleanestWindow = {
        startTime: a.time,
        endTime: b.time,
        avgNaqi,
      };
    }
  }

  const geo = waqiData?.city?.geo;
  const dist =
    hasStationValues &&
    Array.isArray(geo) &&
    typeof geo[0] === "number" &&
    typeof geo[1] === "number"
      ? haversineKm(lat, lon, geo[0], geo[1])
      : null;

  return {
    location: { ...loc, cacheKey },
    measurementStandard: "Indian CPCB NAQI",
    sourceKind: hasStationValues ? "official_station" : "atmospheric_model",
    sourceLabel: hasStationValues
      ? `Monitoring Station · ${waqiData?.city?.name ?? "CPCB/WAQI"}`
      : "Open-Meteo Atmospheric Model",
    sourceDetail: hasStationValues
      ? `Observed at ${waqiData?.city?.name ?? "station"}${dist !== null ? ` (${dist} km away)` : ""}. Hourly trends & forecast via Open-Meteo.`
      : "Regional atmospheric model grid (~11–40 km resolution) via Open-Meteo — not a direct ground-station reading.",
    station: hasStationValues
      ? {
          name: waqiData?.city?.name ?? "Ground Station",
          distanceKm: dist,
          observedAt: waqiData?.time?.iso ?? null,
        }
      : null,
    fetchedAt: new Date().toISOString(),
    current: {
      cpcb,
      usAqi: aqData?.current?.us_aqi ?? null,
      concentrations,
      weather,
      trend,
    },
    cleanestWindow,
    hourlySeries,
  };
}

export async function getLiveAqiPayload(locInput: GeoLocation): Promise<LiveAqiPayload> {
  const lat = roundCoord(locInput.lat);
  const lon = roundCoord(locInput.lon);
  const loc = { ...locInput, lat, lon };
  const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;

  const cache = getCache();
  const existing = cache.get(cacheKey);
  if (existing && existing.expiresAtMs > Date.now()) {
    return { ...existing.payload, cached: true, isStaleFallback: false };
  }

  const inflight = getInflight();
  let pending = inflight.get(cacheKey);
  if (!pending) {
    pending = fetchUpstream(loc, cacheKey).finally(() => inflight.delete(cacheKey));
    inflight.set(cacheKey, pending);
  }

  try {
    const fresh = await pending;
    cache.set(cacheKey, {
      payload: fresh,
      expiresAtMs: Date.now() + CACHE_TTL_MS,
    });
    return { ...fresh, cached: false, isStaleFallback: false };
  } catch (err) {
    if (existing) {
      return {
        ...existing.payload,
        cached: true,
        isStaleFallback: true,
        sourceDetail: `${existing.payload.sourceDetail} (Showing last valid observation due to temporary outage.)`,
      };
    }
    throw err;
  }
}
