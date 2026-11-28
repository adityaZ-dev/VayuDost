import type {
  CpcbBandLabel,
  CpcbNaqiResult,
  CpcbPollutant,
  PollutantConcentrations,
  PollutantSubIndex,
} from "@/types";

interface BreakpointBand {
  band: CpcbBandLabel;
  bpHigh: number;
  interpLow: number;
  iLow: number;
  iHigh: number;
}

const PM25_BANDS: readonly BreakpointBand[] = [
  { band: "Good", bpHigh: 30, interpLow: 0, iLow: 0, iHigh: 50 },
  { band: "Satisfactory", bpHigh: 60, interpLow: 30, iLow: 51, iHigh: 100 },
  { band: "Moderate", bpHigh: 90, interpLow: 60, iLow: 101, iHigh: 200 },
  { band: "Poor", bpHigh: 120, interpLow: 90, iLow: 201, iHigh: 300 },
  { band: "Very Poor", bpHigh: 250, interpLow: 120, iLow: 301, iHigh: 400 },
  { band: "Severe", bpHigh: 380, interpLow: 250, iLow: 401, iHigh: 500 },
];

const PM10_BANDS: readonly BreakpointBand[] = [
  { band: "Good", bpHigh: 50, interpLow: 0, iLow: 0, iHigh: 50 },
  { band: "Satisfactory", bpHigh: 100, interpLow: 50, iLow: 51, iHigh: 100 },
  { band: "Moderate", bpHigh: 250, interpLow: 100, iLow: 101, iHigh: 200 },
  { band: "Poor", bpHigh: 350, interpLow: 250, iLow: 201, iHigh: 300 },
  { band: "Very Poor", bpHigh: 430, interpLow: 350, iLow: 301, iHigh: 400 },
  { band: "Severe", bpHigh: 510, interpLow: 430, iLow: 401, iHigh: 500 },
];

const NO2_BANDS: readonly BreakpointBand[] = [
  { band: "Good", bpHigh: 40, interpLow: 0, iLow: 0, iHigh: 50 },
  { band: "Satisfactory", bpHigh: 80, interpLow: 40, iLow: 51, iHigh: 100 },
  { band: "Moderate", bpHigh: 180, interpLow: 80, iLow: 101, iHigh: 200 },
  { band: "Poor", bpHigh: 280, interpLow: 180, iLow: 201, iHigh: 300 },
  { band: "Very Poor", bpHigh: 400, interpLow: 280, iLow: 301, iHigh: 400 },
  { band: "Severe", bpHigh: 520, interpLow: 400, iLow: 401, iHigh: 500 },
];

const SO2_BANDS: readonly BreakpointBand[] = [
  { band: "Good", bpHigh: 40, interpLow: 0, iLow: 0, iHigh: 50 },
  { band: "Satisfactory", bpHigh: 80, interpLow: 40, iLow: 51, iHigh: 100 },
  { band: "Moderate", bpHigh: 380, interpLow: 80, iLow: 101, iHigh: 200 },
  { band: "Poor", bpHigh: 800, interpLow: 380, iLow: 201, iHigh: 300 },
  { band: "Very Poor", bpHigh: 1600, interpLow: 800, iLow: 301, iHigh: 400 },
  { band: "Severe", bpHigh: 2400, interpLow: 1600, iLow: 401, iHigh: 500 },
];

const O3_BANDS: readonly BreakpointBand[] = [
  { band: "Good", bpHigh: 50, interpLow: 0, iLow: 0, iHigh: 50 },
  { band: "Satisfactory", bpHigh: 100, interpLow: 50, iLow: 51, iHigh: 100 },
  { band: "Moderate", bpHigh: 168, interpLow: 100, iLow: 101, iHigh: 200 },
  { band: "Poor", bpHigh: 208, interpLow: 168, iLow: 201, iHigh: 300 },
  { band: "Very Poor", bpHigh: 748, interpLow: 208, iLow: 301, iHigh: 400 },
  { band: "Severe", bpHigh: 900, interpLow: 748, iLow: 401, iHigh: 500 },
];

