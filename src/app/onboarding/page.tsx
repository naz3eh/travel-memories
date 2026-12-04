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
import { getEligibleLandedCountriesForImport, getMissingFlightCountries } from "@/lib/flight-countries";
import { googleProfileDefaults, guessHomeCountry } from "@/lib/onboarding-defaults";
import { usePassports } from "@/lib/passport-store";
import { safeNextPath } from "@/lib/auth-routing";
import { emailAliasHandle } from "@/lib/passport-handle";
import { createClient } from "@/lib/supabase/client";
import { isAccountPassportHandle } from "@/lib/supabase/local-passport";
import type { JourneyLeg, Profile, VisitedCountry } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";

const TravelGlobe = dynamic(() => import("@/components/TravelGlobe").then(module => module.TravelGlobe), { ssr: false });
const UNDO_TOAST = "country-undo";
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
    setHome(guessHomeCountry(Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.language));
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

  // Undo for a removed country lives in a 7s toast, driven by `removed`.
  const undoRemoval = useRef<(event: React.MouseEvent) => void>(() => undefined);
  undoRemoval.current = (event) => {
    if (saving) { event.preventDefault(); return; } // was a disabled button while saving
    if (removed) setSelected(previous => new Map(previous).set(removed.countryCode, removed));
    setRemoved(null);
  };
  useEffect(() => {
    if (!removed) { toast.dismiss(UNDO_TOAST); return; }
    const forget = () => setRemoved(current => current === removed ? null : current);
    toast(`${getCountryByCode(removed.countryCode)?.name} removed`, {
      id: UNDO_TOAST, position: "bottom-center", duration: 7000, closeButton: true,
      action: { label: "Undo", onClick: event => undoRemoval.current(event) },
      onAutoClose: forget, onDismiss: forget,
    });
  }, [removed]);
  useEffect(() => () => { toast.dismiss(UNDO_TOAST); }, []);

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
    selectLanded(landedCountries);
  };

  const selectLanded = (countries: readonly { code: string; year: number }[]) => setSelected(previous => {
    const next = new Map(previous);
    for (const { code, year } of countries) {
      if (next.has(code)) continue;
      next.set(code, { countryCode: code, status: "visited", visitYear: year });
    }
    return next;
  });

  // A changed home re-checks every flight, so a country skipped as the old home comes back.
  const changeHome = (code: string) => {
    if (code && code !== home) selectLanded(getMissingFlightCountries(allLegs, code, visits));
    setHome(code);
    if (code) setEditHome(false);
  };

  const finish = async () => {
    if (saving || !identity) return;
    const savedIdentity = identity;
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
    Your passport couldn’t be loaded. <Button type="button" variant="link" className="underline-offset-auto" onClick={() => window.location.reload()}>Try again</Button>
  </div></main>;
  if (!ready || (!identity && !error)) return <main className="onboarding-stage" aria-busy="true"><p className="mx-auto max-w-5xl">Opening your passport…</p></main>;
  if (!identity) return <main className="onboarding-stage"><div role="alert" className="mx-auto max-w-xl"><p>{error}</p>
    <Button type="button" variant="journal" className="mt-4" onClick={() => window.location.reload()}>Try again</Button></div></main>;

  return <main className="onboarding-stage"><div className="mx-auto max-w-6xl">
    <header className="mb-7">
      <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--ink-soft)]">{activePassport ? "Your passport, still collecting" : "Step 2 of 3 · Make it yours"}</p>
      <div className="mt-2 flex items-center gap-4">
        {identity.avatarUrl ? <img src={identity.avatarUrl} alt="" width="52" height="52" referrerPolicy="no-referrer" className="rounded-full" />
          : <span aria-hidden="true" className="flex size-13 shrink-0 items-center justify-center rounded-full bg-[var(--paper-warm)] font-display text-xl">{identity.displayName.trim().slice(0, 1).toUpperCase()}</span>}
        <h1 className="font-display text-4xl sm:text-5xl">{activePassport ? "Add a few places. Remove a few." : `Where have you been, ${identity.displayName.split(" ")[0]}?`}</h1>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-[var(--ink-soft)]">Tap the places you’ve visited, or let your flights do the remembering.</p>
      <PassportHandleField value={identity.username} currentHandle={activePassport?.profile.username} displayName={identity.displayName}
        alias={identity.usernameSource === "legacy_unknown" || identity.usernameSource === "auto_v1" ? alias : undefined}
        disabled={saving} onAvailability={setHandleAvailable}
        onChange={username => { setImportHandleEdited(true); setIdentity({ ...identity, username, usernameSource: "chosen" }); }} />
    </header>

    {localPassportHandle && !activePassport ? <Card asChild className="mb-6 rounded-2xl border-[var(--rule)] p-4 text-sm"><aside>
      <p>A passport is saved in this browser. Bring it into your account only if it belongs to you.</p>
      <div className="mt-3 flex flex-wrap gap-4"><Button type="button" disabled={saving} variant="link" size="touch" className="underline-offset-auto" onClick={async () => {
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
      }}>Keep my browser passport</Button><Button type="button" disabled={saving} variant="link" size="touch" className="underline-offset-auto" onClick={dismissLocalPassport}>Start fresh instead</Button></div>
    </aside></Card> : null}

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
            <Label className="block text-sm">Name<Input className="mt-1 block min-h-12 border-[var(--rule)] bg-[var(--paper)] py-0 text-base" value={identity.displayName} maxLength={80} disabled={saving}
              onChange={event => setIdentity({ ...identity, displayName: event.target.value })} /></Label>
            <Label className="block text-sm">About you<textarea className="mt-1 block min-h-20 w-full rounded-xl border border-[var(--rule)] bg-[var(--paper)] p-3 text-base" value={bio} maxLength={280} disabled={saving}
              placeholder="Add a line about you" onChange={event => setBio(event.target.value)} /></Label>
          </div>
        </details>
      </section>

      <section aria-label="Pick countries" className="min-w-0 space-y-5">
        <Card asChild className="rounded-2xl border-[var(--rule)] p-5"><section aria-label="Import your flights">
          <Button type="button" variant="journal" disabled={saving} onClick={() => setShowImport(true)}>Import from Flighty</Button>
          <ol className="mt-4 list-inside list-decimal space-y-1 text-sm leading-relaxed text-[var(--ink-soft)]">
            <li>Flighty → Settings → Export flights.</li>
            <li>Upload your CSV (myFlightradar24 and OpenFlights work too).</li>
            <li>Review the preview, then add your flights and places together.</li>
          </ol>
          {stagedLegs.length ? <p role="status" className="mt-3 text-sm">{stagedLegs.length} {stagedLegs.length === 1 ? "flight" : "flights"} ready to save. Completed destinations are selected; your home country only counts if you select it.</p> : null}
        </section></Card>
        {showImport && !saving ? <FlightImportPanel existingLegs={allLegs} onClose={() => setShowImport(false)}
          onConfirm={legs => { importFlights(legs); setShowImport(false); }} /> : null}
        <div>
          <button type="button" disabled={saving} className="country-editor-chip" aria-expanded={editHome} onClick={() => setEditHome(value => !value)}>
            <CountryFlag code={home} decorative /><span>Home: {getCountryByCode(home)?.name ?? "Choose a country"}</span><Pencil size={13} aria-hidden="true" />
          </button>
          {editHome || !home ? <div className="mt-3"><SearchableCombobox label="Home country" options={countryOptions} value={home} required disabled={saving}
            placeholder="Search your home country" onChange={changeHome} /></div> : null}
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
      <Button type="button" onClick={() => void finish()} disabled={saving || (!selected.size && !stagedLegs.length && !activePassport) || (identity.username !== activePassport?.profile.username && handleAvailable !== true)} variant="journal" className="gap-3 disabled:opacity-60">
        {saving ? saveStage || "Saving…" : activePassport ? "Save countries" : "Passport ready"}<ArrowRight size={17} aria-hidden="true" />
      </Button>
    </div>
    {error || storageError ? <p role="alert" className="mt-4 text-sm">{error || storageError}</p> : null}
  </div></main>;
}
