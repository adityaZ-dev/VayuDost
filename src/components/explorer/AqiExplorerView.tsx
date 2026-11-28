"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  Clock,
  Compass,
  MapPin,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { getCpcbBand, getCpcbHealthTone } from "@/lib/aqi/cpcb";
import type {
  CityComparisonItem,
  GeoLocation,
  HourlyPoint,
  LiveAqiPayload,
} from "@/types";

interface AqiExplorerViewProps {
  activeLocation: GeoLocation;
  aqi: LiveAqiPayload | null;
  savedLocations: GeoLocation[];
  onSelectLocation: (loc: GeoLocation, save?: boolean) => Promise<void>;
}

type TimeRange = "past24" | "next24" | "all";

function formatShortHour(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso.slice(11, 16);
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    day: "numeric",
    month: "short",
  }).format(dt);
}

export function AqiExplorerView({
  activeLocation,
  aqi,
  savedLocations,
  onSelectLocation,
}: AqiExplorerViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [range, setRange] = useState<TimeRange>("all");
  const [hoveredPoint, setHoveredPoint] = useState<HourlyPoint | null>(null);
  const [comparisons, setComparisons] = useState<CityComparisonItem[]>([]);
  const [loadingComp, setLoadingComp] = useState(false);

  const [cityQuery, setCityQuery] = useState("");
  const [cityResults, setCityResults] = useState<GeoLocation[]>([]);
  const [searching, setSearching] = useState(false);

  const loadComparisons = async () => {
    setLoadingComp(true);
    try {
      const res = await fetch("/api/compare");
      if (res.ok) {
        const data = (await res.json()) as {
          comparisons: CityComparisonItem[];
        };
        setComparisons(data.comparisons ?? []);
      }
    } finally {
      setLoadingComp(false);
    }
  };

  useEffect(() => {
    void loadComparisons();
  }, [savedLocations]);

  useEffect(() => {
    if (!cityQuery.trim()) {
      setCityResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/locations?q=${encodeURIComponent(cityQuery.trim())}`
        );
        if (res.ok) {
          const data = (await res.json()) as { results: GeoLocation[] };
          setCityResults(data.results ?? []);
        }
      } finally {
        setSearching(false);
      }
    }, 280);
    return () => clearTimeout(t);
  }, [cityQuery]);

  const series = useMemo(() => {
    const raw = (aqi?.hourlySeries ?? []).filter((p) => p.naqi !== null);
    if (range === "past24") return raw.filter((p) => !p.isForecast).slice(-24);
    if (range === "next24") return raw.filter((p) => p.isForecast).slice(0, 24);
    return raw.slice(-36);
  }, [aqi, range]);

  const chartStats = useMemo(() => {
    if (series.length === 0) return null;
    const vals = series.map((p) => p.naqi ?? 0);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const upper = Math.max(100, Math.ceil((max + 25) / 50) * 50);
    return { min, max, upper };
  }, [series]);

  const activePoint = hoveredPoint ?? series[series.length - 1] ?? null;

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      {/* Top Interactive Explorer Chart Card */}
      <section className="vayu-card p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#287A55] dark:text-[#6EE7B7]">
              <Compass className="h-3.5 w-3.5" />
              Interactive AQI Explorer
            </div>
            <h2 className="mt-1 text-xl font-semibold text-[var(--vayu-text)]">
              {activeLocation.name} · Hourly Trend &amp; Forecast
            </h2>
            <p className="mt-0.5 text-xs text-[var(--vayu-text-secondary)]">
              Hover or tap bars to inspect exact CPCB NAQI, PM2.5, and PM10 at
              each hour.
            </p>
          </div>

          {/* Time Range Switcher */}
          <div className="inline-flex rounded-full border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] p-1">
            {(
              [
                { id: "past24", label: "Past 24h" },
                { id: "next24", label: "Next 24h Forecast" },
                { id: "all", label: "Combined" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setRange(opt.id);
                  setHoveredPoint(null);
                }}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  range === opt.id
                    ? "bg-[#287A55] text-white"
                    : "text-[var(--vayu-text-secondary)] hover:text-[var(--vayu-text)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Tooltip Readout Banner */}
        {activePoint ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] px-4 py-3 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                  activePoint.isForecast
                    ? "bg-[var(--vayu-blue)] text-[#215987] dark:text-[#93C5FD]"
                    : "bg-[var(--vayu-mint)] text-[#287A55] dark:text-[#6EE7B7]"
                }`}
              >
                {activePoint.isForecast ? "Forecast" : "Observed"}
              </span>
              <span className="font-medium text-[var(--vayu-text)]">
                {formatShortHour(activePoint.time)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[var(--vayu-text-secondary)]">
              <span>
                CPCB NAQI:{" "}
                <strong className="text-[var(--vayu-text)]">
                  {activePoint.naqi ?? "—"}
                </strong>{" "}
                ({activePoint.naqi !== null ? getCpcbBand(activePoint.naqi) : "—"})
              </span>
              <span>
                PM2.5:{" "}
                <strong className="text-[var(--vayu-text)]">
                  {activePoint.pm25 !== null ? `${activePoint.pm25} µg/m³` : "N/A"}
                </strong>
              </span>
              <span>
                PM10:{" "}
                <strong className="text-[var(--vayu-text)]">
                  {activePoint.pm10 !== null ? `${activePoint.pm10} µg/m³` : "N/A"}
                </strong>
              </span>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl bg-[var(--vayu-surface-muted)] px-4 py-3 text-xs text-[var(--vayu-text-secondary)]">
            No hourly data available for this range right now.
          </div>
        )}

        {/* Interactive Bars Chart */}
        {series.length > 0 && chartStats && (
          <div className="mt-5">
            <div className="flex h-44 items-end gap-1 overflow-x-auto pb-2 pt-2">
              {series.map((pt) => {
                const val = pt.naqi ?? 0;
                const heightPct = Math.max(
                  10,
                  Math.min(100, Math.round((val / chartStats.upper) * 100))
                );
                const band = getCpcbBand(val);
                const tone = getCpcbHealthTone(band);
                const isSelected = activePoint?.time === pt.time;
                return (
                  <button
                    key={pt.time}
                    type="button"
                    onMouseEnter={() => setHoveredPoint(pt)}
                    onFocus={() => setHoveredPoint(pt)}
                    onClick={() => setHoveredPoint(pt)}
                    aria-label={`${formatShortHour(pt.time)}, NAQI ${val}, PM2.5 ${pt.pm25 ?? "N/A"}`}
                    className="group flex min-w-[20px] flex-1 flex-col items-center justify-end focus:outline-none"
                    style={{ height: "100%" }}
                  >
                    <div
                      style={{
                        height: `${heightPct}%`,
                        backgroundColor: tone.ringColor,
                        opacity: pt.isForecast ? 0.62 : 0.95,
                      }}
                      className={`w-full max-w-[18px] rounded-t-md transition-all ${
                        isSelected
                          ? "ring-2 ring-[#16261D] ring-offset-2 dark:ring-white dark:ring-offset-[#14201A]"
                          : "group-hover:opacity-100"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--vayu-text-secondary)]">
              <span>{formatShortHour(series[0]!.time)}</span>
              <span>Solid bars: Past observations · Soft bars: Forecast</span>
              <span>{formatShortHour(series[series.length - 1]!.time)}</span>
            </div>
          </div>
        )}
      </section>

      {/* Monitoring Station & Pollutant Sub-index Inspector */}
      <section className="vayu-card p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-[var(--vayu-text)]">
              Station &amp; Measurement Inspector
            </h3>
            <p className="mt-0.5 text-xs text-[var(--vayu-text-secondary)]">
              Transparent telemetry provenance — official stations preferred when
              nearby, atmospheric grid fallback clearly marked.
            </p>
          </div>
          {aqi?.current.usAqi !== null && aqi?.current.usAqi !== undefined && (
            <span className="rounded-full bg-[var(--vayu-blue)] px-3 py-1 text-xs font-medium text-[#215987] dark:text-[#93C5FD]">
              US AQI (EPA scale): {aqi.current.usAqi}
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[var(--vayu-text-secondary)]">
              <Activity className="h-3.5 w-3.5 text-[#287A55]" />
              Monitoring Source
            </div>
            <div className="mt-1 text-sm font-semibold text-[var(--vayu-text)]">
              {aqi?.station?.name ?? aqi?.sourceLabel ?? "Unavailable"}
            </div>
            <div className="mt-0.5 text-xs text-[var(--vayu-text-secondary)]">
              {aqi?.station?.distanceKm !== null &&
              aqi?.station?.distanceKm !== undefined
                ? `~${aqi.station.distanceKm} km from center`
                : aqi?.sourceDetail}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[var(--vayu-text-secondary)]">
              <Clock className="h-3.5 w-3.5 text-[#287A55]" />
              Last Observed
            </div>
            <div className="mt-1 text-sm font-semibold text-[var(--vayu-text)]">
              {formatShortHour(aqi?.station?.observedAt ?? aqi?.fetchedAt ?? "")}
            </div>
            <div className="mt-0.5 text-xs text-[var(--vayu-text-secondary)]">
              {aqi?.cached ? "15m smart cache" : "Fresh fetch"}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[var(--vayu-text-secondary)]">
              <MapPin className="h-3.5 w-3.5 text-[#287A55]" />
              Coordinates
            </div>
            <div className="mt-1 text-sm font-semibold text-[var(--vayu-text)]">
              {activeLocation.lat.toFixed(2)}, {activeLocation.lon.toFixed(2)}
            </div>
            <div className="mt-0.5 text-xs text-[var(--vayu-text-secondary)]">
              Standard: Indian CPCB NAQI
            </div>
          </div>
        </div>
      </section>

      {/* Compare Saved Cities Side-by-Side + Add City */}
      <section className="vayu-card p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-lg font-semibold text-[var(--vayu-text)]">
              Compare Saved Cities
            </h3>
            <p className="mt-0.5 text-xs text-[var(--vayu-text-secondary)]">
              Search and pin another city to compare real air quality side by
              side.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadComparisons()}
            className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] px-3.5 py-1.5 text-xs font-medium text-[var(--vayu-text)] hover:border-[#287A55]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingComp ? "animate-spin" : ""}`}
            />
            Refresh all
          </button>
        </div>

        {/* Inline City Search to Pin */}
        <div className="relative mt-4 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[var(--vayu-text-secondary)]" />
          <input
            type="text"
            value={cityQuery}
            onChange={(e) => setCityQuery(e.target.value)}
            placeholder="Search a city to compare (e.g. Mumbai, Bengaluru)..."
            className="w-full rounded-full border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] py-2 pl-10 pr-4 text-sm text-[var(--vayu-text)] placeholder:text-[var(--vayu-text-secondary)] focus:border-[#287A55] focus:bg-[var(--vayu-surface)] focus:outline-none"
          />
          {(searching || cityResults.length > 0) && (
            <div className="absolute left-0 right-0 z-20 mt-2 rounded-2xl border border-[var(--vayu-border)] bg-[var(--vayu-surface)] p-2 shadow-xl">
              {searching ? (
                <p className="p-2 text-xs text-[var(--vayu-text-secondary)]">
                  Searching cities...
                </p>
              ) : (
                cityResults.slice(0, 5).map((res) => (
                  <button
                    key={`${res.lat}-${res.lon}-${res.name}`}
                    type="button"
                    onClick={() => {
                      setCityQuery("");
                      setCityResults([]);
                      void onSelectLocation(res, true);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:bg-[var(--vayu-mint)]"
                  >
                    <span className="font-semibold text-[var(--vayu-text)]">
                      {res.name}{" "}
                      <span className="font-normal text-[var(--vayu-text-secondary)]">
                        ({[res.admin1, res.country].filter(Boolean).join(", ")})
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-[#287A55] dark:text-[#6EE7B7]">
                      <Plus className="h-3.5 w-3.5" />
                      Add &amp; view
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Comparison Cards */}
        <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {comparisons.map((item) => {
            const tone = getCpcbHealthTone(item.band);
            const isCurrent =
              Math.abs(item.location.lat - activeLocation.lat) < 0.05 &&
              Math.abs(item.location.lon - activeLocation.lon) < 0.05;
            return (
              <div
                key={item.location.id ?? `${item.location.lat}-${item.location.lon}`}
                className={`vayu-card-interactive rounded-2xl border p-4 transition ${
                  isCurrent
                    ? "border-[#287A55] bg-[var(--vayu-mint)]"
                    : "border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-semibold text-[var(--vayu-text)]">
                      {item.location.name}
                    </h4>
                    <p className="text-[11px] text-[var(--vayu-text-secondary)]">
                      {item.sourceLabel}
                    </p>
                  </div>
                  <span
                    style={{
                      backgroundColor: tone.pillBg,
                      color: tone.pillText,
                    }}
                    className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  >
                    {item.naqi !== null ? `NAQI ${item.naqi}` : "N/A"}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--vayu-text-secondary)]">
                  <span>PM2.5: {item.pm25 ?? "—"} µg/m³</span>
                  <span>PM10: {item.pm10 ?? "—"} µg/m³</span>
                  <span>
                    Wind:{" "}
                    {item.windSpeedKmh !== null
                      ? `${item.windSpeedKmh.toFixed(1)} km/h`
                      : "—"}
                  </span>
                </div>

                {!isCurrent && (
                  <button
                    type="button"
                    onClick={() => void onSelectLocation(item.location, false)}
                    className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#287A55] hover:underline dark:text-[#6EE7B7]"
                  >
                    Switch dashboard here
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </motion.div>
  );
}
