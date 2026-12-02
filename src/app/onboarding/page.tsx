"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Pencil, Search, X } from "lucide-react";
import { CountryFlag } from "@/components/CountryFlag";
import { FlightImportPanel } from "@/components/FlightImportPanel";
import { PassportAccountForm } from "@/components/PassportAccountForm";
import { PassportHandleField } from "@/components/PassportHandleField";
import { SearchableCombobox } from "@/components/SearchableCombobox";
import { ALL_CONTINENTS, COUNTRIES, getCountryByCode } from "@/lib/countries";
import { countryMatchesSearch, countryOptions } from "@/lib/country-search";
import { getEligibleLandedCountriesForImport } from "@/lib/flight-countries";
import { googleProfileDefaults, localeHomeCountry } from "@/lib/onboarding-defaults";
import { usePassports } from "@/lib/passport-store";
import { safeNextPath } from "@/lib/auth-routing";
import { emailAliasHandle } from "@/lib/passport-handle";
import { isSharedDatabasePreview, preserveSharedPreviewHandle } from "@/lib/shared-preview";
import { createClient } from "@/lib/supabase/client";
import { isAccountPassportHandle } from "@/lib/supabase/local-passport";
import type { JourneyLeg, Profile, VisitedCountry } from "@/lib/types";

const TravelGlobe = dynamic(() => import("@/components/TravelGlobe").then(module => module.TravelGlobe), { ssr: false });
type Identity = { username: string; displayName: string; avatarUrl?: string; usernameSource?: Profile["usernameSource"] };
const continentOptions = [{ value: "All", label: "All continents" }, ...ALL_CONTINENTS.map(value => ({ value, label: value }))];

