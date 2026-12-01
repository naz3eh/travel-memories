"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import demoSeed from "@/lib/demo-passports.json";
import type {
  JourneyLeg,
  Memory,
  Profile,
  Stamp,
  TravellerPassportData,
  VisitedCountry,
} from "@/lib/types";

const STORAGE_KEY = "tm_user_passports_v1";
const DEMO_PROFILES = demoSeed as unknown as Record<string, TravellerPassportData>;
const DEMO_SAM_DATA = DEMO_PROFILES.demo;
const ACTIVE_USER_KEY = "tm_active_username_v1";
import { THEME_KEY, resolveTimeTheme } from "@/lib/time-theme";

interface PassportContextValue {
  ready: boolean;
  activeUsername: string | null;
  activePassport: TravellerPassportData | null;
  allProfiles: Record<string, TravellerPassportData>;
  themeMode: "day" | "night";
  storageError: string | null;
  clearStorageError: () => void;
  setThemeMode: (mode: "day" | "night") => void;
  toggleTheme: () => void;
  getPassport: (username: string) => TravellerPassportData | null;
  createOrUpdateUserPassport: (profile: Partial<Profile> & { username: string; displayName: string }) => TravellerPassportData | null;
  setActiveUsername: (username: string | null) => void;
  toggleVisitedCountry: (username: string, countryCode: string, year?: number) => void;
  addVisitedCountries: (username: string, countries: readonly { code: string; year: number }[]) => boolean;
  addStamp: (username: string, stamp: Omit<Stamp, "id">) => Stamp | null;
  addMemory: (username: string, memory: Omit<Memory, "id" | "serialNumber">) => Memory;
  addFlightLegs: (username: string, legs: JourneyLeg[], updates?: ReadonlyMap<JourneyLeg, JourneyLeg>) => boolean;
  updateProfileSettings: (username: string, patch: Partial<Profile>) => void;
  toggleItemHidden: (username: string, kind: "stamp" | "memory" | "leg", id: string) => void;
}

const PassportContext = createContext<PassportContextValue | null>(null);

