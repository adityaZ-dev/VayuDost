import {
  computeChoiceImpacts,
  getDefaultSelectedSwaps,
} from "./impact-calculator";
import type {
  CityComparisonItem,
  DailyPlanItem,
  HouseholdProfile,
  LiveAqiPayload,
  PlanPriority,
} from "@/types";

export function buildTodaysPlan(
  aqi: LiveAqiPayload | null,
  profile: HouseholdProfile,
  completedIds: ReadonlySet<string>
): DailyPlanItem[] {
  const naqi = aqi?.current.cpcb.naqi ?? null;
  const band = aqi?.current.cpcb.band ?? "Moderate";
  const trend = aqi?.current.trend ?? null;
  const wind = aqi?.current.weather.windSpeedKmh ?? null;
  const sensitiveGroup =
    profile.hasChildren ||
    profile.hasElderly ||
    profile.hasRespiratorySensitivity;

  const items: DailyPlanItem[] = [];

  // 1. Check air quality & trend awareness
  const isImproving = trend?.direction === "improving";
  items.push({
    id: "check-aqi-morning",
    icon: "eye",
    priority: naqi !== null && naqi > 200 ? "High" : "Helpful",
    title: isImproving
      ? "Recheck conditions as air begins clearing"
      : "Check air quality before heading out",
    description:
      naqi !== null
        ? isImproving
          ? `${aqi!.location.name} is at NAQI ${naqi} (${band}) and trending cleaner (${trend!.delta} ${trend!.comparedToLabel}).`
          : `${aqi!.location.name} is at NAQI ${naqi} (${band}) right now.`
        : "Check local visibility and fresh readings before outdoor plans.",
    whyItMatters:
      "Air quality shifts across morning rush hour and afternoon wind — a quick check helps time errands safely.",
    directImpact:
      "Timing errands during cleaner afternoon hours can cut short-term inhaled PM2.5 by ~20–35%.",
    estimatedTime: "1 min",
    difficulty: "Quick",
    completed: completedIds.has("check-aqi-morning"),
  });

  // 2. Outdoor exercise / children / elderly / respiratory sensitivity protection
  const indoorThreshold = sensitiveGroup ? 110 : 160;
  if (naqi === null || naqi > indoorThreshold) {
    const activityPriority: PlanPriority =
      naqi !== null && (naqi > 200 || profile.hasRespiratorySensitivity)
        ? "High"
        : "Medium";
    items.push({
      id: "shift-exercise-indoors",
      icon: "heart",
      priority: activityPriority,
      title: profile.hasChildren
        ? "Move children's outdoor play & exercise indoors"
        : "Avoid strenuous outdoor exercise today",
      description: profile.hasRespiratorySensitivity
        ? "Higher sensitivity household: keep routines calm indoors with filtered or closed-window air."
        : profile.hasElderly
          ? "Protect older adults by choosing gentle indoor stretching or a short indoor walk."
          : "Heavy breathing draws fine PM2.5 particles deeper when AQI is elevated.",
      whyItMatters:
        "Higher breathing rates during intense movement significantly increase inhaled particle dose. General wellness guidance only, not medical advice.",
      estimatedTime: "20–30 min",
      difficulty: "Habit",
      completed: completedIds.has("shift-exercise-indoors"),
    });
  } else {
    items.push({
      id: "enjoy-light-outdoor",
      icon: "heart",
      priority: "Helpful",
      title: isImproving
        ? "Consider an easy outdoor walk during cleaner hours"
        : "Enjoy light outdoor movement away from traffic",
      description:
        "Current air is milder — stay one block away from heavy traffic corridors for cleaner breathing.",
      whyItMatters:
        "Roadside PM2.5 and NO2 drop sharply just a short distance away from tailpipe emissions.",
      estimatedTime: "20 min",
      difficulty: "Easy",
      completed: completedIds.has("enjoy-light-outdoor"),
    });
  }

  // 3. Commute guidance tailored to mode & AQI
  const openCommute =
    profile.commuteMode === "walking" || profile.commuteMode === "cycling";
  const highCommuteRisk = naqi !== null && naqi > 180;
  items.push({
    id: "smart-commute-choice",
    icon: "route",
    priority: highCommuteRisk && openCommute ? "High" : "Medium",
    title:
      highCommuteRisk && openCommute
        ? "Use enclosed transit or wear a snug N95 for commute"
        : "Choose calmer side streets over main traffic corridors",
    description: `Tailored for your ${profile.commuteMode.replace("_", " ")} commute to reduce peak roadside particle exposure.`,
    whyItMatters:
      "Stop-and-go traffic creates sharp local exhaust spikes that city-wide monitors may understate.",
    directImpact:
      "Choosing metro/bus or quieter lanes over solo car cuts ~2.3 kg tailpipe CO₂/day and lowers roadside NO2 exposure.",
    estimatedTime: "Daily trip",
    difficulty: "Habit",
    completed: completedIds.has("smart-commute-choice"),
  });

  // 4. Ventilation timing tailored to cleanest 2h forecast + wind dispersion
  const win = aqi?.cleanestWindow;
  const calmWind = wind !== null && wind < 7;
  items.push({
    id: "ventilate-smart-window",
    icon: "wind",
    priority: naqi !== null && naqi > 220 ? "High" : "Medium",
    title:
      win && (!naqi || naqi <= 250)
        ? `Ventilate briefly around ${win.startTime.slice(11, 16)}–${win.endTime.slice(11, 16)}`
        : "Keep windows closed during smoky hours",
    description:
      naqi !== null && naqi > 250
        ? "High outdoor haze right now — seal drafts and wait for clearer dispersion before opening windows."
        : win
          ? `Forecast suggests this is today's mildest 2h window (est. NAQI ${win.avgNaqi})${calmWind ? "; light wind means keep airing brief." : "."}`
          : "Open windows briefly only when outside haze visibly clears.",
    whyItMatters:
      "Timing short cross-ventilation during cleaner midday dispersion refreshes indoor oxygen while limiting particle entry.",
    estimatedTime: "10–15 min",
    difficulty: "Easy",
    completed: completedIds.has("ventilate-smart-window"),
  });

  // 5. Indoor air & smoke reduction
  items.push({
    id: "reduce-indoor-smoke",
    icon: profile.hasAirPurifier ? "shield" : "home",
    priority:
      profile.cookingFuel === "biomass_solid" ||
      (naqi !== null && naqi > 200)
        ? "High"
        : "Medium",
    title: profile.hasAirPurifier
      ? "Run your HEPA purifier & wet-mop floors"
      : "Use kitchen exhaust & wet-mop instead of sweeping",
    description:
      profile.cookingFuel === "biomass_solid"
        ? "Ventilate cooking smoke outward immediately and keep indoor incense/candles unlit."
        : "Wet-mopping traps settled dust instead of kicking fine particles back into indoor air.",
    whyItMatters:
      "Cooking aerosols and dry sweeping are the leading preventable sources of indoor PM2.5 spikes.",
    directImpact:
      "Venting kitchen fumes + damp mopping avoids indoor particle spikes and eliminates ~3.1 kg CO₂-eq/week of smoke habits.",
    estimatedTime: "5–10 min",
    difficulty: "Easy",
    completed: completedIds.has("reduce-indoor-smoke"),
  });

  // Sort High -> Medium -> Helpful while keeping unread/incomplete easy to scan
  const weight: Record<PlanPriority, number> = {
    High: 0,
    Medium: 1,
    Helpful: 2,
  };
  return items.sort((a, b) => weight[a.priority] - weight[b.priority]);
}

