import type {
  ChoiceSwapId,
  ChoiceSwapOption,
  HouseholdProfile,
  ImpactSummary,
  LiveAqiPayload,
} from "@/types";

const BASE_SWAPS: ReadonlyArray<
  Omit<ChoiceSwapOption, "smogRelevanceNote"> & {
    buildNote: (
      naqi: number | null,
      wind: number | null,
      profile: HouseholdProfile
    ) => string;
  }
> = [
  {
    id: "transit_carpool",
    categoryLabel: "Commute Swap",
    title: "Metro / bus or shared ride instead of solo car",
    replacesLabel: "Replaces ~16 km daily solo petrol driving",
    directEffect:
      "Cuts per-commuter tailpipe NO2 & PM2.5 near traffic corridors.",
    co2SavedKgWeek: 11.4,
    exposureReductionPct: 18,
    buildNote: (naqi, wind, profile) => {
      if (profile.commuteMode === "public_transport") {
        return "You already use shared transit — avoiding a private car keeps winter roadside NOx lower.";
      }
      if (naqi !== null && naqi > 200 && (wind === null || wind < 8)) {
        return "Stagnant low-wind smog traps exhaust near street level — enclosed transit helps cut peak exposure and tailpipe load.";
      }
      return "Even swapping 3–5 trips a week noticeably lowers urban curb-side emissions.";
    },
  },
  {
    id: "clean_cooking_exhaust",
    categoryLabel: "Kitchen & Indoor Fuel",
    title: "Induction / LPG + exhaust hood (skip incense & solid fuel)",
    replacesLabel: "Replaces unvented frying, biomass, or indoor smoke",
    directEffect:
      "Prevents acute indoor PM2.5 kitchen spikes that linger for hours when windows stay shut.",
    co2SavedKgWeek: 4.2,
    exposureReductionPct: 26,
    buildNote: (naqi, _wind, profile) => {
      if (profile.cookingFuel === "biomass_solid") {
        return "Highest priority for your home: shifting away from solid/biomass fuels sharply drops indoor soot around family members.";
      }
      if (naqi !== null && naqi > 220) {
        return "On sealed-window smog days, unvented cooking fumes trap fast inside bedrooms unless vented outdoors.";
      }
      return "Running exhaust 5 min early + avoiding agarbatti/candles keeps indoor particles steady.";
    },
  },
  {
    id: "wet_mop_compost",
    categoryLabel: "Dust & Zero Burning",
    title: "Wet microfiber mopping + leaf composting (zero open burning)",
    replacesLabel: "Replaces dry brooming and neighborhood leaf/trash burning",
    directEffect:
      "Stops settled PM10 road dust from re-suspending and avoids acrid evening smoke.",
    co2SavedKgWeek: 3.1,
    exposureReductionPct: 15,
    buildNote: (naqi) => {
      if (naqi !== null && naqi > 250) {
        return "Evening open burning causes sharp block-level haze spikes — composting keeps the local air clearer for neighbors.";
      }
      return "Wet mopping captures ultra-fine floor dust without stirring particles back to breathing height.";
    },
  },
];

export function getDefaultSelectedSwaps(
  profile: HouseholdProfile
): ReadonlySet<ChoiceSwapId> {
  const initial = new Set<ChoiceSwapId>(["wet_mop_compost"]);
  if (
    profile.commuteMode === "car" ||
    profile.commuteMode === "public_transport"
  ) {
    initial.add("transit_carpool");
  }
  initial.add("clean_cooking_exhaust");
  return initial;
}

/** Computes illustrative location-aware emission & exposure impacts for active lifestyle swaps. */
export function computeChoiceImpacts(
  aqi: LiveAqiPayload | null,
  profile: HouseholdProfile,
  selected: ReadonlySet<ChoiceSwapId>
): ImpactSummary {
  const naqi = aqi?.current.cpcb.naqi ?? null;
  const wind = aqi?.current.weather.windSpeedKmh ?? null;
  const purifierBonus = profile.hasAirPurifier ? 12 : 0;

  let totalCo2 = 0;
  let remainingExposureFactor = 1;

  const swaps = BASE_SWAPS.map((item) => {
    const enabled = selected.has(item.id);
    if (enabled) {
      totalCo2 += item.co2SavedKgWeek;
      // Diminishing multiplicative compounding keeps combined estimate realistic
      remainingExposureFactor *= 1 - item.exposureReductionPct / 100;
    }
    return {
      id: item.id,
      categoryLabel: item.categoryLabel,
      title: item.title,
      replacesLabel: item.replacesLabel,
      directEffect: item.directEffect,
      co2SavedKgWeek: item.co2SavedKgWeek,
      exposureReductionPct: item.exposureReductionPct,
      smogRelevanceNote: item.buildNote(naqi, wind, profile),
      enabled,
    };
  });

  if (selected.size > 0 && purifierBonus > 0) {
    remainingExposureFactor *= 1 - purifierBonus / 100;
  }

  const combinedDrop = Math.min(
    65,
    Math.round((1 - remainingExposureFactor) * 100)
  );

  return {
    totalCo2SavedKgWeek: Math.round(totalCo2 * 10) / 10,
    estimatedExposureDropPct: combinedDrop,
    swaps,
    methodologyNote:
      "Illustrative weekly estimates using standard urban commute emissions (~16 km/day, 5 days/week petrol hatchback vs. metro/bus) and peer-reviewed indoor cooking/resuspension exposure ranges. Actual impact varies by route, floor level, and building ventilation.",
  };
}
