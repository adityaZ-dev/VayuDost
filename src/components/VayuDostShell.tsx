"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Calendar,
  ChevronDown,
  LocateFixed,
  RefreshCw,
  Search,
  User,
  X,
} from "lucide-react";
import { VayuDostLogo } from "@/components/brand/VayuDostLogo";
import {
  MobileThemeButton,
  ThemeToggle,
} from "@/components/theme/ThemeProvider";
import { AqiCenterpieceCard } from "@/components/home/AqiCenterpieceCard";
import { SupportingCards } from "@/components/home/SupportingCards";
import { TodaysPlanSection } from "@/components/plan/TodaysPlanSection";
import { FamilyOnboardingBanner } from "@/components/profile/FamilyOnboardingBanner";
import { VayuFloatingChat } from "@/components/chat/VayuFloatingChat";
import type {
  DailyPlanItem,
  GeoLocation,
  HouseholdProfile,
  LiveAqiPayload,
} from "@/types";

function TabSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="vayu-card h-44 animate-pulse p-6" />
      <div className="vayu-card h-56 animate-pulse p-6" />
    </div>
  );
}

const AmbientAudioPlayer = dynamic(
  () =>
    import("@/components/audio/AmbientAudioPlayer").then(
      (m) => m.AmbientAudioPlayer
    ),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className="h-8 w-16 animate-pulse rounded-full bg-[var(--vayu-surface-muted)]"
      />
    ),
  }
);

const AqiExplorerView = dynamic(
  () =>
    import("@/components/explorer/AqiExplorerView").then(
      (m) => m.AqiExplorerView
    ),
  { loading: () => <TabSkeleton /> }
);

const CommunityView = dynamic(
  () =>
    import("@/components/community/CommunityView").then(
      (m) => m.CommunityView
    ),
  { loading: () => <TabSkeleton /> }
);

const IndoorToolkitView = dynamic(
  () =>
    import("@/components/indoor/IndoorToolkitView").then(
      (m) => m.IndoorToolkitView
    ),
  { loading: () => <TabSkeleton /> }
);

const FamilyProfilePanel = dynamic(
  () =>
    import("@/components/profile/FamilyProfilePanel").then(
      (m) => m.FamilyProfilePanel
    ),
  { loading: () => <TabSkeleton /> }
);

const ChoiceImpactSimulator = dynamic(
  () =>
    import("@/components/plan/ChoiceImpactSimulator").then(
      (m) => m.ChoiceImpactSimulator
    ),
  { loading: () => <TabSkeleton /> }
);

interface VayuDostShellProps {
  initialProfile: HouseholdProfile;
  initialLocations: GeoLocation[];
  initialAqi: LiveAqiPayload | null;
  initialPlan: DailyPlanItem[];
}

type ActiveTab = "home" | "explorer" | "community" | "indoor" | "plan" | "family";

const AUTO_REFRESH_MS = 5 * 60 * 1000;

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning!";
  if (hour < 17) return "Good afternoon!";
  return "Good evening!";
}

function getFormattedToday(): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date());
}

