export type CpcbBandLabel =
  | "Good"
  | "Satisfactory"
  | "Moderate"
  | "Poor"
  | "Very Poor"
  | "Severe";

export type CpcbPollutant = "PM2.5" | "PM10" | "NO2" | "SO2" | "O3" | "CO";

export type CommuteMode = "car" | "public_transport" | "walking" | "cycling";
export type ExerciseHabit = "indoor" | "light_outdoor" | "intense_outdoor";
export type CookingFuel = "lpg_electric" | "mixed" | "biomass_solid";

export interface GeoLocation {
  id?: string;
  name: string;
  country?: string;
  admin1?: string;
  lat: number;
  lon: number;
  isDefault?: boolean;
}

export interface PollutantConcentrations {
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  so2: number | null;
  o3: number | null;
  coMgM3: number | null;
}

export interface PollutantSubIndex {
  pollutant: CpcbPollutant;
  concentration: number;
  unit: "µg/m³" | "mg/m³";
  subIndex: number;
  band: CpcbBandLabel;
}

export interface CpcbNaqiResult {
  naqi: number | null;
  band: CpcbBandLabel | "Insufficient Data";
  prominentPollutant: CpcbPollutant | null;
  officialCriteriaMet: boolean;
  validityNote: string;
  subIndices: Partial<Record<CpcbPollutant, number>>;
  breakdown: PollutantSubIndex[];
}

export interface WeatherConditions {
  temperatureC: number | null;
  humidityPct: number | null;
  windSpeedKmh: number | null;
  weatherSummary: string;
  observedAt: string | null;
}

export interface AqiTrend {
  direction: "improving" | "worsening" | "steady";
  delta: number;
  comparedToLabel: string;
}

export interface HourlyPoint {
  time: string;
  isForecast: boolean;
  naqi: number | null;
  pm25: number | null;
  pm10: number | null;
}

export interface LiveAqiPayload {
  location: GeoLocation & { cacheKey: string };
  measurementStandard: "Indian CPCB NAQI";
  sourceKind: "official_station" | "atmospheric_model";
  sourceLabel: string;
  sourceDetail: string;
  station: {
    name: string;
    distanceKm: number | null;
    observedAt: string | null;
  } | null;
  fetchedAt: string;
  cached: boolean;
  isStaleFallback: boolean;
  current: {
    cpcb: CpcbNaqiResult;
    usAqi: number | null;
    concentrations: PollutantConcentrations;
    weather: WeatherConditions;
    trend: AqiTrend | null;
  };
  cleanestWindow: {
    startTime: string;
    endTime: string;
    avgNaqi: number;
  } | null;
  hourlySeries: HourlyPoint[];
}

export interface HouseholdProfile {
  userId: string;
  homeCity: string;
  homeLat: number;
  homeLon: number;
  hasAdults: boolean;
  hasChildren: boolean;
  hasElderly: boolean;
  hasRespiratorySensitivity: boolean;
  onboardingComplete: boolean;
  commuteMode: CommuteMode;
  exerciseHabit: ExerciseHabit;
  cookingFuel: CookingFuel;
  hasAirPurifier: boolean;
  updatedAt?: string;
}

export type PlanPriority = "High" | "Medium" | "Helpful";

export interface DailyPlanItem {
  id: string;
  icon: "eye" | "heart" | "route" | "wind" | "home" | "shield";
  priority: PlanPriority;
  title: string;
  description: string;
  whyItMatters: string;
  directImpact?: string;
  estimatedTime: string;
  difficulty: "Easy" | "Quick" | "Habit";
  completed: boolean;
}

export type ChoiceSwapId =
  | "transit_carpool"
  | "clean_cooking_exhaust"
  | "wet_mop_compost";

export interface ChoiceSwapOption {
  id: ChoiceSwapId;
  categoryLabel: string;
  title: string;
  replacesLabel: string;
  directEffect: string;
  co2SavedKgWeek: number;
  exposureReductionPct: number;
  smogRelevanceNote: string;
}

export interface ImpactSummary {
  totalCo2SavedKgWeek: number;
  estimatedExposureDropPct: number;
  swaps: ReadonlyArray<ChoiceSwapOption & { enabled: boolean }>;
  methodologyNote: string;
}

export interface CityComparisonItem {
  location: GeoLocation;
  naqi: number | null;
  band: CpcbBandLabel | "Insufficient Data";
  prominentPollutant: CpcbPollutant | null;
  pm25: number | null;
  pm10: number | null;
  temperatureC: number | null;
  windSpeedKmh: number | null;
  sourceLabel: string;
  fetchedAt: string;
}

export type PollutionCategory =
  | "waste_burning"
  | "construction_dust"
  | "road_dust"
  | "industrial_smoke"
  | "vehicle_exhaust"
  | "other";

export type PollutionSeverity = "low" | "moderate" | "high";
export type PollutionStatus = "reported" | "corroborated" | "resolved";

export interface PollutionReportRecord {
  id: string;
  city: string;
  locality: string;
  category: PollutionCategory;
  severity: PollutionSeverity;
  description: string;
  status: PollutionStatus;
  upvotes: number;
  createdAt: string;
  expiresAt: string;
}

export interface CommunitySummary {
  totalActive: number;
  corroboratedCount: number;
  resolvedCount: number;
  topCategory: PollutionCategory | null;
  categoryCounts: Record<PollutionCategory, number>;
}