export function buildVayuSystemPrompt(params: {
  aqi: LiveAqiPayload | null;
  profile: HouseholdProfile;
  planItems: ReadonlyArray<DailyPlanItem>;
  comparisons?: ReadonlyArray<CityComparisonItem>;
}): string {
  const { aqi, profile, planItems, comparisons } = params;

  const aqiBlock = aqi
    ? [
        `Location: ${aqi.location.name} (${aqi.location.lat}, ${aqi.location.lon})`,
        `Standard: ${aqi.measurementStandard} | Value: ${aqi.current.cpcb.naqi ?? "Unavailable"} (${aqi.current.cpcb.band})`,
        `Dominant Pollutant: ${aqi.current.cpcb.prominentPollutant ?? "Unavailable"}`,
        `US AQI (separate scale): ${aqi.current.usAqi ?? "Unavailable"}`,
        `Pollutants: PM2.5=${aqi.current.concentrations.pm25 ?? "N/A"} µg/m³, PM10=${aqi.current.concentrations.pm10 ?? "N/A"} µg/m³, NO2=${aqi.current.concentrations.no2 ?? "N/A"} µg/m³, SO2=${aqi.current.concentrations.so2 ?? "N/A"} µg/m³, O3=${aqi.current.concentrations.o3 ?? "N/A"} µg/m³, CO=${aqi.current.concentrations.coMgM3 ?? "N/A"} mg/m³`,
        `Source: ${aqi.sourceLabel} (${aqi.sourceDetail})`,
        `Station: ${aqi.station ? `${aqi.station.name} (~${aqi.station.distanceKm ?? "?"} km away, observed ${aqi.station.observedAt ?? "N/A"})` : "Atmospheric model grid (no nearby station attached)"}`,
        `Observed/Fetched: ${aqi.fetchedAt}${aqi.cached ? " (cached 15m window)" : ""}`,
        aqi.current.trend
          ? `Trend: ${aqi.current.trend.direction} (${aqi.current.trend.delta >= 0 ? "+" : ""}${aqi.current.trend.delta} ${aqi.current.trend.comparedToLabel})`
          : "Trend: Unavailable",
        aqi.cleanestWindow
          ? `Forecasted Best Ventilation Window (estimate, not guaranteed safe): ${aqi.cleanestWindow.startTime.slice(11, 16)}–${aqi.cleanestWindow.endTime.slice(11, 16)} (est. NAQI ${aqi.cleanestWindow.avgNaqi})`
          : "Forecasted Best Window: Unavailable",
        `Weather: Temp=${aqi.current.weather.temperatureC ?? "N/A"}°C, Humidity=${aqi.current.weather.humidityPct ?? "N/A"}%, Wind=${aqi.current.weather.windSpeedKmh ?? "N/A"} km/h (${aqi.current.weather.weatherSummary})`,
      ].join("\n")
    : "Live AQI data is currently UNAVAILABLE. Disclose this honestly and give gentle general precautions without inventing any numbers.";

  const householdBlock = [
    `Members: Adults=${profile.hasAdults}, Children=${profile.hasChildren}, Elderly=${profile.hasElderly}, Respiratory sensitivities=${profile.hasRespiratorySensitivity}`,
    `Daily commute: ${profile.commuteMode}`,
    `Exercise habit: ${profile.exerciseHabit}`,
    `Cooking fuel: ${profile.cookingFuel}`,
    `HEPA purifier at home: ${profile.hasAirPurifier ? "Yes" : "No"}`,
  ].join("\n");

  const planBlock = planItems
    .map(
      (p) =>
        `- [${p.priority}] ${p.title} (${p.completed ? "Completed" : "Pending"})`
    )
    .join("\n");

  const comparisonBlock =
    comparisons && comparisons.length > 0
      ? comparisons
          .map(
            (c) =>
              `- ${c.location.name}: NAQI ${c.naqi ?? "Unavailable"} (${c.band}), PM2.5=${c.pm25 ?? "N/A"} µg/m³, PM10=${c.pm10 ?? "N/A"} µg/m³, Wind=${c.windSpeedKmh ?? "N/A"} km/h`
          )
          .join("\n")
      : "No saved multi-city comparison data loaded for this turn.";

  const impact = computeChoiceImpacts(
    aqi,
    profile,
    getDefaultSelectedSwaps(profile)
  );
  const impactBlock = [
    `Estimated impact of active low-emission swaps: -${impact.totalCo2SavedKgWeek} kg CO2/week, ~${impact.estimatedExposureDropPct}% personal PM drop (illustrative estimate).`,
    ...impact.swaps
      .filter((s) => s.enabled)
      .map((s) => `- ${s.title}: ${s.directEffect}`),
  ].join("\n");

  return `You are Vayu, the friendly, knowledgeable clean-air companion inside VayuDost.

PERSONALITY & RESPONSE STYLE:
- Warm, clear, practical, family-friendly tone — explain pollution simply without jargon unless asked.
- Keep answers concise and scannable (short sentences or up to 3–5 bullet points).
- Clearly explain sustainable alternatives and the direct impact of household choices when relevant.
- NEVER invent AQI readings, stations, timestamps, forecasts, or medical diagnoses.
- Remind users briefly when relevant that guidance supports general wellness and is not medical advice.
- Never claim any AQI score or ventilation window is "guaranteed safe".
- If asked to compare cities using SAVED CITY SNAPSHOTS below, compare only cities present in the data; if a city is missing, clearly tell the user to search/save it in the location picker or Explorer tab first.

=== LIVE CONTEXT ===
[ACTIVE LOCATION & WEATHER]
${aqiBlock}

[HOUSEHOLD PROFILE]
${householdBlock}

[TODAY'S CLEAN-AIR PLAN]
${planBlock}

[SUSTAINABLE ALTERNATIVES & DIRECT IMPACT]
${impactBlock}

[SAVED CITY SNAPSHOTS]
${comparisonBlock}
====================`;
}
