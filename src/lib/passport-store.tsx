"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { DEMO_PROFILES, DEMO_SAM_DATA } from "@/lib/demo-data";
import type {
  JourneyLeg,
  Memory,
  Profile,
  Stamp,
  TravellerPassportData,
  VisitedCountry,
} from "@/lib/types";

const STORAGE_KEY = "tm_user_passports_v1";
const ACTIVE_USER_KEY = "tm_active_username_v1";
const THEME_KEY = "tm_theme_mode_v1";

interface PassportContextValue {
  activeUsername: string | null;
  activePassport: TravellerPassportData | null;
  allProfiles: Record<string, TravellerPassportData>;
  themeMode: "day" | "night";
  setThemeMode: (mode: "day" | "night") => void;
  toggleTheme: () => void;
  getPassport: (username: string) => TravellerPassportData | null;
  createOrUpdateUserPassport: (profile: Partial<Profile> & { username: string; displayName: string }) => TravellerPassportData;
  setActiveUsername: (username: string | null) => void;
  toggleVisitedCountry: (username: string, countryCode: string, year?: number) => void;
  addStamp: (username: string, stamp: Omit<Stamp, "id">) => Stamp;
  addMemory: (username: string, memory: Omit<Memory, "id" | "serialNumber">) => Memory;
  addFlightLegs: (username: string, legs: JourneyLeg[]) => void;
  updateProfileSettings: (username: string, patch: Partial<Profile>) => void;
  toggleItemHidden: (username: string, kind: "stamp" | "memory" | "leg", id: string) => void;
}

const PassportContext = createContext<PassportContextValue | null>(null);

export function PassportProvider({ children }: { children: React.ReactNode }) {
  const [userPassports, setUserPassports] = useState<Record<string, TravellerPassportData>>({});
  const [activeUsername, setActiveUsernameState] = useState<string | null>(null);
  const [themeMode, setThemeModeState] = useState<"day" | "night">("day");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, TravellerPassportData>;
        setUserPassports(parsed);
      }
      const active = window.localStorage.getItem(ACTIVE_USER_KEY);
      if (active) setActiveUsernameState(active);
      const savedTheme = window.localStorage.getItem(THEME_KEY);
      if (savedTheme === "night" || savedTheme === "day") {
        setThemeModeState(savedTheme);
        document.documentElement.dataset.theme = savedTheme;
      }
    } catch {
      // Ignore storage errors in private browsing
    }
  }, []);

  const persistPassports = (next: Record<string, TravellerPassportData>) => {
    setUserPassports(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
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
    return allProfiles[key] ?? null;
  };

  const ensureMutable = (username: string): TravellerPassportData => {
    const key = username.toLowerCase().replace(/^@/, "");
    const existing = userPassports[key] ?? DEMO_PROFILES[key];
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
  ): TravellerPassportData => {
    const key = patch.username.toLowerCase().replace(/[^a-z0-9_]/g, "") || "traveller";
    const base = userPassports[key];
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

    persistPassports({ ...userPassports, [key]: nextPassport });
    setActiveUsername(key);
    return nextPassport;
  };

  const toggleVisitedCountry = (username: string, countryCode: string, year?: number) => {
    const key = username.toLowerCase().replace(/^@/, "");
    const target = ensureMutable(key);
    const code = countryCode.toUpperCase();
    const exists = target.visitedCountries.some((c) => c.countryCode.toUpperCase() === code);

    const nextCountries = exists
      ? target.visitedCountries.filter((c) => c.countryCode.toUpperCase() !== code)
      : [
          ...target.visitedCountries,
          { countryCode: code, status: "visited" as const, visitYear: year ?? new Date().getFullYear() },
        ];

    let nextStamps = target.stamps;
    if (!exists && !target.stamps.some((s) => s.countryCode.toUpperCase() === code)) {
      nextStamps = [
        ...target.stamps,
        {
          id: `st-${code.toLowerCase()}-${Date.now()}`,
          countryCode: code,
          kind: "generated",
          direction: "entry",
          portOfEntry: code,
          yearOnly: year ?? new Date().getFullYear(),
        },
      ];
    }

    persistPassports({
      ...userPassports,
      [key]: { ...target, visitedCountries: nextCountries, stamps: nextStamps },
    });
  };

  const addStamp = (username: string, stamp: Omit<Stamp, "id">): Stamp => {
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

    persistPassports({
      ...userPassports,
      [key]: {
        ...target,
        visitedCountries: nextCountries,
        stamps: [created, ...target.stamps],
      },
    });
    return created;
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

    persistPassports({
      ...userPassports,
      [key]: {
        ...target,
        memories: [created, ...target.memories],
      },
    });
    return created;
  };

  const addFlightLegs = (username: string, legs: JourneyLeg[]) => {
    const key = username.toLowerCase().replace(/^@/, "");
    const target = ensureMutable(key);
    persistPassports({
      ...userPassports,
      [key]: {
        ...target,
        legs: [...legs, ...target.legs],
      },
    });
  };

  const updateProfileSettings = (username: string, patch: Partial<Profile>) => {
    const key = username.toLowerCase().replace(/^@/, "");
    const target = ensureMutable(key);
    persistPassports({
      ...userPassports,
      [key]: {
        ...target,
        profile: { ...target.profile, ...patch },
      },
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
    persistPassports({ ...userPassports, [key]: next });
  };

  const activePassport = activeUsername ? getPassport(activeUsername) : null;

  return (
    <PassportContext.Provider
      value={{
        activeUsername,
        activePassport,
        allProfiles,
        themeMode,
        setThemeMode,
        toggleTheme,
        getPassport,
        createOrUpdateUserPassport,
        setActiveUsername,
        toggleVisitedCountry,
        addStamp,
        addMemory,
        addFlightLegs,
        updateProfileSettings,
        toggleItemHidden,
      }}
    >
      {children}
    </PassportContext.Provider>
  );
}

export function usePassports() {
  const ctx = useContext(PassportContext);
  if (!ctx) throw new Error("usePassports must be used inside PassportProvider");
  return ctx;
}
