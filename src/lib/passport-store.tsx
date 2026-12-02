"use client";

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import demoSeed from "@/lib/demo-passports.json";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { createMemoryId } from "@/lib/memory-identity";
import { databaseGeneratedStampId, databaseSafeLegId } from "@/lib/flight-leg-id";
import {
  ACTIVE_USER_KEY, isAccountPassportHandle, loadPassportSetup, prepareLocalPassport, STORAGE_KEY,
} from "@/lib/supabase/local-passport";
import { savePassportChanges } from "@/lib/supabase/passports";
import { resetStoredCardSession } from "@/lib/stored-share-cards";
import { googleProfileDefaults } from "@/lib/onboarding-defaults";
import type {
  JourneyLeg,
  Memory,
  Profile,
  Stamp,
  TravellerPassportData,
  VisitedCountry,
} from "@/lib/types";

const DEMO_PROFILES = demoSeed as unknown as Record<string, TravellerPassportData>;
const DEMO_SAM_DATA = DEMO_PROFILES.demo;
import { THEME_KEY, resolveTimeTheme, type TimeTheme } from "@/lib/time-theme";

function readPreferredTheme(): TimeTheme {
  let saved: string | null = null;
  try { saved = window.localStorage.getItem(THEME_KEY); } catch { /* Local time still works without storage. */ }
  return resolveTimeTheme(saved, new Date().getHours());
}

interface PassportContextValue {
  ready: boolean;
  accountEnabled: boolean;
  signedIn: boolean;
  accountLoadFailed: boolean;
  activeUsername: string | null;
  activePassport: TravellerPassportData | null;
  allProfiles: Record<string, TravellerPassportData>;
  themeMode: "day" | "night";
  storageError: string | null;
  clearStorageError: () => void;
  setThemeMode: (mode: "day" | "night") => void;
  toggleTheme: () => void;
  getPassport: (username: string) => TravellerPassportData | null;
  localPassportHandle: string | null;
  dismissLocalPassport: () => void;
  importBrowserPassport: (handle: string) => Promise<TravellerPassportData | null>;
  createOrUpdateUserPassport: (profile: Partial<Profile> & { username: string; displayName: string }, setup?: {
    visitedCountries: readonly VisitedCountry[]; legs?: readonly JourneyLeg[]; originalUsername?: string;
  }) => Promise<TravellerPassportData | null>;
  toggleVisitedCountry: (username: string, countryCode: string, year?: number) => Promise<boolean>;
  addVisitedCountries: (username: string, countries: readonly { code: string; year: number }[]) => Promise<boolean>;
  addStamp: (username: string, stamp: Omit<Stamp, "id">) => Promise<Stamp | null>;
  addMemory: (username: string, memory: Omit<Memory, "id" | "serialNumber">) => Promise<Memory | null>;
  deleteStamp: (username: string, stampId: string) => Promise<boolean>;
  deleteMemory: (username: string, memoryId: string) => Promise<boolean>;
  addFlightLegs: (
    username: string,
    legs: JourneyLeg[],
    updates?: ReadonlyMap<JourneyLeg, JourneyLeg>,
    options?: { landedCountries?: readonly { code: string; year: number }[] },
  ) => Promise<boolean>;
  deleteFlightLeg: (username: string, legId: string) => Promise<boolean>;
  updateProfileSettings: (username: string, patch: Partial<Profile>) => Promise<boolean>;
  toggleItemHidden: (username: string, kind: "stamp" | "memory" | "leg", id: string) => Promise<boolean>;
}

const PassportContext = createContext<PassportContextValue | null>(null);