const CO_BANDS: readonly BreakpointBand[] = [
  { band: "Good", bpHigh: 1.0, interpLow: 0, iLow: 0, iHigh: 50 },
  { band: "Satisfactory", bpHigh: 2.0, interpLow: 1.0, iLow: 51, iHigh: 100 },
  { band: "Moderate", bpHigh: 10.0, interpLow: 2.0, iLow: 101, iHigh: 200 },
  { band: "Poor", bpHigh: 17.0, interpLow: 10.0, iLow: 201, iHigh: 300 },
  { band: "Very Poor", bpHigh: 34.0, interpLow: 17.0, iLow: 301, iHigh: 400 },
  { band: "Severe", bpHigh: 50.0, interpLow: 34.0, iLow: 401, iHigh: 500 },
];

const TABLES: Record<CpcbPollutant, readonly BreakpointBand[]> = {
  "PM2.5": PM25_BANDS,
  PM10: PM10_BANDS,
  NO2: NO2_BANDS,
  SO2: SO2_BANDS,
  O3: O3_BANDS,
  CO: CO_BANDS,
};

export function getCpcbBand(naqi: number): CpcbBandLabel {
  if (naqi <= 50) return "Good";
  if (naqi <= 100) return "Satisfactory";
  if (naqi <= 200) return "Moderate";
  if (naqi <= 300) return "Poor";
  if (naqi <= 400) return "Very Poor";
  return "Severe";
}

export function getCpcbHealthTone(band: CpcbBandLabel | "Insufficient Data"): {
  ringColor: string;
  pillBg: string;
  pillText: string;
  friendlyMessage: string;
} {
  switch (band) {
    case "Good":
      return {
        ringColor: "#287A55",
        pillBg: "#E7F3EC",
        pillText: "#1E6042",
        friendlyMessage: "Fresh, clean air — enjoy your outdoor routines.",
      };
    case "Satisfactory":
      return {
        ringColor: "#3D9A6B",
        pillBg: "#E7F3EC",
        pillText: "#1E6042",
        friendlyMessage: "Air is pleasant today. Great for regular walks.",
      };
    case "Moderate":
      return {
        ringColor: "#D97706",
        pillBg: "#FEF3E6",
        pillText: "#B45309",
        friendlyMessage: "A little hazy — sensitive folks should pace outdoor activity.",
      };
    case "Poor":
      return {
        ringColor: "#EA580C",
        pillBg: "#FFF0E5",
        pillText: "#C2410C",
        friendlyMessage: "Let's take it easy outdoors today.",
      };
    case "Very Poor":
      return {
        ringColor: "#DC2626",
        pillBg: "#FEECEC",
        pillText: "#B91C1C",
        friendlyMessage: "Air is heavy today — keep play and exercise indoors.",
      };
    case "Severe":
      return {
        ringColor: "#7A2F72",
        pillBg: "#F3EFFA",
        pillText: "#6B21A8",
        friendlyMessage: "Stay indoors with closed windows and clean air filtration.",
      };
    default:
      return {
        ringColor: "#64748B",
        pillBg: "#F1F5F9",
        pillText: "#334155",
        friendlyMessage: "Checking local air readings right now.",
      };
  }
}

export function usAqiToPm25UgM3(usAqi: number): number {
  const bands: ReadonlyArray<[number, number, number, number]> = [
    [0, 50, 0.0, 9.0],
    [51, 100, 9.1, 35.4],
    [101, 150, 35.5, 55.4],
    [151, 200, 55.5, 125.4],
    [201, 300, 125.5, 225.4],
    [301, 500, 225.5, 325.4],
  ];
  const clamped = Math.max(0, Math.min(500, usAqi));
  for (const [iLo, iHi, cLo, cHi] of bands) {
    if (clamped <= iHi) {
      return Math.round((((clamped - iLo) / (iHi - iLo)) * (cHi - cLo) + cLo) * 10) / 10;
    }
  }
  return 325.4;
}