export function PassportProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [userPassports, setUserPassports] = useState<Record<string, TravellerPassportData>>({});
  const [activeUsername, setActiveUsernameState] = useState<string | null>(null);
  const [themeMode, setThemeModeState] = useState<"day" | "night">("day");
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    const hydrate = () => {
      let savedTheme: string | null = null;
      try { savedTheme = window.localStorage.getItem(THEME_KEY); } catch { /* Local time still works without storage. */ }
      const initialTheme = resolveTimeTheme(savedTheme, new Date().getHours());
      setThemeModeState(initialTheme);
      document.documentElement.dataset.theme = initialTheme;
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Record<string, TravellerPassportData>;
          setUserPassports(parsed);
        } else {
          setUserPassports({});
        }
        const active = window.localStorage.getItem(ACTIVE_USER_KEY);
        setActiveUsernameState(active || null);
      } catch {
        // Ignore storage read errors in private browsing
      } finally {
        setReady(true);
      }
    };

    hydrate();
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === ACTIVE_USER_KEY || e.key === THEME_KEY || e.key === null) {
        hydrate();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const persistPassports = (key: string, nextPassport: TravellerPassportData, reportError = true): boolean => {
    let latestStored: Record<string, TravellerPassportData> = userPassports;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        latestStored = JSON.parse(raw) as Record<string, TravellerPassportData>;
      }
    } catch {
      // Fall back to in-memory state
    }

    const merged = { ...latestStored, [key]: nextPassport };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      setUserPassports(merged);
      setStorageError(null);
      return true;
    } catch {
      if (reportError) {
        setStorageError(
          "Browser storage is full, so this photo or edit couldn't be saved. Try a smaller image.",
        );
      }
      return false;
    }
  };

  const setActiveUsername = (username: string | null) => {
    const clean = username ? username.toLowerCase().replace(/^@/, "") : null;
    setActiveUsernameState(clean);
    try {
      if (clean) window.localStorage.setItem(ACTIVE_USER_KEY, clean);
      else window.localStorage.removeItem(ACTIVE_USER_KEY);
    } catch {
      // ignore
    }
  };

  const setThemeMode = (mode: "day" | "night") => {
    setThemeModeState(mode);
    document.documentElement.dataset.theme = mode;
    try {
      window.localStorage.setItem(THEME_KEY, mode);
    } catch {
      // ignore
    }
  };

  const toggleTheme = () => setThemeMode(themeMode === "day" ? "night" : "day");

  const allProfiles = useMemo<Record<string, TravellerPassportData>>(
    () => ({
      ...DEMO_PROFILES,
      ...userPassports,
    }),
    [userPassports],
  );

  const getPassport = (username: string): TravellerPassportData | null => {
    const key = username.toLowerCase().replace(/^@/, "");
    return Object.hasOwn(allProfiles, key) ? allProfiles[key] : null;
  };

  const ensureMutable = (username: string): TravellerPassportData => {
    const key = username.toLowerCase().replace(/^@/, "");
    const existing = getPassport(key);
    if (existing) return existing;
    return {
      ...DEMO_SAM_DATA,
      profile: {
        ...DEMO_SAM_DATA.profile,
        id: `user-${key}`,
        username: key,
        displayName: key,
      },
      visitedCountries: [],
      stamps: [],
      memories: [],
      legs: [],
      landBorders: [],
    };
  };

  const createOrUpdateUserPassport = (
    patch: Partial<Profile> & { username: string; displayName: string },
  ): TravellerPassportData | null => {
    const key = patch.username.toLowerCase().replace(/[^a-z0-9_]/g, "") || "traveller";
    const base = Object.hasOwn(userPassports, key) ? userPassports[key] : undefined;
    const homeCode = (patch.homeCountryCode || base?.profile.homeCountryCode || "IN").toUpperCase();

    const nextProfile: Profile = {
      id: base?.profile.id || `user-${key}`,
      username: key,
      displayName: patch.displayName.trim() || key,
      homeCountryCode: homeCode,
      bio: patch.bio ?? base?.profile.bio ?? "Collecting real ink before the e-gates win.",
      coverColor: patch.coverColor ?? base?.profile.coverColor ?? "navy",
      visibility: patch.visibility ?? base?.profile.visibility ?? "public",
      countTerritories: patch.countTerritories ?? base?.profile.countTerritories ?? false,
      hideExactDates: patch.hideExactDates ?? base?.profile.hideExactDates ?? false,
      leaderboardOptIn: patch.leaderboardOptIn ?? base?.profile.leaderboardOptIn ?? true,
      preferredAlbumView: patch.preferredAlbumView ?? base?.profile.preferredAlbumView ?? "passport",
      themeMode: patch.themeMode ?? base?.profile.themeMode ?? themeMode,
    };

    const existingCountries = base?.visitedCountries ?? [];
    const hasHome = existingCountries.some((c) => c.countryCode.toUpperCase() === homeCode);
    const visitedCountries: VisitedCountry[] = hasHome
      ? existingCountries
      : [{ countryCode: homeCode, status: "visited", visitYear: new Date().getFullYear() }, ...existingCountries];

    const nextPassport: TravellerPassportData = {
      profile: nextProfile,
      visitedCountries,
      stamps: base?.stamps ?? [],
      memories: base?.memories ?? [],
      legs: base?.legs ?? [],
      landBorders: base?.landBorders ?? [],
    };

    if (!persistPassports(key, nextPassport)) return null;
    setActiveUsername(key);
    return nextPassport;
  };

  const toggleVisitedCountry = (username: string, countryCode: string, year?: number) => {
    const key = username.toLowerCase().replace(/^@/, "");
    const target = ensureMutable(key);
    const code = countryCode.toUpperCase();
    const exists = target.visitedCountries.some((c) => c.countryCode.toUpperCase() === code);

    if (!exists) {
      addVisitedCountries(username, [{ code, year: year ?? new Date().getFullYear() }]);
      return;
    }
    persistPassports(key, {
      ...target,
      visitedCountries: target.visitedCountries.filter((c) => c.countryCode.toUpperCase() !== code),
      stamps: target.stamps.filter(
        (s) => !(s.countryCode.toUpperCase() === code && s.kind === "generated"),
      ),
    });
  };

  const addVisitedCountries: PassportContextValue["addVisitedCountries"] = (username, countries) => {
    const key = username.toLowerCase().replace(/^@/, "");
    const target = ensureMutable(key);
    const visitedCountries = [...target.visitedCountries];
    const stamps = [...target.stamps];
    const existing = new Set(visitedCountries.map((country) => country.countryCode.toUpperCase()));
    const stamped = new Set(stamps.map((stamp) => stamp.countryCode.toUpperCase()));
    for (const country of countries) {
      const code = country.code.toUpperCase();
      if (existing.has(code)) continue;
      existing.add(code);
      visitedCountries.push({ countryCode: code, status: "visited", visitYear: country.year });
      if (!stamped.has(code)) {
        stamps.push({
          id: `st-${code.toLowerCase()}-${Date.now()}`,
          countryCode: code,
          kind: "generated",
          direction: "entry",
          portOfEntry: code,
          yearOnly: country.year,
        });
      }
    }
    return visitedCountries.length === target.visitedCountries.length ||
      persistPassports(key, { ...target, visitedCountries, stamps });
  };

  const addStamp = (username: string, stamp: Omit<Stamp, "id">): Stamp | null => {
    const key = username.toLowerCase().replace(/^@/, "");
    const target = ensureMutable(key);
    const code = stamp.countryCode.toUpperCase();
    const created: Stamp = {
      ...stamp,
      countryCode: code,
      id: `st-${code.toLowerCase()}-${Date.now()}`,
    };

    const hasCountry = target.visitedCountries.some((c) => c.countryCode.toUpperCase() === code);
    const nextCountries = hasCountry
      ? target.visitedCountries
      : [
          ...target.visitedCountries,
          {
            countryCode: code,
            status: "visited" as const,
            visitYear: stamp.yearOnly ?? new Date().getFullYear(),
          },
        ];

    const saved = persistPassports(key, {
      ...target,
      visitedCountries: nextCountries,
      stamps: [created, ...target.stamps],
    }, false);
    return saved ? created : null;
  };

  const addMemory = (username: string, memory: Omit<Memory, "id" | "serialNumber">): Memory => {
    const key = username.toLowerCase().replace(/^@/, "");
    const target = ensureMutable(key);
    const maxSerial = target.memories.reduce((max, m) => Math.max(max, m.serialNumber), 0);
    const created: Memory = {
      ...memory,
      id: `mem-${Date.now()}`,
      serialNumber: maxSerial + 1,
    };

    persistPassports(key, {
      ...target,
      memories: [created, ...target.memories],
    });
    return created;
  };

  const addFlightLegs = (username: string, legs: JourneyLeg[], updates?: ReadonlyMap<JourneyLeg, JourneyLeg>) => {
    const key = username.toLowerCase().replace(/^@/, "");
    const target = ensureMutable(key);
    return persistPassports(key, {
      ...target,
      legs: [...legs, ...target.legs.map((leg) => updates?.get(leg) ?? leg)],
    });
  };

  const updateProfileSettings = (username: string, patch: Partial<Profile>) => {
    const key = username.toLowerCase().replace(/^@/, "");
    const target = ensureMutable(key);
    persistPassports(key, {
      ...target,
      profile: { ...target.profile, ...patch },
    });
  };

  const toggleItemHidden = (username: string, kind: "stamp" | "memory" | "leg", id: string) => {
    const key = username.toLowerCase().replace(/^@/, "");
    const target = ensureMutable(key);
    const next = { ...target };
    if (kind === "stamp") {
      next.stamps = target.stamps.map((s) => (s.id === id ? { ...s, isHidden: !s.isHidden } : s));
    } else if (kind === "memory") {
      next.memories = target.memories.map((m) => (m.id === id ? { ...m, isHidden: !m.isHidden } : m));
    } else {
      next.legs = target.legs.map((l) => (l.id === id ? { ...l, isHidden: !l.isHidden } : l));
    }
    persistPassports(key, next);
  };

  const activePassport = activeUsername ? getPassport(activeUsername) : null;

  return (
    <PassportContext.Provider
      value={{
        ready,
        activeUsername,
        activePassport,
        allProfiles,
        themeMode,
        storageError,
        clearStorageError: () => setStorageError(null),
        setThemeMode,
        toggleTheme,
        getPassport,
        createOrUpdateUserPassport,
        setActiveUsername,
        toggleVisitedCountry,
        addVisitedCountries,
        addStamp,
        addMemory,
        addFlightLegs,
        updateProfileSettings,
        toggleItemHidden,
      }}
    >
      {children}
      {storageError ? (
        <div
          role="alert"
          className="fixed bottom-4 right-4 z-50 flex max-w-md items-center gap-3 rounded-2xl border border-[var(--coral)] bg-[var(--paper)] px-4 py-3 text-xs text-[var(--ink)] shadow-xl"
        >
          <span>{storageError}</span>
          <button
            type="button"
            onClick={() => setStorageError(null)}
            className="font-mono-code shrink-0 uppercase text-[var(--coral)] hover:underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}
    </PassportContext.Provider>
  );
}

export function usePassports() {
  const ctx = useContext(PassportContext);
  if (!ctx) throw new Error("usePassports must be used inside PassportProvider");
  return ctx;
}