export function VayuDostShell({
  initialProfile,
  initialLocations,
  initialAqi,
  initialPlan,
}: VayuDostShellProps) {
  const prefersReducedMotion = useReducedMotion();
  const [profile, setProfile] = useState<HouseholdProfile>(initialProfile);
  const [savedLocations, setSavedLocations] =
    useState<GeoLocation[]>(initialLocations);
  const [activeLocation, setActiveLocation] = useState<GeoLocation>(
    initialLocations.find((l) => l.isDefault) ??
      initialLocations[0] ?? {
        name: initialProfile.homeCity,
        lat: initialProfile.homeLat,
        lon: initialProfile.homeLon,
      }
  );
  const [aqi, setAqi] = useState<LiveAqiPayload | null>(initialAqi);
  const [planItems, setPlanItems] = useState<DailyPlanItem[]>(initialPlan);
  const [activeTab, setActiveTab] = useState<ActiveTab>("home");

  const [loadingAqi, setLoadingAqi] = useState(false);
  const [aqiError, setAqiError] = useState<string | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<GeoLocation[]>([]);
  const [searching, setSearching] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const [greeting, setGreeting] = useState("Welcome back!");
  const [todayLabel, setTodayLabel] = useState("");

  const pickerRef = useRef<HTMLDivElement | null>(null);
  const refreshAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setGreeting(getTimeGreeting());
    setTodayLabel(getFormattedToday());
    return () => refreshAbortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!pickerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPickerOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [pickerOpen]);

  const refreshForLocation = useCallback(async (loc: GeoLocation) => {
    refreshAbortRef.current?.abort();
    const controller = new AbortController();
    refreshAbortRef.current = controller;

    setLoadingAqi(true);
    setLoadingPlan(true);
    setAqiError(null);
    const params = new URLSearchParams({
      lat: String(loc.lat),
      lon: String(loc.lon),
      name: loc.name,
    });
    if (loc.admin1) params.set("admin1", loc.admin1);
    if (loc.country) params.set("country", loc.country);

    try {
      const [aqiRes, planRes] = await Promise.all([
        fetch(`/api/aqi?${params.toString()}`, { signal: controller.signal }),
        fetch(`/api/plan?${params.toString()}`, { signal: controller.signal }),
      ]);

      if (aqiRes.ok) {
        const nextAqi = (await aqiRes.json()) as LiveAqiPayload;
        setAqi(nextAqi);
      } else {
        setAqiError("Couldn't refresh live air quality readings right now.");
      }

      if (planRes.ok) {
        const nextPlan = (await planRes.json()) as { items: DailyPlanItem[] };
        setPlanItems(nextPlan.items);
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setAqiError("Network issue while fetching live air readings.");
    } finally {
      if (refreshAbortRef.current === controller) {
        setLoadingAqi(false);
        setLoadingPlan(false);
      }
    }
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      void refreshForLocation(activeLocation);
    }, AUTO_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [activeLocation, refreshForLocation]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/locations?q=${encodeURIComponent(searchQuery.trim())}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as { results: GeoLocation[] };
          setSearchResults(data.results ?? []);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      } finally {
        setSearching(false);
      }
    }, 280);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const handleChooseLocation = async (
    loc: GeoLocation,
    saveToHistory = false
  ) => {
    setPickerOpen(false);
    setSearchQuery("");
    setSearchResults([]);
    setGeoError(null);
    setActiveLocation(loc);

    if (saveToHistory) {
      try {
        const res = await fetch("/api/locations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: loc.name,
            country: loc.country,
            admin1: loc.admin1,
            lat: loc.lat,
            lon: loc.lon,
            isDefault: false,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { locations: GeoLocation[] };
          setSavedLocations(data.locations);
        }
      } catch {
        // non-fatal
      }
    }

    await refreshForLocation(loc);
  };

  const handleUseGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError(
        "Browser geolocation is not available. Please search for your city below."
      );
      return;
    }
    setGeoError("Requesting browser location permission...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setGeoError(null);
        await handleChooseLocation(
          {
            name: "Current Location",
            lat: Number(pos.coords.latitude.toFixed(4)),
            lon: Number(pos.coords.longitude.toFixed(4)),
          },
          false
        );
      },
      () => {
        setGeoError(
          `Location access was denied or unavailable. Keeping ${activeLocation.name} selected — search a city above to switch.`
        );
      },
      { timeout: 8000 }
    );
  };

  const handleTogglePlan = async (actionId: string, nextCompleted: boolean) => {
    setPlanItems((prev) =>
      prev.map((item) =>
        item.id === actionId ? { ...item, completed: nextCompleted } : item
      )
    );

    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actionId, completed: nextCompleted }),
      });
      if (!res.ok) throw new Error("Plan update failed");
    } catch {
      setPlanItems((prev) =>
        prev.map((item) =>
          item.id === actionId ? { ...item, completed: !nextCompleted } : item
        )
      );
    }
  };

  // Optimistic profile update with rollback
  const handleSaveProfile = async (
    patch: Partial<Omit<HouseholdProfile, "userId" | "updatedAt">>
  ) => {
    const previous = profile;
    setProfile((prev) => ({ ...prev, ...patch }));
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error("Profile save failed");
      const data = (await res.json()) as { profile: HouseholdProfile };
      setProfile(data.profile);
      await refreshForLocation(activeLocation);
    } catch {
      setProfile(previous);
    }
  };

  const handleRemoveLocation = async (id: string) => {
    const previous = savedLocations;
    setSavedLocations((cur) => cur.filter((l) => l.id !== id));
    try {
      const res = await fetch(`/api/locations?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Remove location failed");
      const data = (await res.json()) as { locations: GeoLocation[] };
      setSavedLocations(data.locations);
    } catch {
      setSavedLocations(previous);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--vayu-bg)] text-[var(--vayu-text)]">
      {/* Strict single-row Google Fit header */}
      <header className="sticky top-0 z-30 border-b border-[var(--vayu-border)] bg-[var(--vayu-bg)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <VayuDostLogo size={36} />
            <div className="min-w-0">
              <span className="block truncate text-base font-bold tracking-tight text-[var(--vayu-text)] sm:text-lg">
                VayuDost
              </span>
              <p className="hidden truncate text-xs text-[var(--vayu-text-secondary)] sm:block">
                {greeting} {todayLabel ? `· ${todayLabel}` : ""}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Ambient Soundscape Pill */}
            <AmbientAudioPlayer />

            {/* Compact 3-mode Theme Toggle on desktop & single-tap toggle on mobile */}
            <div className="md:hidden">
              <MobileThemeButton />
            </div>
            <div className="hidden md:block">
              <ThemeToggle compact />
            </div>

            {/* Location Selector */}
            <div ref={pickerRef} className="relative">
              <button
                type="button"
                onClick={() => setPickerOpen((prev) => !prev)}
                aria-expanded={pickerOpen}
                aria-label="Choose city or location"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--vayu-border)] bg-[var(--vayu-surface)] px-3 py-1.5 text-xs font-medium text-[var(--vayu-text)] shadow-2xs transition hover:border-[#287A55] active:scale-[0.98] sm:px-3.5 sm:py-2 sm:text-sm"
              >
                <span className="max-w-[96px] truncate sm:max-w-[160px]">
                  {activeLocation.name}
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--vayu-text-secondary)]" />
              </button>

              {pickerOpen && (
                <div
                  role="dialog"
                  aria-label="Location switcher"
                  className="vayu-card absolute right-0 mt-2 w-72 p-4 shadow-2xl sm:w-80"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--vayu-text)]">
                      Switch location
                    </span>
                    <button
                      type="button"
                      onClick={() => setPickerOpen(false)}
                      aria-label="Close location menu"
                      className="rounded-full p-1 text-[var(--vayu-text-secondary)] hover:bg-[var(--vayu-surface-muted)]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--vayu-text-secondary)]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search city or neighbourhood..."
                      className="w-full rounded-full border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] py-2 pl-9 pr-3 text-sm text-[var(--vayu-text)] placeholder:text-[var(--vayu-text-secondary)] focus:border-[#287A55] focus:bg-[var(--vayu-surface)] focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleUseGps}
                    className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--vayu-mint)] px-3 py-2 text-xs font-semibold text-[#1E6042] transition hover:opacity-90 active:scale-[0.98] dark:text-[#6EE7B7]"
                  >
                    <LocateFixed className="h-3.5 w-3.5" />
                    Use current GPS location
                  </button>

                  {geoError && (
                    <p
                      role="alert"
                      className="mt-2 rounded-xl bg-[var(--vayu-orange)] px-3 py-2 text-[11px] font-medium text-[#7C3A06] dark:text-amber-200"
                    >
                      {geoError}
                    </p>
                  )}

                  {searching && (
                    <p className="mt-3 text-center text-xs text-[var(--vayu-text-secondary)]">
                      Searching...
                    </p>
                  )}

                  {searchResults.length > 0 && (
                    <ul className="mt-3 max-h-44 space-y-1 overflow-y-auto border-t border-[var(--vayu-border)] pt-2">
                      {searchResults.map((res) => (
                        <li key={`${res.lat}-${res.lon}-${res.name}`}>
                          <button
                            type="button"
                            onClick={() => void handleChooseLocation(res, true)}
                            className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition hover:bg-[var(--vayu-mint)]"
                          >
                            <span className="font-medium text-[var(--vayu-text)]">
                              {res.name}
                            </span>
                            <span className="text-[11px] text-[var(--vayu-text-secondary)]">
                              {[res.admin1, res.country]
                                .filter(Boolean)
                                .join(", ")}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {searchResults.length === 0 && savedLocations.length > 0 && (
                    <div className="mt-3 border-t border-[var(--vayu-border)] pt-2.5">
                      <p className="mb-1.5 text-[11px] font-medium text-[var(--vayu-text-secondary)]">
                        Saved places
                      </p>
                      <div className="space-y-1">
                        {savedLocations.map((loc) => (
                          <button
                            key={loc.id ?? `${loc.lat}-${loc.lon}`}
                            type="button"
                            onClick={() =>
                              void handleChooseLocation(loc, false)
                            }
                            className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs text-[var(--vayu-text)] hover:bg-[var(--vayu-surface-muted)]"
                          >
                            <span className="font-medium">{loc.name}</span>
                            {loc.isDefault && (
                              <span className="rounded-full bg-[var(--vayu-mint)] px-2 py-0.5 text-[10px] font-semibold text-[#1E6042] dark:text-[#6EE7B7]">
                                Home
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void refreshForLocation(activeLocation)}
              aria-label="Refresh air quality readings"
              title="Refresh readings"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--vayu-border)] bg-[var(--vayu-surface)] text-[var(--vayu-text-secondary)] transition hover:border-[#287A55] hover:text-[#287A55] active:scale-[0.95] sm:h-9 sm:w-9"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${
                  loadingAqi ? "animate-spin" : ""
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("family")}
              aria-label="Household profile"
              title="Household profile"
              className={`flex h-8 w-8 items-center justify-center rounded-full border transition active:scale-[0.95] sm:h-9 sm:w-9 ${
                activeTab === "family"
                  ? "border-[#287A55] bg-[#287A55] text-white"
                  : "border-[var(--vayu-border)] bg-[var(--vayu-mint)] text-[#1E6042] hover:border-[#287A55] dark:text-[#6EE7B7]"
              }`}
            >
              <User className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>
        </div>

        {/* Clean Pill Navigation */}
        <nav
          aria-label="Primary sections"
          className="mx-auto flex max-w-5xl items-center gap-1.5 overflow-x-auto px-4 pb-3 sm:gap-2 sm:px-6"
        >
          {(
            [
              { id: "home", label: "Home" },
              { id: "explorer", label: "Explorer" },
              { id: "community", label: "Community" },
              { id: "indoor", label: "Indoor Toolkit" },
              { id: "plan", label: "Today's Plan" },
              { id: "family", label: "Family Profile" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:scale-[0.98] sm:px-4 sm:text-sm ${
                activeTab === tab.id
                  ? "bg-[#287A55] text-white shadow-2xs"
                  : "bg-[var(--vayu-surface)] text-[var(--vayu-text-secondary)] hover:bg-[var(--vayu-mint)] hover:text-[#1E6042] dark:hover:text-[#6EE7B7]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <AnimatePresence mode="wait">
          {activeTab === "home" && (
            <motion.div
              key="tab-home"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              <FamilyOnboardingBanner
                profile={profile}
                onComplete={handleSaveProfile}
              />
              <AqiCenterpieceCard
                aqi={aqi}
                profile={profile}
                loading={loadingAqi}
                error={aqiError}
                onRetry={() => void refreshForLocation(activeLocation)}
              />
              <SupportingCards
                aqi={aqi}
                profile={profile}
                loading={loadingAqi}
              />
              <TodaysPlanSection
                items={planItems}
                onToggle={handleTogglePlan}
                loading={loadingPlan}
              />
            </motion.div>
          )}

          {activeTab === "explorer" && (
            <AqiExplorerView
              key="tab-explorer"
              activeLocation={activeLocation}
              aqi={aqi}
              savedLocations={savedLocations}
              onSelectLocation={handleChooseLocation}
            />
          )}

          {activeTab === "community" && (
            <CommunityView
              key={`tab-community-${activeLocation.name}`}
              cityName={activeLocation.name}
            />
          )}

          {activeTab === "indoor" && (
            <IndoorToolkitView
              key="tab-indoor"
              aqi={aqi}
              profile={profile}
            />
          )}

          {activeTab === "plan" && (
            <motion.div
              key="tab-plan"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              <ChoiceImpactSimulator aqi={aqi} profile={profile} />
              <TodaysPlanSection
                items={planItems}
                onToggle={handleTogglePlan}
                loading={loadingPlan}
              />
            </motion.div>
          )}

          {activeTab === "family" && (
            <motion.div
              key="tab-family"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
            >
              <FamilyProfilePanel
                profile={profile}
                savedLocations={savedLocations}
                onSaveProfile={handleSaveProfile}
                onSelectLocation={(loc) => {
                  setActiveTab("home");
                  void handleChooseLocation(loc, false);
                }}
                onRemoveLocation={handleRemoveLocation}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="mt-10 border-t border-[var(--vayu-border)] bg-[var(--vayu-surface)]/70">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-3 px-4 py-6 text-xs text-[var(--vayu-text-secondary)] sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2.5">
            <VayuDostLogo size={28} />
            <div>
              <span className="font-semibold text-[var(--vayu-text)]">
                VayuDost
              </span>{" "}
              · Your friendly companion for cleaner air.
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#287A55] dark:text-[#6EE7B7]" />
              Indian CPCB NAQI · Auto-refreshes every 5m · General wellness
              guidance
            </span>
          </div>
        </div>
      </footer>

      {/* Persistent Bottom-Right Vayu AI Assistant */}
      <VayuFloatingChat activeLocation={activeLocation} aqi={aqi} />
    </div>
  );
}
