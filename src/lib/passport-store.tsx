"use client";

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import demoSeed from "@/lib/demo-passports.json";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { createMemoryId } from "@/lib/memory-identity";
import { databaseGeneratedStampId, databaseSafeLegId } from "@/lib/flight-leg-id";
import { retryPassportSnapshot, rollbackPassportSnapshot, type FailedPassportSnapshot } from "@/lib/passport-save-state";
import {
  ACTIVE_USER_KEY, isAccountPassportHandle, loadPassportSetup, prepareLocalPassport, STORAGE_KEY,
} from "@/lib/supabase/local-passport";

const STORAGE_ERROR_TOAST = "passport-storage-error";
import { savePassportChanges } from "@/lib/supabase/passports";
import { resetStoredCardSession } from "@/lib/stored-share-cards";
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
  savePending: boolean;
  clearStorageError: () => void;
  retryStorageError: () => void;
  recoverStorageError: () => void;
  setThemeMode: (mode: "day" | "night") => void;
  toggleTheme: () => void;
  getPassport: (username: string) => TravellerPassportData | null;
  localPassportHandle: string | null;
  dismissLocalPassport: () => void;
  importBrowserPassport: (handle: string) => Promise<TravellerPassportData | null>;
  createOrUpdateUserPassport: (profile: Partial<Profile> & { username: string; displayName: string }, setup?: {
    visitedCountries: readonly VisitedCountry[]; legs?: readonly JourneyLeg[]; originalUsername?: string;
  }, options?: { onOptimistic?: (passport: TravellerPassportData) => void }) => Promise<TravellerPassportData | null>;
  toggleVisitedCountry: (username: string, countryCode: string, year?: number) => Promise<boolean>;
  addVisitedCountries: (username: string, countries: readonly { code: string; year: number }[]) => Promise<boolean>;
  addStamp: (username: string, stamp: Omit<Stamp, "id">) => Promise<Stamp | null>;
  addMemory: (username: string, memory: Omit<Memory, "id" | "serialNumber">) => Promise<Memory | null>;
  setAvatarSource: (source: "google" | "mascot") => Promise<boolean>;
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

type SaveOperation = { value: unknown; resolve: (value: unknown | null) => void };
type SaveQueue = {
  generation: number;
  ownerId: string;
  operations: SaveOperation[];
  flushing: boolean;
};
type FailedSave = FailedPassportSnapshot & {
  generation: number;
  ownerId: string;
};
type PendingPrivacyCleanup = {
  generation: number;
  ownerId: string;
  queue: SaveQueue;
  saved: TravellerPassportData;
  operations: SaveOperation[];
  cleanup: (accessToken?: string) => Promise<void>;
  mediaCleanup: Promise<boolean>;
  retryMediaCleanup: () => Promise<boolean>;
  retrying: boolean;
};
type PendingMediaCleanup = { queue: SaveQueue; retry: () => Promise<boolean>; retrying: boolean };