export function PassportProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [userPassports, setUserPassports] = useState<Record<string, TravellerPassportData>>({});
  const [activeUsername, setActiveUsernameState] = useState<string | null>(null);
  const [themeMode, setThemeModeState] = useState<"day" | "night">("day");
  const [storageError, setStorageError] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [accountLoadFailed, setAccountLoadFailed] = useState(false);
  const [localPassport, setLocalPassport] = useState<TravellerPassportData | null>(null);
  const accountEnabled = isSupabaseConfigured();
  const ownerId = useRef<string | null>(null);
  const ownerPassport = useRef<TravellerPassportData | null>(null);
  const pendingWrite = useRef<Promise<unknown>>(Promise.resolve());
  const accountGeneration = useRef(0);
  const manualTheme = useRef<TimeTheme | null>(null);

  useEffect(() => {
    // The profile stores a palette snapshot, not whether it was chosen manually.
    // Only a device preference overrides the viewer's current local time.
    const applyTheme = () => {
      const next = manualTheme.current ?? readPreferredTheme();
      setThemeModeState(next);
      document.documentElement.dataset.theme = next;
    };
    const client = createClient();
    if (client) {
      applyTheme();
      const onThemeStorage = (event: StorageEvent) => {
        if (event.key === THEME_KEY || event.key === null) {
          manualTheme.current = null;
          applyTheme();
        }
      };
      window.addEventListener("storage", onThemeStorage);
      let active = true;
      let initialized = false;
      const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
        const nextId = session?.user.id ?? null;
        if (initialized && ownerId.current === nextId) return;
        const accountChanged = initialized && ownerId.current !== nextId;
        initialized = true;
        const generation = ++accountGeneration.current;
        resetStoredCardSession();
        if (accountChanged) router.refresh();
        ownerId.current = nextId;
        ownerPassport.current = null;
        pendingWrite.current = Promise.resolve();
        setUserPassports({});
        setActiveUsernameState(null);
        setAccountLoadFailed(false);
        setLocalPassport(null);
        setStorageError(null);
        applyTheme();
        setSignedIn(Boolean(nextId));
        setReady(!nextId);
        if (!nextId) return;

        const current = () => active && generation === accountGeneration.current;
        window.setTimeout(async () => {
          if (!current()) return;
          try {
            const { existing: passport, local } = await loadPassportSetup(client, nextId, () => window.localStorage, current);
            if (!current()) return;
            setLocalPassport(local);
            if (!passport) return;
            // Owner display only: never add auth metadata to anonymous RPCs.
            passport.profile.avatarUrl = session ? googleProfileDefaults(session.user).avatarUrl : undefined;
            ownerPassport.current = passport;
            setUserPassports({ [passport.profile.username]: passport });
            setActiveUsernameState(passport.profile.username);
            applyTheme();
          } catch {
            if (current()) setAccountLoadFailed(true);
          } finally {
            if (current()) setReady(true);
          }
        });
      });
      return () => {
        active = false;
        ++accountGeneration.current;
        subscription.unsubscribe();
        window.removeEventListener("storage", onThemeStorage);
      };
    }
    const hydrate = () => {
      applyTheme();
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
      if (e.key === THEME_KEY || e.key === null) manualTheme.current = null;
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

    const nextKey = nextPassport.profile.username;
    if (nextKey !== key && Object.hasOwn(latestStored, nextKey)) {
      if (reportError) setStorageError("That handle belongs to another browser passport. Choose a different handle.");
      return false;
    }
    const merged = { ...latestStored, [nextKey]: nextPassport };
    if (nextKey !== key) delete merged[key];
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      setUserPassports(merged);
      if (nextKey !== key) {
        setActiveUsernameState(nextKey);
        try { window.localStorage.setItem(ACTIVE_USER_KEY, nextKey); } catch { /* Passport itself is saved. */ }
      }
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
    if (accountEnabled) return;
    try {
      if (clean) window.localStorage.setItem(ACTIVE_USER_KEY, clean);
      else window.localStorage.removeItem(ACTIVE_USER_KEY);
    } catch {
      // ignore
    }
  };

  const setThemeMode = (mode: "day" | "night") => {
    manualTheme.current = mode;
    setThemeModeState(mode);
    document.documentElement.dataset.theme = mode;
    try {
      window.localStorage.setItem(THEME_KEY, mode);
    } catch {
      // ignore
    }
    // Palette switching is local-only, including for signed-in owners.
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

  const mutatePassport = <T,>(
    key: string,
    change: (previous: TravellerPassportData | undefined, userId?: string) =>
      { next: TravellerPassportData; value: T },
    allowCreate = false,
    reportError = true,
  ): Promise<T | null> => {
    if (!accountEnabled) {
      const previous = allowCreate && !Object.hasOwn(userPassports, key) ? undefined : ensureMutable(key);
      const { next, value } = change(previous);
      return Promise.resolve(next === previous || persistPassports(key, next, reportError) ? value : null);
    }

    const client = createClient();
    const id = ownerId.current;
    if (!client || !id || !ready || accountLoadFailed || Object.hasOwn(DEMO_PROFILES, key)) {
      return Promise.resolve(null);
    }
    const generation = accountGeneration.current;
    const current = () => generation === accountGeneration.current;
    const write = pendingWrite.current.then(async () => {
      if (!current()) return null;
      const previous = ownerPassport.current ?? undefined;
      if (previous ? previous.profile.username !== key : !allowCreate) return null;
      try {
        const { next, value } = change(previous, id);
        let saved = next;
        let mediaCleanupFailed = false;
        if (next !== previous) {
          const saveResult = await savePassportChanges(client, id, previous, next);
          mediaCleanupFailed = saveResult.mediaCleanupFailed;
          saved = { ...next, profile: { ...next.profile, shareCardDataVersion: saveResult.shareCardDataVersion } };
          const { scheduleStoredCard, revalidatePublicPages } = await import("./stored-share-cards");
          if (!current()) return null;
          // The write has committed. A cache outage must not invite an upload
          // retry with a new stamp ID. Publication also retries this refresh.
          await revalidatePublicPages().catch(error =>
            console.error("Passport saved; public cache refresh failed", error));
          if (!current()) return null;
          scheduleStoredCard(saved);
        }
        if (!current()) return null;
        ownerPassport.current = saved;
        setUserPassports({ [saved.profile.username]: saved });
        setActiveUsernameState(saved.profile.username);
        setStorageError(mediaCleanupFailed
          ? "Passport item deleted, but private photo cleanup could not be confirmed. Contact support if a photo remains."
          : null);
        return value;
      } catch (error) {
        if (reportError && current()) {
          const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
          setStorageError(code === "23505"
            ? "That passport handle is taken. Pick another one."
            : "We couldn't save to your account. Please try again.");
        }
        return null;
      }
    });
    pendingWrite.current = write;
    return write;
  };

  const dismissLocalPassport = () => {
    setLocalPassport(null);
    setStorageError(null);
  };

  const importBrowserPassport = async (handle: string) => {
    if (!accountEnabled || !localPassport || ownerPassport.current || !isAccountPassportHandle(handle)) return null;
    const imported = await mutatePassport(handle, (previous, userId) => {
      if (previous || !userId) throw new Error("Only a new account can import a local passport.");
      const passport = prepareLocalPassport(localPassport, userId, handle);
      return { next: passport, value: passport };
    }, true);
    if (imported) {
      setLocalPassport(null);
      const nextTheme = manualTheme.current ?? readPreferredTheme();
      setThemeModeState(nextTheme);
      document.documentElement.dataset.theme = nextTheme;
    }
    return imported;
  };

  const createOrUpdateUserPassport = async (
    patch: Partial<Profile> & { username: string; displayName: string },
    setup?: { visitedCountries: readonly VisitedCountry[]; legs?: readonly JourneyLeg[]; originalUsername?: string },
  ): Promise<TravellerPassportData | null> => {
    const nextHandle = patch.username.toLowerCase();
    if (!isAccountPassportHandle(nextHandle)) {
      setStorageError("Choose a handle with 2–30 lowercase letters, numbers or underscores, not an example passport’s handle.");
      return null;
    }
    const key = setup?.originalUsername ?? nextHandle;
    const saved = await mutatePassport(key, (base, userId) => {
      const homeCode = (patch.homeCountryCode || base?.profile.homeCountryCode || "IN").toUpperCase();

      const nextProfile: Profile = {
        id: userId ?? base?.profile.id ?? `user-${key}`,
        username: nextHandle,
        displayName: patch.displayName.trim() || key,
        avatarUrl: patch.avatarUrl ?? base?.profile.avatarUrl,
        homeCountryCode: homeCode,
        bio: patch.bio ?? base?.profile.bio ?? "",
        coverColor: patch.coverColor ?? base?.profile.coverColor ?? "navy",
        visibility: patch.visibility ?? base?.profile.visibility ?? "public",
        countTerritories: patch.countTerritories ?? base?.profile.countTerritories ?? false,
        hideExactDates: patch.hideExactDates ?? base?.profile.hideExactDates ?? false,
        leaderboardOptIn: patch.leaderboardOptIn ?? base?.profile.leaderboardOptIn ?? false,
        leaderboardConsentVersion: patch.leaderboardConsentVersion ?? base?.profile.leaderboardConsentVersion,
        preferredAlbumView: patch.preferredAlbumView ?? base?.profile.preferredAlbumView ?? "passport",
        themeMode: patch.themeMode ?? base?.profile.themeMode ?? themeMode,
      };

      // Home counts only when explicitly selected, just like any other place.
      const visitedCountries = base?.visitedCountries ?? [];

      const chosen = setup ? [...new Map(setup.visitedCountries.map(country => [country.countryCode.toUpperCase(), {
        ...country, countryCode: country.countryCode.toUpperCase(), status: "visited" as const,
      }])).values()] : visitedCountries;
      const selectedCodes = new Set(chosen.map(country => country.countryCode));
      const nextStamps = (base?.stamps ?? []).filter(stamp =>
        !setup || stamp.kind !== "generated" || selectedCodes.has(stamp.countryCode.toUpperCase()));
      if (setup) for (const country of chosen) {
        if (nextStamps.some(stamp => stamp.countryCode.toUpperCase() === country.countryCode)) continue;
        nextStamps.push({
          id: userId ? databaseGeneratedStampId(userId, country.countryCode) : crypto.randomUUID(),
          countryCode: country.countryCode, kind: "generated", direction: "entry",
          portOfEntry: "", yearOnly: country.visitYear,
        });
      }
      const nextLegs = [...(base?.legs ?? [])];
      for (const leg of setup?.legs ?? []) {
        const storedLeg = userId ? { ...leg, id: databaseSafeLegId(userId, leg) } : leg;
        if (!nextLegs.some(existing => existing.id === storedLeg.id)) nextLegs.push(storedLeg);
      }

      const nextPassport: TravellerPassportData = {
        profile: nextProfile,
        visitedCountries: setup ? [
          ...chosen, ...visitedCountries.filter(country => country.status === "transit" && !selectedCodes.has(country.countryCode.toUpperCase())),
        ] : visitedCountries,
        stamps: nextStamps,
        memories: base?.memories ?? [],
        legs: nextLegs,
        landBorders: base?.landBorders ?? [],
      };

      return { next: nextPassport, value: nextPassport };
    }, true);
    if (saved && !accountEnabled) setActiveUsername(saved.profile.username);
    return saved && accountEnabled ? ownerPassport.current : saved;
  };

  const toggleVisitedCountry = async (username: string, countryCode: string, year?: number) => {
    const key = username.toLowerCase().replace(/^@/, "");
    const code = countryCode.toUpperCase();
    return Boolean(await mutatePassport(key, (previous, userId) => {
      const target = previous!;
      if (!target.visitedCountries.some((c) => c.countryCode.toUpperCase() === code)) {
        return { next: withVisitedCountries(target, [{ code, year: year ?? new Date().getFullYear() }], userId), value: true };
      }
      const next = {
        ...target,
        visitedCountries: target.visitedCountries.filter((c) => c.countryCode.toUpperCase() !== code),
        stamps: target.stamps.filter(
          (s) => !(s.countryCode.toUpperCase() === code && s.kind === "generated"),
        ),
      };
      return { next, value: true };
    }));
  };

  const withVisitedCountries = (
    target: TravellerPassportData, countries: readonly { code: string; year: number }[], userId?: string,
  ) => {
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
          id: userId ? databaseGeneratedStampId(userId, code) : `st-${code.toLowerCase()}-${Date.now()}`,
          countryCode: code,
          kind: "generated",
          direction: "entry",
          portOfEntry: code,
          yearOnly: country.year,
        });
      }
    }
    return visitedCountries.length === target.visitedCountries.length ? target : { ...target, visitedCountries, stamps };
  };

  const addVisitedCountries: PassportContextValue["addVisitedCountries"] = async (username, countries) => {
    const key = username.toLowerCase().replace(/^@/, "");
    return Boolean(await mutatePassport(key, (previous, userId) => ({
      next: withVisitedCountries(previous!, countries, userId), value: true,
    })));
  };

  const addStamp = (username: string, stamp: Omit<Stamp, "id">): Promise<Stamp | null> => {
    const key = username.toLowerCase().replace(/^@/, "");
    return mutatePassport(key, (previous, userId) => {
      const target = previous!;
      const code = stamp.countryCode.toUpperCase();
      const created: Stamp = {
        ...stamp,
        countryCode: code,
        id: userId ? crypto.randomUUID() : `st-${code.toLowerCase()}-${Date.now()}`,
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

      const next = {
        ...target,
        visitedCountries: nextCountries,
        stamps: [created, ...target.stamps],
      };
      return { next, value: created };
    }, false, false);
  };

  const addMemory = (username: string, memory: Omit<Memory, "id" | "serialNumber">): Promise<Memory | null> => {
    const key = username.toLowerCase().replace(/^@/, "");
    return mutatePassport(key, (previous, userId) => {
      const target = previous!;
      const maxSerial = target.memories.reduce((max, m) => Math.max(max, m.serialNumber), 0);
      const created: Memory = {
        ...memory,
        id: createMemoryId(),
        serialNumber: maxSerial + 1,
      };

      const next = {
        ...target,
        memories: [created, ...target.memories],
      };
      return { next, value: created };
    });
  };

  const deleteStamp: PassportContextValue["deleteStamp"] = async (username, stampId) => {
    const key = username.toLowerCase().replace(/^@/, "");
    if (!accountEnabled && key !== activeUsername && key !== "demo") return false;
    return Boolean(await mutatePassport(key, (previous) => {
      const target = previous!;
      const stamps = target.stamps.filter((stamp) => stamp.id !== stampId);
      return {
        next: stamps.length === target.stamps.length ? target : { ...target, stamps },
        value: stamps.length !== target.stamps.length,
      };
    }));
  };

  const deleteMemory: PassportContextValue["deleteMemory"] = async (username, memoryId) => {
    const key = username.toLowerCase().replace(/^@/, "");
    if (!accountEnabled && key !== activeUsername && key !== "demo") return false;
    return Boolean(await mutatePassport(key, (previous) => {
      const target = previous!;
      const memories = target.memories.filter((memory) => memory.id !== memoryId);
      return {
        next: memories.length === target.memories.length ? target : { ...target, memories },
        value: memories.length !== target.memories.length,
      };
    }));
  };

  const addFlightLegs: PassportContextValue["addFlightLegs"] = async (username, legs, updates, options) => {
    const key = username.toLowerCase().replace(/^@/, "");
    return Boolean(await mutatePassport(key, (previous, userId) => {
      const target = previous!;
      const added = userId ? legs.map((leg) => ({ ...leg, id: databaseSafeLegId(userId, leg) })) : legs;
      const withFlights = { ...target, legs: [...added, ...target.legs.map((leg) => updates?.get(leg) ?? leg)] };
      const homeCountryCode = withFlights.profile.homeCountryCode.toUpperCase();
      const landedCountries = (options?.landedCountries ?? [])
        .filter(({ code }) => code.toUpperCase() !== homeCountryCode);
      return {
        next: landedCountries.length ? withVisitedCountries(withFlights, landedCountries, userId) : withFlights,
        value: true,
      };
    }));
  };

  const deleteFlightLeg: PassportContextValue["deleteFlightLeg"] = async (username, legId) => {
    const key = username.toLowerCase().replace(/^@/, "");
    return Boolean(await mutatePassport(key, (previous) => {
      const target = previous!;
      if (!target.legs.some((leg) => leg.id === legId && leg.mode === "flight")) {
        return { next: target, value: false };
      }
      return {
        next: { ...target, legs: target.legs.filter((leg) => leg.id !== legId) },
        value: true,
      };
    }));
  };

  const updateProfileSettings = async (username: string, patch: Partial<Profile>) => {
    const key = username.toLowerCase().replace(/^@/, "");
    return Boolean(await mutatePassport(key, (previous) => ({
      next: { ...previous!, profile: { ...previous!.profile, ...patch } }, value: true,
    })));
  };

  const toggleItemHidden = async (username: string, kind: "stamp" | "memory" | "leg", id: string) => {
    const key = username.toLowerCase().replace(/^@/, "");
    return Boolean(await mutatePassport(key, (previous) => {
      const target = previous!;
      const next = { ...target };
      if (kind === "stamp") {
        next.stamps = target.stamps.map((s) => (s.id === id ? { ...s, isHidden: !s.isHidden } : s));
      } else if (kind === "memory") {
        next.memories = target.memories.map((m) => (m.id === id ? { ...m, isHidden: !m.isHidden } : m));
      } else {
        next.legs = target.legs.map((l) => (l.id === id ? { ...l, isHidden: !l.isHidden } : l));
      }
      return { next, value: true };
    }));
  };

  const activePassport = activeUsername ? getPassport(activeUsername) : null;

  return (
    <PassportContext.Provider
      value={{
        ready,
        accountEnabled,
        signedIn,
        accountLoadFailed,
        activeUsername,
        activePassport,
        allProfiles,
        themeMode,
        storageError,
        clearStorageError: () => setStorageError(null),
        setThemeMode,
        toggleTheme,
        getPassport,
        localPassportHandle: localPassport?.profile.username ?? null,
        dismissLocalPassport,
        importBrowserPassport,
        createOrUpdateUserPassport,
        toggleVisitedCountry,
        addVisitedCountries,
        addStamp,
        addMemory,
        deleteStamp,
        deleteMemory,
        addFlightLegs,
        deleteFlightLeg,
        updateProfileSettings,
        toggleItemHidden,
      }}
    >
      <React.Fragment key={accountGeneration.current}>{children}</React.Fragment>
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