export function usAqiToPm10UgM3(usAqi: number): number {
  const bands: ReadonlyArray<[number, number, number, number]> = [
    [0, 50, 0, 54],
    [51, 100, 55, 154],
    [101, 150, 155, 254],
    [151, 200, 255, 354],
    [201, 300, 355, 424],
    [301, 500, 425, 604],
  ];
  const clamped = Math.max(0, Math.min(500, usAqi));
  for (const [iLo, iHi, cLo, cHi] of bands) {
    if (clamped <= iHi) {
      return Math.round(((clamped - iLo) / (iHi - iLo)) * (cHi - cLo) + cLo);
    }
  }
  return 604;
}

export function computePollutantSubIndex(
  pollutant: CpcbPollutant,
  rawConcentration: number
): PollutantSubIndex {
  const concentration = Math.max(0, rawConcentration);
  const bands = TABLES[pollutant];
  const unit: "µg/m³" | "mg/m³" = pollutant === "CO" ? "mg/m³" : "µg/m³";

  for (let idx = 0; idx < bands.length - 1; idx++) {
    const b = bands[idx]!;
    if (concentration <= b.bpHigh) {
      const iStart = idx === 0 ? 0 : bands[idx - 1]!.iHigh;
      const val = Math.round(
        ((concentration - b.interpLow) / (b.bpHigh - b.interpLow)) * (b.iHigh - iStart) + iStart
      );
      return {
        pollutant,
        concentration,
        unit,
        subIndex: Math.max(b.iLow, Math.min(b.iHigh, val)),
        band: b.band,
      };
    }
  }

  const severe = bands[bands.length - 1]!;
  const prevHigh = bands[bands.length - 2]!.iHigh;
  const val = Math.round(
    ((concentration - severe.interpLow) / (severe.bpHigh - severe.interpLow)) *
      (severe.iHigh - prevHigh) +
      prevHigh
  );

  return {
    pollutant,
    concentration,
    unit,
    subIndex: Math.max(severe.iLow, Math.min(500, val)),
    band: "Severe",
  };
}

export function calculateCpcbNaqi(
  readings: Partial<PollutantConcentrations>
): CpcbNaqiResult {
  const candidates: Array<{ pollutant: CpcbPollutant; val: number | null | undefined }> = [
    { pollutant: "PM2.5", val: readings.pm25 },
    { pollutant: "PM10", val: readings.pm10 },
    { pollutant: "NO2", val: readings.no2 },
    { pollutant: "SO2", val: readings.so2 },
    { pollutant: "O3", val: readings.o3 },
    { pollutant: "CO", val: readings.coMgM3 },
  ];

  const breakdown: PollutantSubIndex[] = [];
  const subIndices: Partial<Record<CpcbPollutant, number>> = {};

  for (const c of candidates) {
    if (typeof c.val === "number" && Number.isFinite(c.val) && c.val >= 0) {
      const sub = computePollutantSubIndex(c.pollutant, c.val);
      breakdown.push(sub);
      subIndices[c.pollutant] = sub.subIndex;
    }
  }

  if (breakdown.length === 0) {
    return {
      naqi: null,
      band: "Insufficient Data",
      prominentPollutant: null,
      officialCriteriaMet: false,
      validityNote: "Insufficient pollutant readings for CPCB NAQI.",
      subIndices: {},
      breakdown: [],
    };
  }

  let dominant = breakdown[0]!;
  for (let i = 1; i < breakdown.length; i++) {
    if (breakdown[i]!.subIndex > dominant.subIndex) {
      dominant = breakdown[i]!;
    }
  }

  const hasPm = subIndices["PM2.5"] !== undefined || subIndices.PM10 !== undefined;
  const officialCriteriaMet = breakdown.length >= 3 && hasPm;

  return {
    naqi: dominant.subIndex,
    band: getCpcbBand(dominant.subIndex),
    prominentPollutant: dominant.pollutant,
    officialCriteriaMet,
    validityNote: officialCriteriaMet
      ? `CPCB 3-pollutant criterion met (${breakdown.length} pollutants).`
      : `Indicative reading (${breakdown.length} pollutant${breakdown.length === 1 ? "" : "s"} available).`,
    subIndices,
    breakdown,
  };
}