export function PassportProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [userPassports, setUserPassports] = useState<Record<string, TravellerPassportData>>({});
  const [activeUsername, setActiveUsernameState] = useState<string | null>(null);
  const [themeMode, setThemeModeState] = useState<"day" | "night">("day");
  const [storageError, setStorageError] = useState<string | null>(null);
  const [savePending, setSavePending] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [accountLoadFailed, setAccountLoadFailed] = useState(false);
  const [localPassport, setLocalPassport] = useState<TravellerPassportData | null>(null);
  const accountEnabled = isSupabaseConfigured();
  const ownerId = useRef<string | null>(null);
  const ownerPassport = useRef<TravellerPassportData | null>(null);
  const durablePassport = useRef<TravellerPassportData | null>(null);
  const saveQueue = useRef<SaveQueue | null>(null);
  const failedSave = useRef<FailedSave | null>(null);
  const pendingPrivacyCleanup = useRef<PendingPrivacyCleanup | null>(null);
  const mediaCleanupFailures = useRef<PendingMediaCleanup[]>([]);
  const pendingSaveTimer = useRef<number | null>(null);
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
        durablePassport.current = null;
        failedSave.current = null;
        pendingPrivacyCleanup.current?.operations.forEach((operation) => operation.resolve(null));
        pendingPrivacyCleanup.current = null;
        mediaCleanupFailures.current = [];
        saveQueue.current = nextId ? { generation, ownerId: nextId, operations: [], flushing: false } : null;
        if (pendingSaveTimer.current !== null) window.clearTimeout(pendingSaveTimer.current);
        pendingSaveTimer.current = null;
        setSavePending(false);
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
            // Refresh the stored Google photo from the verified account (null when the owner chose the mascot).
            const storedAvatar = passport.profile.avatarUrl;
            const synced = await client.rpc("sync_my_avatar");
            if (!current()) return;
            if (!synced.error) passport.profile.avatarUrl = typeof synced.data === "string" ? synced.data : undefined;
            if (passport.profile.avatarUrl !== storedAvatar) {
              void import("./stored-share-cards").then(({ revalidatePublicPages }) => revalidatePublicPages())
                .catch((error) => console.error("Avatar refreshed; public cache refresh failed", error));
            }
            ownerPassport.current = passport;
            durablePassport.current = passport;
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
        pendingPrivacyCleanup.current?.operations.forEach((operation) => operation.resolve(null));
        pendingPrivacyCleanup.current = null;
        mediaCleanupFailures.current = [];
        if (pendingSaveTimer.current !== null) window.clearTimeout(pendingSaveTimer.current);
        pendingSaveTimer.current = null;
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

  const stopPendingTimer = () => {
    if (pendingSaveTimer.current !== null) window.clearTimeout(pendingSaveTimer.current);
    pendingSaveTimer.current = null;
    setSavePending(false);
  };

  const isCurrentQueue = (queue: SaveQueue) => saveQueue.current === queue
    && queue.generation === accountGeneration.current && ownerId.current === queue.ownerId;

  const reportMediaCleanup = (
    queue: SaveQueue,
    cleanup: Promise<boolean>,
    retry: () => Promise<boolean>,
  ) => {
    void cleanup.then((failed) => {
      if (!failed || !isCurrentQueue(queue)) return;
      if (!mediaCleanupFailures.current.some((pending) => pending.retry === retry)) {
        mediaCleanupFailures.current.push({ queue, retry, retrying: false });
      }
      if (pendingPrivacyCleanup.current || failedSave.current || queue.flushing || queue.operations.length) return;
      setStorageError("Passport saved, but removed media or an older share card could not be cleaned up. Retry cleanup or dismiss this warning.");
    }).catch((error) => console.error("Passport saved; media cleanup status failed", error));
  };

  const runPrivacyCleanup = async (purge: (accessToken?: string) => Promise<void>, accessToken?: string) => {
    await purge(accessToken);
  };

  const flushSaveQueue = async (
    queue: SaveQueue,
    client: NonNullable<ReturnType<typeof createClient>>,
  ) => {
    if (queue.flushing) return;
    queue.flushing = true;
    try {
      while (queue.operations.length && saveQueue.current === queue
        && queue.generation === accountGeneration.current && ownerId.current === queue.ownerId) {
        const operations = queue.operations.splice(0);
        const snapshot = ownerPassport.current;
        const previous = durablePassport.current;
        if (!snapshot) {
          operations.forEach((operation) => operation.resolve(null));
          continue;
        }
        let result: Awaited<ReturnType<typeof savePassportChanges>>;
        try {
          result = await savePassportChanges(client, queue.ownerId, previous ?? undefined, snapshot);
        } catch (error) {
          if (!isCurrentQueue(queue)) {
            operations.forEach((operation) => operation.resolve(null));
            queue.operations.splice(0).forEach((operation) => operation.resolve(null));
            return;
          }
          const failedNext = ownerPassport.current ?? snapshot;
          const rollback = durablePassport.current;
          const failedState = rollbackPassportSnapshot(rollback, failedNext);
          failedSave.current = {
            ...failedState.failed,
            generation: queue.generation,
            ownerId: queue.ownerId,
          };
          ownerPassport.current = failedState.visible;
          setUserPassports(failedState.visible ? { [failedState.visible.profile.username]: failedState.visible } : {});
          setActiveUsernameState(failedState.visible?.profile.username ?? null);
          const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
          setStorageError(code === "23505"
            ? "That passport handle is taken or reserved. Choose another handle, then retry."
            : "We couldn't save to your account. Your changes were rolled back; retry to save them again.");
          operations.forEach((operation) => operation.resolve(null));
          queue.operations.splice(0).forEach((operation) => operation.resolve(null));
          stopPendingTimer();
          return;
        }

        if (!isCurrentQueue(queue)) {
          if (result.privacyPurge) {
            try {
              await runPrivacyCleanup(result.privacyPurge);
            } catch (error) {
              console.error("Passport saved; previous owner's privacy cleanup failed", error);
            }
          }
          operations.forEach((operation) => operation.resolve(null));
          queue.operations.splice(0).forEach((operation) => operation.resolve(null));
          return;
        }
        const saved = {
          ...snapshot,
          profile: { ...snapshot.profile, shareCardDataVersion: result.shareCardDataVersion },
        };
        durablePassport.current = saved;
        const optimistic = ownerPassport.current;
        const currentPassport = optimistic ? {
          ...optimistic,
          profile: { ...optimistic.profile, shareCardDataVersion: result.shareCardDataVersion },
        } : saved;
        ownerPassport.current = currentPassport;
        setUserPassports({ [currentPassport.profile.username]: currentPassport });
        setActiveUsernameState(currentPassport.profile.username);

        if (result.privacyPurge) {
          const cleanup = (accessToken?: string) => runPrivacyCleanup(result.privacyPurge!, accessToken);
          try {
            await cleanup();
          } catch {
            if (!isCurrentQueue(queue)) {
              operations.forEach((operation) => operation.resolve(null));
              queue.operations.splice(0).forEach((operation) => operation.resolve(null));
              return;
            }
            pendingPrivacyCleanup.current = {
              generation: queue.generation,
              ownerId: queue.ownerId,
              queue,
              saved,
              operations,
              cleanup,
              mediaCleanup: result.mediaCleanup,
              retryMediaCleanup: result.retryMediaCleanup,
              retrying: false,
            };
            setStorageError("Your passport data was saved, but privacy cleanup could not finish. Retry to complete the privacy change.");
            stopPendingTimer();
            return;
          }
          if (!isCurrentQueue(queue)) {
            operations.forEach((operation) => operation.resolve(null));
            queue.operations.splice(0).forEach((operation) => operation.resolve(null));
            return;
          }
        }

        reportMediaCleanup(queue, result.mediaCleanup, result.retryMediaCleanup);
        operations.forEach((operation) => operation.resolve(operation.value));
        if (!pendingPrivacyCleanup.current && !failedSave.current && mediaCleanupFailures.current.length) {
          setStorageError("Passport saved, but removed media or an older share card could not be cleaned up. Retry cleanup or dismiss this warning.");
        }

        void import("./stored-share-cards").then(({ scheduleStoredCard, revalidatePublicPages }) => {
          if (!isCurrentQueue(queue)) return;
          scheduleStoredCard(saved);
          if (!result.privacyPurge) {
            void revalidatePublicPages().catch((error) =>
              console.error("Passport saved; public cache refresh failed", error));
          }
        }).catch((error) => console.error("Passport saved; follow-up scheduling failed", error));
      }
    } finally {
      queue.flushing = false;
      if (saveQueue.current === queue && !queue.operations.length) {
        stopPendingTimer();
        if (!pendingPrivacyCleanup.current && !failedSave.current && mediaCleanupFailures.current.length) {
          setStorageError("Passport saved, but removed media or an older share card could not be cleaned up. Retry cleanup or dismiss this warning.");
        }
      }
    }
  };

  const mutatePassport = <T,>(
    key: string,
    change: (previous: TravellerPassportData | undefined, userId?: string) =>
      { next: TravellerPassportData; value: T },
    allowCreate = false,
    reportError = true,
    onOptimistic?: (passport: TravellerPassportData) => void,
  ): Promise<T | null> => {
    if (!accountEnabled) {
      const previous = allowCreate && !Object.hasOwn(userPassports, key) ? undefined : ensureMutable(key);
      try {
        const { next, value } = change(previous);
        if (next !== previous && !persistPassports(key, next, reportError)) return Promise.resolve(null);
        try { onOptimistic?.(next); } catch (error) { console.error("Passport navigation callback failed", error); }
        return Promise.resolve(value);
      } catch {
        if (reportError) setStorageError("This passport change could not be applied.");
        return Promise.resolve(null);
      }
    }

    const client = createClient();
    const id = ownerId.current;
    if (!client || !id || !ready || accountLoadFailed || Object.hasOwn(DEMO_PROFILES, key)) {
      return Promise.resolve(null);
    }
    if (pendingPrivacyCleanup.current) {
      if (reportError) setStorageError("Retry the privacy cleanup before making more changes.");
      return Promise.resolve(null);
    }
    if (failedSave.current) {
      if (reportError) setStorageError("Retry the failed save or return to setup before making more changes.");
      return Promise.resolve(null);
    }
    const generation = accountGeneration.current;
    const previous = ownerPassport.current ?? undefined;
    if (previous ? previous.profile.username !== key : !allowCreate) return Promise.resolve(null);
    let changeResult: { next: TravellerPassportData; value: T };
    try {
      changeResult = change(previous, id);
    } catch {
      if (reportError) setStorageError("This passport change could not be applied.");
      return Promise.resolve(null);
    }
    const { next, value } = changeResult;
    if (next === previous) return Promise.resolve(value);

    ownerPassport.current = next;
    setUserPassports({ [next.profile.username]: next });
    setActiveUsernameState(next.profile.username);
    if (!mediaCleanupFailures.current.length) setStorageError(null);
    try { onOptimistic?.(next); } catch (error) { console.error("Passport navigation callback failed", error); }

    let queue = saveQueue.current;
    if (!queue || queue.generation !== generation || queue.ownerId !== id) {
      queue = { generation, ownerId: id, operations: [], flushing: false };
      saveQueue.current = queue;
    }
    const saved = new Promise<T | null>((resolve) => {
      queue!.operations.push({ value, resolve: resolve as (value: unknown | null) => void });
    });
    if (pendingSaveTimer.current === null) {
      pendingSaveTimer.current = window.setTimeout(() => {
        pendingSaveTimer.current = null;
        setSavePending(true);
      }, 1000);
    }
    void flushSaveQueue(queue, client);
    return saved;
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
    options?: { onOptimistic?: (passport: TravellerPassportData) => void },
  ): Promise<TravellerPassportData | null> => {
    const nextHandle = patch.username.toLowerCase();
    if (!isAccountPassportHandle(nextHandle)) {
      setStorageError("Choose a handle with 1–30 lowercase letters, numbers, dots, or underscores; it cannot start or end with a dot.");
      return null;
    }
    const key = setup?.originalUsername ?? nextHandle;
    const saved = await mutatePassport(key, (base, userId) => {
      const homeCode = (patch.homeCountryCode || base?.profile.homeCountryCode || "IN").toUpperCase();

      const nextProfile: Profile = {
        id: userId ?? base?.profile.id ?? `user-${key}`,
        username: nextHandle,
        usernameSource: patch.usernameSource ?? base?.profile.usernameSource,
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
    }, true, true, options?.onOptimistic);
    if (saved && !accountEnabled) setActiveUsername(saved.profile.username);
    return saved && accountEnabled ? durablePassport.current : saved;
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
    }, false, true);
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

  /** Account settings: show the Google photo or the traveller mascot. Not part of the passport save. */
  const setAvatarSource: PassportContextValue["setAvatarSource"] = async (source) => {
    const client = createClient();
    const owner = ownerPassport.current;
    if (!client || !owner) return false;
    const { data, error } = await client.rpc("set_my_avatar_source", { p_source: source });
    if (error) return false;
    const patch = (passport: TravellerPassportData | null) => passport
      ? { ...passport, profile: { ...passport.profile, avatarSource: source, avatarUrl: typeof data === "string" ? data : undefined } }
      : passport;
    ownerPassport.current = patch(ownerPassport.current);
    durablePassport.current = patch(durablePassport.current);
    if (ownerPassport.current) setUserPassports({ [ownerPassport.current.profile.username]: ownerPassport.current });
    void import("./stored-share-cards").then(({ revalidatePublicPages }) => revalidatePublicPages())
      .catch((cause) => console.error("Avatar choice saved; public cache refresh failed", cause));
    return true;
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

  const retryPrivacyCleanup = async (
    pending: PendingPrivacyCleanup,
    client: NonNullable<ReturnType<typeof createClient>>,
  ) => {
    if (pending.retrying || pendingPrivacyCleanup.current !== pending || !isCurrentQueue(pending.queue)) return;
    pending.retrying = true;
    setStorageError(null);
    if (pendingSaveTimer.current === null) {
      pendingSaveTimer.current = window.setTimeout(() => {
        pendingSaveTimer.current = null;
        setSavePending(true);
      }, 1000);
    }
    try {
      const { data: { session }, error } = await client.auth.getSession();
      if (error) throw error;
      if (!session || session.user.id !== pending.ownerId) throw new Error("Only the owner can retry privacy cleanup.");
      await pending.cleanup(session.access_token);
      if (pendingPrivacyCleanup.current !== pending || !isCurrentQueue(pending.queue)) {
        pending.operations.forEach((operation) => operation.resolve(null));
        return;
      }
      pendingPrivacyCleanup.current = null;
      pending.operations.forEach((operation) => operation.resolve(operation.value));
      reportMediaCleanup(pending.queue, pending.mediaCleanup, pending.retryMediaCleanup);
      if (!pending.queue.operations.length && mediaCleanupFailures.current.length) {
        setStorageError("Passport saved, but removed media or an older share card could not be cleaned up. Retry cleanup or dismiss this warning.");
      }
      void import("./stored-share-cards").then(({ scheduleStoredCard }) => {
        if (isCurrentQueue(pending.queue)) scheduleStoredCard(pending.saved);
      }).catch((error) => console.error("Passport saved; card scheduling failed", error));
      if (pending.queue.operations.length) void flushSaveQueue(pending.queue, client);
    } catch {
      if (pendingPrivacyCleanup.current === pending && isCurrentQueue(pending.queue)) {
        pending.retrying = false;
        setStorageError("Your passport data was saved, but privacy cleanup could not finish. Retry to complete the privacy change.");
        stopPendingTimer();
      } else {
        pending.operations.forEach((operation) => operation.resolve(null));
      }
    } finally {
      if (isCurrentQueue(pending.queue) && !pending.queue.flushing && !pending.queue.operations.length) {
        stopPendingTimer();
      }
    }
  };

  const retryMediaCleanupWarnings = async () => {
    if (pendingPrivacyCleanup.current) return;
    const generation = accountGeneration.current;
    const currentOwner = ownerId.current;
    const pending = mediaCleanupFailures.current.filter((failure) => isCurrentQueue(failure.queue));
    if (!pending.length || pending.some((failure) => failure.retrying)) return;
    pending.forEach((failure) => { failure.retrying = true; });
    setStorageError(null);
    const results = await Promise.all(pending.map(async (failure) => {
      try {
        return { failure, stillFailed: await failure.retry() };
      } catch {
        return { failure, stillFailed: true };
      }
    }));
    if (generation !== accountGeneration.current || currentOwner !== ownerId.current) return;
    const failed = results.filter(({ stillFailed }) => stillFailed).map(({ failure }) => ({ ...failure, retrying: false }));
    mediaCleanupFailures.current = mediaCleanupFailures.current
      .filter((failure) => !pending.includes(failure) && isCurrentQueue(failure.queue))
      .concat(failed);
    if (pendingPrivacyCleanup.current) return;
    setStorageError(mediaCleanupFailures.current.length
      ? "Some cleanup could not finish. Retry cleanup or dismiss this warning."
      : null);
  };

  const retryStorageError = () => {
    const client = createClient();
    const privacyFailure = pendingPrivacyCleanup.current;
    if (privacyFailure) {
      if (client && privacyFailure.generation === accountGeneration.current && privacyFailure.ownerId === ownerId.current) {
        void retryPrivacyCleanup(privacyFailure, client);
      }
      return;
    }
    const failed = failedSave.current;
    if (failed) {
      if (!client || failed.generation !== accountGeneration.current || failed.ownerId !== ownerId.current) return;
      const retry = retryPassportSnapshot(failed);
      failedSave.current = null;
      ownerPassport.current = retry;
      setUserPassports({ [retry.profile.username]: retry });
      setActiveUsernameState(retry.profile.username);
      setStorageError(null);
      let queue = saveQueue.current;
      if (!queue || queue.generation !== failed.generation || queue.ownerId !== failed.ownerId) {
        queue = { generation: failed.generation, ownerId: failed.ownerId, operations: [], flushing: false };
        saveQueue.current = queue;
      }
      queue.operations.push({ value: retry, resolve: () => undefined });
      if (pendingSaveTimer.current === null) {
        pendingSaveTimer.current = window.setTimeout(() => {
          pendingSaveTimer.current = null;
          setSavePending(true);
        }, 1000);
      }
      void flushSaveQueue(queue, client);
      return;
    }
    if (mediaCleanupFailures.current.length) {
      void retryMediaCleanupWarnings();
      return;
    }
    return;
  };

  const recoverStorageError = () => {
    if (pendingPrivacyCleanup.current) return;
    const failed = failedSave.current;
    if (!failed) {
      mediaCleanupFailures.current = [];
      setStorageError(null);
      return;
    }
    failedSave.current = null;
    setStorageError(null);
    router.push(failed.previous ? "/onboarding?edit=1" : "/onboarding");
  };

  const clearStorageError = () => {
    if (pendingPrivacyCleanup.current) return;
    failedSave.current = null;
    mediaCleanupFailures.current = [];
    setStorageError(null);
  };

  const storageErrorKind = !storageError ? null
    : pendingPrivacyCleanup.current ? "privacy"
    : failedSave.current ? (failedSave.current.routeRecovery ? "recover" : "failed")
    : mediaCleanupFailures.current.length ? "media" : "plain";
  const storageErrorHandlers = useRef({ retry: retryStorageError, recover: recoverStorageError, clear: clearStorageError });
  storageErrorHandlers.current = { retry: retryStorageError, recover: recoverStorageError, clear: clearStorageError };
  useEffect(() => {
    if (!storageError || !storageErrorKind) { toast.dismiss(STORAGE_ERROR_TOAST); return; }
    // Buttons never close the toast themselves: it follows storageError.
    const button = (label: string, run: "retry" | "recover" | "clear") => ({
      label,
      onClick: (event: React.MouseEvent) => { event.preventDefault(); storageErrorHandlers.current[run](); },
    });
    const actions = {
      privacy: { action: button("Retry", "retry") },
      recover: { action: button("Retry", "retry"), cancel: button("Back to setup", "recover") },
      failed: { action: button("Retry", "retry"), cancel: button("Dismiss", "clear") },
      media: { action: button("Retry cleanup", "retry"), cancel: button("Dismiss", "clear") },
      plain: { action: button("Dismiss", "clear") },
    }[storageErrorKind];
    toast.error(<span aria-hidden="true">{storageError}</span>, {
      id: STORAGE_ERROR_TOAST, duration: Infinity, dismissible: false, ...actions,
    });
  }, [storageError, storageErrorKind]);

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
        savePending,
        clearStorageError,
        retryStorageError,
        recoverStorageError,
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
        setAvatarSource,
        deleteStamp,
        deleteMemory,
        addFlightLegs,
        deleteFlightLeg,
        updateProfileSettings,
        toggleItemHidden,
      }}
    >
      <React.Fragment key={accountGeneration.current}>{children}</React.Fragment>
      {/* Saves are optimistic and silent; only failures surface, as a persistent toast.
          Sonner announces politely, so the message is also an assertive alert. */}
      <p role="alert" className="sr-only">{storageError}</p>
    </PassportContext.Provider>
  );
}

export function usePassports() {
  const ctx = useContext(PassportContext);
  if (!ctx) throw new Error("usePassports must be used inside PassportProvider");
  return ctx;
}
