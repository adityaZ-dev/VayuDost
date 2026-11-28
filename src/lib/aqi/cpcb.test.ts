import { describe, expect, it } from "vitest";
import {
  buildTodaysPlan,
  buildVayuSystemPrompt,
  calculateCpcbNaqi,
  computeChoiceImpacts,
  computePollutantSubIndex,
  getCpcbBand,
  getDefaultSelectedSwaps,
  usAqiToPm25UgM3,
} from "@/lib/aqi/index";
import type { HouseholdProfile, LiveAqiPayload } from "@/types";

const BASE_PROFILE: HouseholdProfile = {
  userId: "test-household",
  homeCity: "New Delhi",
  homeLat: 28.6139,
  homeLon: 77.209,
  hasAdults: true,
  hasChildren: true,
  hasElderly: false,
  hasRespiratorySensitivity: true,
  onboardingComplete: true,
  commuteMode: "cycling",
  exerciseHabit: "intense_outdoor",
  cookingFuel: "lpg_electric",
  hasAirPurifier: true,
};

describe("CPCB NAQI calculator & helpers", () => {
  it("computes exact CPCB sub-index at boundary concentrations", () => {
    expect(computePollutantSubIndex("PM2.5", 30).subIndex).toBe(50);
    expect(computePollutantSubIndex("PM2.5", 60).subIndex).toBe(100);
    expect(computePollutantSubIndex("PM2.5", 90).subIndex).toBe(200);
    expect(computePollutantSubIndex("PM10", 100).subIndex).toBe(100);
  });

  it("maps NAQI bands properly across all CPCB ranges", () => {
    expect(getCpcbBand(42)).toBe("Good");
    expect(getCpcbBand(88)).toBe("Satisfactory");
    expect(getCpcbBand(155)).toBe("Moderate");
    expect(getCpcbBand(240)).toBe("Poor");
    expect(getCpcbBand(355)).toBe("Very Poor");
    expect(getCpcbBand(450)).toBe("Severe");
  });

  it("returns dominant pollutant and official criteria check for full readings", () => {
    const result = calculateCpcbNaqi({
      pm25: 120,
      pm10: 180,
      no2: 45,
      so2: 12,
      o3: 38,
    });
    expect(result.naqi).toBe(300);
    expect(result.prominentPollutant).toBe("PM2.5");
    expect(result.officialCriteriaMet).toBe(true);
    expect(result.band).toBe("Poor");
  });

  it("handles insufficient data honestly without fabricating a score", () => {
    const empty = calculateCpcbNaqi({ pm25: null, pm10: null });
    expect(empty.naqi).toBeNull();
    expect(empty.band).toBe("Insufficient Data");
  });

  it("inverts US AQI PM2.5 breakpoint cleanly", () => {
    expect(usAqiToPm25UgM3(50)).toBeCloseTo(9.0, 1);
    expect(usAqiToPm25UgM3(150)).toBeCloseTo(55.4, 1);
  });
});

describe("Today's Plan & Vayu prompt rules", () => {
  const highSmogPayload: LiveAqiPayload = {
    location: {
      name: "New Delhi",
      lat: 28.6139,
      lon: 77.209,
      cacheKey: "28.61,77.21",
    },
    measurementStandard: "Indian CPCB NAQI",
    sourceKind: "atmospheric_model",
    sourceLabel: "Open-Meteo Atmospheric Model",
    sourceDetail: "Hourly model",
    station: null,
    fetchedAt: "2026-11-28T09:00:00Z",
    cached: false,
    isStaleFallback: false,
    current: {
      cpcb: calculateCpcbNaqi({ pm25: 140, pm10: 210, no2: 40 }),
      usAqi: 195,
      concentrations: {
        pm25: 140,
        pm10: 210,
        no2: 40,
        so2: null,
        o3: null,
        coMgM3: null,
      },
      weather: {
        temperatureC: 19,
        humidityPct: 68,
        windSpeedKmh: 5.2,
        weatherSummary: "Haze / low wind",
        observedAt: "2026-11-28T09:00",
      },
      trend: null,
    },
    cleanestWindow: {
      startTime: "2026-11-28T14:00",
      endTime: "2026-11-28T16:00",
      avgNaqi: 215,
    },
    hourlySeries: [],
  };

  it("personalizes plan items for cycling + children + purifier on high smog days", () => {
    const plan = buildTodaysPlan(
      highSmogPayload,
      BASE_PROFILE,
      new Set(["check-aqi-morning"])
    );
    expect(plan.length).toBeGreaterThanOrEqual(4);
    expect(plan[0]?.completed).toBe(true);
    expect(plan[0]?.priority).toBe("High");
    expect(plan.some((p) => p.title.toLowerCase().includes("outdoor play"))).toBe(
      true
    );
    expect(plan.some((p) => p.title.toLowerCase().includes("purifier"))).toBe(
      true
    );
    expect(
      plan.some(
        (p) =>
          p.title.toLowerCase().includes("commute") ||
          p.title.toLowerCase().includes("n95")
      )
    ).toBe(true);
  });

  it("instructs Vayu never to invent readings when live AQI is unavailable", () => {
    const plan = buildTodaysPlan(null, BASE_PROFILE, new Set());
    const prompt = buildVayuSystemPrompt({
      aqi: null,
      profile: BASE_PROFILE,
      planItems: plan,
    });
    expect(prompt).toContain("UNAVAILABLE");
    expect(prompt).toContain("NEVER invent AQI readings");
  });

  it("computes illustrative CO2 and PM exposure impact for low-emission swaps", () => {
    const selected = getDefaultSelectedSwaps(BASE_PROFILE);
    const impact = computeChoiceImpacts(highSmogPayload, BASE_PROFILE, selected);
    expect(impact.totalCo2SavedKgWeek).toBeGreaterThan(0);
    expect(impact.estimatedExposureDropPct).toBeGreaterThan(0);
    expect(impact.estimatedExposureDropPct).toBeLessThanOrEqual(65);
    expect(impact.swaps.some((s) => s.id === "wet_mop_compost" && s.enabled)).toBe(true);
  });
});