export default function OnboardingPage() {
  const router = useRouter();
  const { accountEnabled, accountLoadFailed, activePassport, ready, signedIn, storageError,
    createOrUpdateUserPassport, localPassportHandle, importBrowserPassport, dismissLocalPassport } = usePassports();
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [selected, setSelected] = useState<Map<string, VisitedCountry>>(() => new Map());
  const [stagedLegs, setStagedLegs] = useState<JourneyLeg[]>([]);
  const [showImport, setShowImport] = useState(false);
  const [home, setHome] = useState("");
  const [bio, setBio] = useState("");
  const [coverColor, setCoverColor] = useState<Profile["coverColor"]>("navy");
  const [editDetails, setEditDetails] = useState(false);
  const [importHandleEdited, setImportHandleEdited] = useState(false);
  const [alias, setAlias] = useState("");
  const [handleAvailable, setHandleAvailable] = useState<boolean | null>(null);
  const [editHome, setEditHome] = useState(false);
  const [query, setQuery] = useState("");
  const [continent, setContinent] = useState("All");
  const [removed, setRemoved] = useState<VisitedCountry | null>(null);
  const [slammed, setSlammed] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveStage, setSaveStage] = useState("");
  const [error, setError] = useState("");
  const initialized = useRef(false);
  const mounted = useRef(true);
  const setupGeneration = useRef(0);
  const handleLocked = Boolean(activePassport && isSharedDatabasePreview());

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (accountEnabled && (!ready || !signedIn)) {
      // router.refresh preserves client state. Never retain another owner's
      // editable identity, country choices, flights or removal undo on auth changes.
      ++setupGeneration.current;
      initialized.current = false;
      setIdentity(null);
      setSelected(new Map());
      setStagedLegs([]);
      setShowImport(false);
      setHome("");
      setBio("");
      setCoverColor("navy");
      setRemoved(null);
      setQuery("");
      setContinent("All");
      setSlammed("");
      setEditDetails(false);
      setImportHandleEdited(false);
      setAlias("");
      setHandleAvailable(null);
      setEditHome(false);
      setSaving(false);
      setSaveStage("");
      setError("");
      return;
    }
    if (!ready || initialized.current) return;
    let current = true;
    if (activePassport) {
      initialized.current = true;
      const { username, displayName, avatarUrl, usernameSource } = activePassport.profile;
      setIdentity({ username, displayName, avatarUrl, usernameSource: usernameSource ?? "legacy_unknown" });
      setHome(activePassport.profile.homeCountryCode);
      setBio(activePassport.profile.bio);
      setCoverColor(activePassport.profile.coverColor);
      setSelected(new Map(activePassport.visitedCountries.filter(country => country.status === "visited")
        .map(country => [country.countryCode.toUpperCase(), country])));
      return;
    }
    setHome(localeHomeCountry(navigator.language));
    const client = createClient();
    if (!client) {
      initialized.current = true;
      setIdentity({ username: "traveller", displayName: "Traveller", usernameSource: "chosen" });
      return;
    }
    void client.auth.getUser().then(({ data, error: authError }) => {
      if (!current) return;
      if (authError || !data.user) { setError("Your sign-in expired. Please sign in again."); return; }
      initialized.current = true;
      setIdentity({ ...googleProfileDefaults(data.user), usernameSource: "email_alias" });
    }).catch(() => { if (current) setError("Your account couldn’t be loaded. Please try again."); });
    return () => { current = false; };
  }, [ready, signedIn, accountEnabled, activePassport]);

  useEffect(() => {
    if (!ready || !signedIn) return;
    let current = true;
    const client = createClient();
    if (client) void client.auth.getUser().then(({ data }) => {
      if (current && data.user) setAlias(emailAliasHandle(data.user.email));
    });
    return () => { current = false; };
  }, [ready, signedIn]);

  useEffect(() => {
    if (!removed) return;
    const timeout = window.setTimeout(() => setRemoved(null), 7000);
    return () => window.clearTimeout(timeout);
  }, [removed]);

  const toggleCountry = useCallback((code: string) => {
    if (saving || !getCountryByCode(code)) return;
    const existing = selected.get(code);
    setSelected(previous => {
      const next = new Map(previous);
      if (next.has(code)) next.delete(code);
      else next.set(code, { countryCode: code, status: "visited" });
      return next;
    });
    setRemoved(existing ?? null);
    setSlammed(existing ? "" : code);
  }, [selected, saving]);

  const countTerritories = activePassport?.profile.countTerritories ?? false;
  const choices = useMemo(() => COUNTRIES.filter(country => (!country.isTerritory || countTerritories) &&
    (continent === "All" || country.continent === continent) && countryMatchesSearch(country, query)), [query, continent, countTerritories]);
  const visits = useMemo(() => [...selected.values()], [selected]);
  const countedVisits = useMemo(() => visits.filter(country => {
    const info = getCountryByCode(country.countryCode);
    return info && (!info.isTerritory || countTerritories);
  }), [visits, countTerritories]);
  const continents = useMemo(() => new Set(countedVisits.map(country => getCountryByCode(country.countryCode)!.continent)).size, [countedVisits]);
  const allLegs = useMemo(() => [...(activePassport?.legs ?? []), ...stagedLegs], [activePassport?.legs, stagedLegs]);

  const importFlights = (legs: JourneyLeg[]) => {
    if (saving) return;
    const landedCountries = getEligibleLandedCountriesForImport(legs, [...allLegs, ...legs], home, visits);
    // CSV row IDs are parser keys, not database UUIDs. Allocate once when
    // staging so a save retry reuses the same row IDs instead of duplicating legs.
    setStagedLegs(previous => [...previous, ...legs.map(leg => ({ ...leg, id: crypto.randomUUID() }))]);
    setSelected(previous => {
      const next = new Map(previous);
      for (const { code, year } of landedCountries) {
        if (next.has(code)) continue;
        next.set(code, { countryCode: code, status: "visited", visitYear: year });
      }
      return next;
    });
  };

  const finish = async () => {
    if (saving || !identity) return;
    const savedIdentity = preserveSharedPreviewHandle(identity, activePassport?.profile);
    const generation = setupGeneration.current;
    const current = () => mounted.current && generation === setupGeneration.current;
    if (!home) { setEditHome(true); setError("Choose your home country to continue."); return; }
    if (!savedIdentity.displayName.trim() || !isAccountPassportHandle(savedIdentity.username)) {
      setEditDetails(true); setError("Add a name and a handle using letters, numbers, dots or underscores."); return;
    }
    if (savedIdentity.username !== activePassport?.profile.username && handleAvailable !== true) { setError("Choose an available passport handle to continue."); return; }
    if (!selected.size && !stagedLegs.length && !activePassport) { setError("Pick a country you’ve visited, or import your flights."); return; }
    setSaving(true);
    setError("");
    setSaveStage("Saving your passport…");
    try {
      // No visibility patch: new passports default public; linked legacy
      // accounts retain their existing private/link-only visibility.
      const saved = await createOrUpdateUserPassport({ ...savedIdentity, bio, coverColor, homeCountryCode: home }, {
        visitedCountries: visits, legs: stagedLegs, originalUsername: activePassport?.profile.username,
      }, {
        onOptimistic: passport => {
          if (!current()) return;
          const next = safeNextPath(new URLSearchParams(window.location.search).get("next"));
          router.push(next ?? `/@${passport.profile.username}${activePassport ? "" : "?reveal=1"}`);
        },
      });
      if (!current()) return;
      if (!saved) { setEditDetails(true); setError("Your passport couldn’t be saved. Check the details below and try again."); return; }
      // Card generation and cache work are scheduled by the shared save path;
      // never delay the optimistic passport with six PNG renders.
    } catch { if (current()) setError("Your passport couldn’t be saved. Please try again."); }
    finally { if (current()) { setSaving(false); setSaveStage(""); } }
  };

  if (!signedIn && ready) return <main className="onboarding-stage"><PassportAccountForm /></main>;
  if (accountLoadFailed) return <main className="onboarding-stage"><div role="alert" className="mx-auto max-w-xl">
    Your passport couldn’t be loaded. <button type="button" className="underline" onClick={() => window.location.reload()}>Try again</button>
  </div></main>;
  if (!ready || (!identity && !error)) return <main className="onboarding-stage" aria-busy="true"><p className="mx-auto max-w-5xl">Opening your passport…</p></main>;
  if (!identity) return <main className="onboarding-stage"><div role="alert" className="mx-auto max-w-xl"><p>{error}</p>
    <button type="button" className="journal-button mt-4" onClick={() => window.location.reload()}>Try again</button></div></main>;

  return <main className="onboarding-stage"><div className="mx-auto max-w-6xl">
    <header className="mb-7">
      <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--ink-soft)]">{activePassport ? "Your passport, still collecting" : "Step 2 of 3 · Make it yours"}</p>
      <div className="mt-2 flex items-center gap-4">
        {identity.avatarUrl ? <img src={identity.avatarUrl} alt="" width="52" height="52" referrerPolicy="no-referrer" className="rounded-full" />
          : <span aria-hidden="true" className="flex size-13 shrink-0 items-center justify-center rounded-full bg-[var(--paper-warm)] font-display text-xl">{identity.displayName.trim().slice(0, 1).toUpperCase()}</span>}
        <h1 className="font-display text-4xl sm:text-5xl">{activePassport ? "Add a few places. Remove a few." : `Where have you been, ${identity.displayName.split(" ")[0]}?`}</h1>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-[var(--ink-soft)]">Tap the places you’ve visited, or let your flights do the remembering.</p>
      <PassportHandleField value={handleLocked ? activePassport!.profile.username : identity.username} currentHandle={activePassport?.profile.username}
        alias={identity.usernameSource === "legacy_unknown" || identity.usernameSource === "auto_v1" ? alias : undefined}
        disabled={saving} readOnly={handleLocked} onAvailability={setHandleAvailable}
        onChange={username => { if (!handleLocked) { setImportHandleEdited(true); setIdentity({ ...identity, username, usernameSource: "chosen" }); } }} />
    </header>

    {localPassportHandle && !activePassport ? <aside className="mb-6 rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-4 text-sm">
      <p>A passport is saved in this browser. Bring it into your account only if it belongs to you.</p>
      <div className="mt-3 flex flex-wrap gap-4"><button type="button" disabled={saving} className="min-h-11 underline" onClick={async () => {
        const generation = setupGeneration.current;
        const current = () => mounted.current && generation === setupGeneration.current;
        setSaving(true);
        try {
          const handle = !importHandleEdited && isAccountPassportHandle(localPassportHandle) ? localPassportHandle : identity.username;
          const imported = await importBrowserPassport(handle);
          if (!current()) return;
          if (imported) router.push(`/@${imported.profile.username}`);
          else { setEditDetails(true); setError("Your browser passport couldn’t be brought over. Try another handle in profile details below."); }
        }
        finally { if (current()) setSaving(false); }
      }}>Keep my browser passport</button><button type="button" disabled={saving} className="min-h-11 underline" onClick={dismissLocalPassport}>Start fresh instead</button></div>
    </aside> : null}

    <div className="country-editor-layout">
      <section className="country-editor-globe" aria-label="Your selected places">
        <TravelGlobe visitedCountries={visits} legs={allLegs} onSelectCountry={toggleCountry} height={350} />
        <p role="status" aria-live="polite" className="font-display mt-5 text-center text-2xl">{countedVisits.length} {countedVisits.length === 1 ? "country" : "countries"} · {continents} {continents === 1 ? "continent" : "continents"}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2" aria-label="Selected countries">
          {visits.map(country => <button type="button" key={country.countryCode} disabled={saving}
            aria-label={`Remove ${getCountryByCode(country.countryCode)?.name ?? country.countryCode}`}
            className={`country-editor-chip ${slammed === country.countryCode ? "country-slam" : ""}`}
            onClick={() => toggleCountry(country.countryCode)}>
            <CountryFlag code={country.countryCode} decorative />{getCountryByCode(country.countryCode)?.name ?? country.countryCode}<X size={14} aria-hidden="true" />
          </button>)}
          {!selected.size ? <p className="text-center text-sm text-[var(--ink-soft)]">Your map is waiting for its first bit of ink.</p> : null}
        </div>
        <details className="mt-5 rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-4" open={editDetails} onToggle={event => setEditDetails(event.currentTarget.open)}>
          <summary className="min-h-11 cursor-pointer text-sm font-semibold">Edit profile details</summary>
          <div className="mt-3 space-y-4">
            <label className="block text-sm">Name<input className="mt-1 block min-h-12 w-full rounded-xl border border-[var(--rule)] bg-[var(--paper)] px-3 text-base" value={identity.displayName} maxLength={80} disabled={saving}
              onChange={event => setIdentity({ ...identity, displayName: event.target.value })} /></label>
            <label className="block text-sm">About you<textarea className="mt-1 block min-h-20 w-full rounded-xl border border-[var(--rule)] bg-[var(--paper)] p-3 text-base" value={bio} maxLength={280} disabled={saving}
              placeholder="Add a line about you" onChange={event => setBio(event.target.value)} /></label>
          </div>
        </details>
      </section>

      <section aria-label="Pick countries" className="min-w-0 space-y-5">
        <section className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-5" aria-label="Import your flights">
          <button type="button" className="journal-button" disabled={saving} onClick={() => setShowImport(true)}>Import from Flighty</button>
          <ol className="mt-4 list-inside list-decimal space-y-1 text-sm leading-relaxed text-[var(--ink-soft)]">
            <li>Flighty → Settings → Export flights.</li>
            <li>Upload your CSV (myFlightradar24 and OpenFlights work too).</li>
            <li>Review the preview, then add your flights and places together.</li>
          </ol>
          {stagedLegs.length ? <p role="status" className="mt-3 text-sm">{stagedLegs.length} {stagedLegs.length === 1 ? "flight" : "flights"} ready to save. Completed destinations are selected; your home country only counts if you select it.</p> : null}
        </section>
        {showImport && !saving ? <FlightImportPanel existingLegs={allLegs} onClose={() => setShowImport(false)}
          onConfirm={legs => { importFlights(legs); setShowImport(false); }} /> : null}
        <div>
          <button type="button" disabled={saving} className="country-editor-chip" aria-expanded={editHome} onClick={() => setEditHome(value => !value)}>
            <CountryFlag code={home} decorative /><span>Home: {getCountryByCode(home)?.name ?? "Choose a country"}</span><Pencil size={13} aria-hidden="true" />
          </button>
          {editHome || !home ? <div className="mt-3"><SearchableCombobox label="Home country" options={countryOptions} value={home} required disabled={saving}
            placeholder="Search your home country" onChange={code => { setHome(code); if (code) setEditHome(false); }} /></div> : null}
          <p className="mt-2 text-xs text-[var(--ink-soft)]">Home counts only when you select it as a place you’ve visited.</p>
        </div>
        <div><label htmlFor="country-search" className="mb-1.5 block text-sm font-medium">Find a country</label>
          <div className="search-combobox-field"><Search size={17} aria-hidden="true" />
            <input id="country-search" type="search" autoComplete="off" placeholder="Country, code or city — try Dubai" value={query} disabled={saving} onChange={event => setQuery(event.target.value)} />
          </div>
        </div>
        <SearchableCombobox label="Continent" options={continentOptions} value={continent} onChange={value => setContinent(value || "All")} disabled={saving} />
        <div className="country-picker-grid">
          {choices.map(country => <button type="button" key={country.code} disabled={saving} className="country-picker-button"
            aria-pressed={selected.has(country.code)} onClick={() => toggleCountry(country.code)}>
            <CountryFlag code={country.code} decorative /><span>{country.name}</span>{selected.has(country.code) ? <Check size={16} aria-hidden="true" /> : null}
          </button>)}
        </div>
        {!choices.length ? <p role="status" className="text-sm">No places found. Try the country name, code or a nearby city.</p> : null}
      </section>
    </div>

    <div className="country-editor-actions flex flex-wrap items-center justify-between gap-4">
      <div className="text-xs leading-relaxed text-[var(--ink-soft)]"><p>{activePassport ? "Your existing profile visibility stays the same." : "Your new passport will be public. Only add places you’re happy to share."}</p>
        <p>No perfect dates needed. You can change your places any time.</p></div>
      <button type="button" onClick={() => void finish()} disabled={saving || (!selected.size && !stagedLegs.length && !activePassport) || (!handleLocked && identity.username !== activePassport?.profile.username && handleAvailable !== true)} className="journal-button gap-3 disabled:opacity-60">
        {saving ? saveStage || "Saving…" : activePassport ? "Save countries" : "Passport ready"}<ArrowRight size={17} aria-hidden="true" />
      </button>
    </div>
    {error || storageError ? <p role="alert" className="mt-4 text-sm">{error || storageError}</p> : null}
    {removed ? <div role="status" className="country-editor-undo"><span>{getCountryByCode(removed.countryCode)?.name} removed</span>
      <button type="button" disabled={saving} onClick={() => { setSelected(previous => new Map(previous).set(removed.countryCode, removed)); setRemoved(null); }}>Undo</button>
      <button type="button" aria-label="Dismiss undo" className="search-combobox-clear" onClick={() => setRemoved(null)}><X size={16} /></button>
    </div> : null}
  </div></main>;
}
