"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { CountryFlag } from "@/components/CountryFlag";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Search, Sparkles } from "lucide-react";
import { PassportAccountForm } from "@/components/PassportAccountForm";
import { ALL_CONTINENTS, COUNTRIES, getCountryByCode } from "@/lib/countries";
import { DEMO_PROFILES } from "@/lib/demo-data";
import { usePassports } from "@/lib/passport-store";
import { generateOriginalStampSvg } from "@/lib/generated-stamps";
import { isPassportHandle, PASSPORT_HANDLE_PATTERN } from "@/lib/share-card";
import { ACCOUNT_HANDLE_PATTERN, isAccountPassportHandle } from "@/lib/supabase/local-passport";
import type { Profile } from "@/lib/types";

export default function OnboardingPage() {
  const router = useRouter();
  const {
    accountEnabled, accountLoadFailed, activeUsername, ready, signedIn,
    createOrUpdateUserPassport, toggleVisitedCountry, getPassport,
    localPassportHandle, importBrowserPassport, dismissLocalPassport,
  } = usePassports();

  const [step, setStep] = useState<1 | 2>(1);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [homeCountry, setHomeCountry] = useState("");
  const [coverColor, setCoverColor] = useState<Profile["coverColor"]>("navy");
  const [formError, setFormError] = useState("");
  const [importHandle, setImportHandle] = useState<string | null>(null);
  const [importHandleError, setImportHandleError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savedNewProfile, setSavedNewProfile] = useState(false);
  const [savingCountry, setSavingCountry] = useState(false);
  const wasSignedIn = useRef(false);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("handle");
    if (requested && isPassportHandle(requested)) setUsername(requested.toLowerCase());
  }, []);

  const [query, setQuery] = useState("");
  const [continentFilter, setContinentFilter] = useState<string>("All");
  const currentYear = new Date().getFullYear();
  const [yearInput, setYearInput] = useState("");
  const [yearError, setYearError] = useState(false);
  const [lastStamp, setLastStamp] = useState<{ code: string; year: number } | null>(null);
  const lastSlammedCode = lastStamp?.code;

  const cleanHandle = username.toLowerCase();
  const currentPassport = step === 2 ? getPassport(cleanHandle) : null;

  useEffect(() => {
    if (wasSignedIn.current && !signedIn) {
      setStep(1);
      setSavedNewProfile(false);
      setUsername("");
      setDisplayName("");
      setHomeCountry("");
      setCoverColor("navy");
      setFormError("");
      setImportHandle(null);
      setImportHandleError("");
      setLastStamp(null);
    }
    wasSignedIn.current = signedIn;
  }, [signedIn]);

  const filteredCountries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COUNTRIES.filter((c) => {
      if (c.isTerritory) return false;
      if (continentFilter !== "All" && c.continent !== continentFilter) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
    });
  }, [query, continentFilter]);

  useEffect(() => {
    if (accountEnabled && ready && activeUsername && !savingProfile && !savedNewProfile) {
      router.replace(`/@${activeUsername}`);
    }
  }, [accountEnabled, activeUsername, ready, router, savedNewProfile, savingProfile]);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    if (accountEnabled && cleanHandle.length < 2) {
      setFormError("Use at least two characters for your passport handle.");
      return;
    }
    if (Object.hasOwn(DEMO_PROFILES, cleanHandle)) {
      setFormError("That handle belongs to an example passport. Pick another one.");
      return;
    }
    setSavingProfile(true);
    try {
      const created = await createOrUpdateUserPassport({
        username: cleanHandle,
        displayName: displayName.trim() || cleanHandle,
        homeCountryCode: homeCountry,
        coverColor,
      });
      if (!created) return;
      setSavedNewProfile(true);
      setStep(2);
      window.scrollTo(0, 0);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleImport = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingProfile || !localPassportHandle) return;
    const handle = importHandle ?? localPassportHandle;
    if (!isAccountPassportHandle(handle)) {
      setImportHandle("");
      setImportHandleError("Choose a handle with 2–30 lowercase letters, numbers, or underscores that isn’t used by an example passport.");
      return;
    }
    setImportHandleError("");
    setSavingProfile(true);
    try {
      const imported = await importBrowserPassport(handle);
      if (!imported) setImportHandle(handle);
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePickCountry = async (code: string) => {
    if (savingCountry) return;
    const already = currentPassport?.visitedCountries.some(
      (c) => c.countryCode.toUpperCase() === code,
    );
    const visitYear = yearInput === "" ? currentYear : Number(yearInput);
    if (!already && yearInput && (!/^\d{4}$/.test(yearInput) || visitYear < 1950 || visitYear > currentYear)) {
      setYearError(true);
      return;
    }
    setSavingCountry(true);
    const saved = await toggleVisitedCountry(cleanHandle, code, visitYear);
    setSavingCountry(false);
    if (!saved) return;
    if (!already) {
      setLastStamp({ code, year: visitYear });
    } else if (lastSlammedCode === code) {
      setLastStamp(null);
    }
  };

  const slammedSvgUri = useMemo(() => {
    if (!lastStamp) return null;
    const svg = generateOriginalStampSvg({
      countryCode: lastStamp.code,
      yearOnly: lastStamp.year,
      direction: "entry",
    });
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [lastStamp]);

  const visitedSet = new Set(
    (currentPassport?.visitedCountries ?? []).map((c) => c.countryCode.toUpperCase()),
  );

  if (accountEnabled && (!ready || (activeUsername && !savedNewProfile && !savingProfile))) {
    return <main aria-busy="true" className="mx-auto max-w-xl px-4 py-10">Loading passport…</main>;
  }
  if (accountLoadFailed) {
    return <main role="alert" className="mx-auto max-w-xl px-4 py-10">
      Your passport couldn’t be loaded. <button type="button" onClick={() => window.location.reload()} className="underline">Try again</button>
    </main>;
  }
  if (accountEnabled && !signedIn) {
    return <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10"><PassportAccountForm /></main>;
  }
  if (localPassportHandle && !activeUsername) {
    const needsHandle = importHandle !== null || !isAccountPassportHandle(localPassportHandle);
    return (
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <section className="mx-auto max-w-xl rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 shadow-sm sm:p-8">
          <h1 className="font-display text-3xl text-[var(--ink)]">A passport is saved in this browser</h1>
          <p className="mt-2 text-sm text-[var(--ink-soft)]">Only bring it into your account if it belongs to you.</p>
          <form onSubmit={handleImport} className="mt-6 space-y-4">
            {needsHandle ? (
              <div>
                <label htmlFor="import-passport-handle" className="font-mono-code block text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                  Choose a passport handle
                </label>
                <input
                  id="import-passport-handle"
                  type="text"
                  required
                  minLength={2}
                  maxLength={30}
                  pattern={ACCOUNT_HANDLE_PATTERN}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  disabled={savingProfile}
                  value={importHandle ?? ""}
                  onChange={(event) => {
                    setImportHandle(event.target.value);
                    setImportHandleError("");
                  }}
                  aria-describedby="import-passport-handle-hint"
                  aria-invalid={Boolean(importHandleError)}
                  className="font-mono-code mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3.5 py-2.5 text-base text-[var(--ink)]"
                />
                <p id="import-passport-handle-hint" className="mt-1 text-sm text-[var(--ink-soft)]">
                  Use 2–30 lowercase letters, numbers, or underscores.
                </p>
                {importHandleError ? <p role="alert" className="mt-1 text-sm text-[var(--coral-deep)]">{importHandleError}</p> : null}
              </div>
            ) : null}
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={savingProfile}
                className="rounded-full bg-[var(--coral)] px-5 py-3 text-sm font-semibold text-[#FCF8F2] hover:bg-[var(--coral-deep)] disabled:opacity-45"
              >
                {savingProfile ? "Importing passport…" : "Bring this browser's passport into your account"}
              </button>
              <button
                type="button"
                disabled={savingProfile}
                onClick={dismissLocalPassport}
                className="rounded-full border border-[var(--line)] px-5 py-3 text-sm font-semibold text-[var(--ink)] disabled:opacity-45"
              >
                Start fresh
              </button>
            </div>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      {step === 1 ? (
        <section className="mx-auto max-w-xl rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 shadow-sm sm:p-8">
          <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--coral)]">
            STEP 1 OF 2 · ISSUE YOUR PASSPORT
          </p>
          <h1 className="font-display mt-1 text-3xl text-[var(--ink)] sm:text-4xl">
            Make your passport
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-soft)]">
            {accountEnabled
              ? "Your passport details will be saved to your account."
              : "No account needed. Your passport stays on this device; you can share a Traveller Class card."}
          </p>

          <form onSubmit={handleStart} className="mt-6 space-y-4">
            <div>
              <label htmlFor="passport-handle" className="font-mono-code block text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                Passport handle
              </label>
              <div className="mt-1 flex items-center rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3.5">
                <span className="font-mono-code text-xs text-[var(--ink-soft)]">
                  @
                </span>
                <input
                  id="passport-handle"
                  type="text"
                  required
                  minLength={accountEnabled ? 2 : undefined}
                  maxLength={24}
                  pattern={PASSPORT_HANDLE_PATTERN}
                  title="Use letters, numbers, or underscores."
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="e.g. alex_travels"
                  aria-invalid={formError ? true : undefined}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setFormError("");
                  }}
                  className="font-mono-code w-full bg-transparent py-2.5 text-base text-[var(--ink)] focus:outline-none"
                />
              </div>
              {formError ? <p role="alert" className="mt-1 text-sm text-[var(--coral-deep)]">{formError}</p> : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="passport-name" className="font-mono-code block text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                  Display name
                </label>
                <input
                  id="passport-name"
                  type="text"
                  required
                  maxLength={40}
                  autoComplete="nickname"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3.5 py-2.5 text-base text-[var(--ink)]"
                />
              </div>
              <div>
                <label htmlFor="passport-home" className="font-mono-code block text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                  Home country
                </label>
                <select
                  id="passport-home"
                  required
                  value={homeCountry}
                  onChange={(e) => setHomeCountry(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2.5 text-base text-[var(--ink)]"
                >
                  <option value="" disabled>Select your home country</option>
                  {COUNTRIES.filter((c) => !c.isTerritory).map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="font-mono-code block text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                Passport cover color
              </label>
              <div className="mt-2 grid grid-cols-3 gap-2.5">
                {(
                  [
                    { id: "navy", label: "Deep Navy", swatch: "#202D48" },
                    { id: "coral", label: "Stamp Coral", swatch: "#8F3728" },
                    { id: "sand", label: "Vintage Sand", swatch: "#5B4A3A" },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={coverColor === c.id}
                    onClick={() => setCoverColor(c.id)}
                    className={`flex items-center gap-2 rounded-xl border p-2.5 text-left text-xs font-medium ${
                      coverColor === c.id
                        ? "border-[var(--coral)] bg-[var(--coral)]/10 text-[var(--ink)]"
                        : "border-[var(--line)] bg-[var(--paper-warm)] text-[var(--ink-soft)]"
                    }`}
                  >
                    <span
                      className="h-5 w-5 rounded-full"
                      style={{ backgroundColor: c.swatch }}
                    />
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--coral)] py-3.5 text-sm font-semibold text-[#FCF8F2] hover:bg-[var(--coral-deep)] disabled:opacity-45"
            >
              {savingProfile ? "Saving passport…" : "Start picking countries"} <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </section>
      ) : (
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--coral)]">
                STEP 2 OF 2 · TAP COUNTRIES TO SLAM STAMPS
              </p>
              <h1 className="font-display break-words text-3xl text-[var(--ink)] sm:text-4xl">
                Where have you been, {displayName}?
              </h1>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">We added your home country. Tap any others you’ve visited.</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Country Picker */}
            <div className="space-y-4 rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-5 lg:col-span-7">
              <div className="flex items-end gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute bottom-3.5 left-3 h-4 w-4 text-[var(--ink-soft)]" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search countries"
                    aria-label="Search countries"
                    className="min-h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] pl-9 pr-2 text-base text-[var(--ink)]"
                  />
                </div>
                <label className="font-mono-code text-xs text-[var(--ink-soft)]">
                  Visit year
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={yearInput}
                    placeholder={String(currentYear)}
                    aria-invalid={yearError || undefined}
                    aria-describedby={yearError ? "visit-year-error" : undefined}
                    onChange={(e) => {
                      setYearInput(e.target.value);
                      setYearError(false);
                    }}
                    className="mt-1 block min-h-11 w-20 rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-2 text-base text-[var(--ink)]"
                  />
                </label>
              </div>
              {yearError ? <p id="visit-year-error" role="alert" className="text-sm text-[var(--coral-deep)]">
                Enter a year between 1950 and {currentYear}, or leave it blank to use {currentYear}.
              </p> : null}

              <div className="flex flex-wrap gap-1.5">
                {["All", ...ALL_CONTINENTS].map((cont) => (
                  <button
                    key={cont}
                    type="button"
                    onClick={() => setContinentFilter(cont)}
                    className={`font-mono-code rounded-full px-3 py-1 text-[10.5px] uppercase tracking-[0.08em] ${
                      continentFilter === cont
                        ? "bg-[var(--ink)] text-[var(--paper)]"
                        : "border border-[var(--line)] text-[var(--ink-soft)]"
                    }`}
                  >
                    {cont}
                  </button>
                ))}
              </div>

              <div className="grid max-h-[340px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                {filteredCountries.map((c) => {
                  const active = visitedSet.has(c.code);
                  return (
                    <button
                      key={c.code}
                      type="button"
                      aria-pressed={active}
                      disabled={savingCountry}
                      onClick={() => handlePickCountry(c.code)}
                      className={`flex min-h-11 items-center justify-between gap-1 rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                        active
                          ? "border-[var(--coral)] bg-[var(--coral)]/12 font-semibold text-[var(--ink)]"
                          : "border-[var(--line)] bg-[var(--paper-warm)] text-[var(--ink-soft)] hover:border-[var(--ink)]"
                      }`}
                    >
                      <span>
                        {c.name}
                      </span>
                      {active ? <Check className="h-3.5 w-3.5 shrink-0 text-[var(--coral)]" /> : null}
                    </button>
                  );
                })}
              </div>
              {!filteredCountries.length ? <p className="text-sm text-[var(--ink-soft)]">No countries match. Try another search or region.</p> : null}
              <div className="flex flex-wrap items-center gap-3 border-t border-[var(--line)] pt-4">
                <button
                  type="button"
                  disabled={savingCountry}
                  onClick={() => router.push(`/@${cleanHandle}?reveal=1`)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--coral)] px-5 text-sm font-semibold text-[#FCF8F2] hover:bg-[var(--coral-deep)]"
                >
                  Reveal my Traveller Class <ArrowRight className="h-4 w-4" />
                </button>
                <span aria-live="polite" className="font-mono-code text-xs text-[var(--ink-soft)]">
                  {visitedSet.size} {visitedSet.size === 1 ? "country" : "countries"} added
                </span>
              </div>
            </div>

            {/* Live Stamp Slam Feedback + Globe */}
            <div className="space-y-4 lg:col-span-5">
              <div className="flex min-h-[170px] items-center justify-between gap-4 rounded-3xl border border-[var(--line)] bg-[var(--paper-warm)] p-5">
                <div className="space-y-1">
                  <p className="font-mono-code inline-flex items-center gap-1 text-[10.5px] uppercase tracking-[0.12em] text-[var(--coral)]">
                    <Sparkles className="h-3 w-3" /> LATEST STAMP SLAMMED
                  </p>
                  <p className="font-display text-2xl text-[var(--ink)]">
                    {lastSlammedCode
                      ? <><CountryFlag code={lastSlammedCode} /> {getCountryByCode(lastSlammedCode)?.name ?? lastSlammedCode}</>
                      : "Tap any country"}
                  </p>
                </div>

                {slammedSvgUri ? (
                  <img
                    key={lastSlammedCode}
                    src={slammedSvgUri}
                    alt="Slammed stamp preview"
                    className="h-28 w-28 animate-bounce object-contain [animation-iteration-count:1]"
                  />
                ) : null}
              </div>

            </div>
          </div>
        </section>
      )}
    </main>
  );
}
