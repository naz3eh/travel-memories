"use client";

import React, { useId, useMemo, useRef, useState } from "react";
import { CountryFlag } from "@/components/CountryFlag";
import { FlightImportPanel } from "@/components/FlightImportPanel";
import { SearchableCombobox, type ComboboxOption } from "@/components/SearchableCombobox";
import { Download, Plane, Plus, ShieldCheck, Trash2, Upload, X } from "lucide-react";
import { AIRLINE_OPTIONS } from "@/lib/airlines";
import { AIRPORTS, recentAirportCodes } from "@/lib/airports";
import { getEligibleLandedCountriesForImport, getLandedCountries } from "@/lib/flight-countries";
import { flightDistanceKm, summarizeFlights } from "@/lib/flight-stats";
import { exportToOpenFlightsCsv } from "@/lib/importers";
import { buildManualFlightLegs } from "@/lib/manual-flight";
import type { JourneyLeg, Profile, VisitedCountry } from "@/lib/types";

interface FlightsTabProps {
  profile: Profile;
  legs: JourneyLeg[];
  visitedCountries: VisitedCountry[];
  canEdit?: boolean;
  onAddLegs?: (
    legs: JourneyLeg[],
    updates?: ReadonlyMap<JourneyLeg, JourneyLeg>,
    options?: { landedCountries?: readonly { code: string; year: number }[] },
  ) => boolean | Promise<boolean>;
  onDeleteLeg?: (legId: string) => boolean | Promise<boolean>;
  onAddVisitedCountries?: (countries: { code: string; year: number }[]) => boolean | Promise<boolean>;
}

function formatFlightDistance(leg: JourneyLeg) {
  const km = flightDistanceKm(leg);
  return km ? `${km.toLocaleString("en-US")} km` : "—";
}

function labelForFlight(leg: JourneyLeg) {
  const route = `${leg.originCode} to ${leg.divertedToCode || leg.destinationCode}`;
  const flight = leg.serviceNumber ? `${leg.serviceNumber} (${route})` : route;
  return `${flight} on ${leg.departureDate}`;
}

export function FlightsTab({
  profile,
  legs,
  visitedCountries,
  canEdit = false,
  onAddLegs,
  onDeleteLeg,
  onAddVisitedCountries,
}: FlightsTabProps) {
  const [importModal, setImportModal] = useState(false);
  const [manualModal, setManualModal] = useState(false);
  const [importBanner, setImportBanner] = useState<string | null>(null);
  const [countryReview, setCountryReview] = useState({ open: false, version: 0 });
  const [countryBanner, setCountryBanner] = useState<string | null>(null);
  const [flightActionMessage, setFlightActionMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [deletingFlightId, setDeletingFlightId] = useState<string | null>(null);
  const [showAllFlights, setShowAllFlights] = useState(false);
  const [saving, setSaving] = useState(false);

  const [origin, setOrigin] = useState("");
  const [dest, setDest] = useState("");
  const [carrier, setCarrier] = useState("");
  const [flightNum, setFlightNum] = useState("");
  const [date, setDate] = useState("");
  const [equipment, setEquipment] = useState("");
  const [returnFlight, setReturnFlight] = useState(false);
  const [returnDate, setReturnDate] = useState("");
  const [returnFlightNum, setReturnFlightNum] = useState("");
  const [manualMessage, setManualMessage] = useState<string | null>(null);
  const keepOpen = useRef(false);
  const manualFormId = useId();

  const visibleLegs = useMemo(
    () => legs.filter((l) => !l.isHidden && l.mode === "flight"),
    [legs],
  );

  const airportOptions = useMemo<ComboboxOption[]>(
    () => {
      const recentRanks = new Map<string, number>();
      recentAirportCodes(visibleLegs).forEach((iata, index) => recentRanks.set(iata, index));
      return AIRPORTS
        .filter((airport) => /^[A-Z]{3}$/.test(airport.iata))
        .map((airport) => ({
          value: airport.iata,
          label: `${airport.iata} — ${airport.name || airport.city || airport.iata}`,
          description: `${airport.city} · ${airport.countryCode} · ICAO ${airport.icao}`,
          countryCode: airport.countryCode,
          keywords: [airport.name, airport.icao, airport.city, airport.countryCode]
            .filter((keyword): keyword is string => Boolean(keyword)),
        }))
        .sort((a, b) => (recentRanks.get(a.value) ?? Number.MAX_SAFE_INTEGER) -
          (recentRanks.get(b.value) ?? Number.MAX_SAFE_INTEGER) || a.label.localeCompare(b.label));
    },
    [visibleLegs],
  );
  const airlineOptions = AIRLINE_OPTIONS as ComboboxOption[];

  const stats = useMemo(() => summarizeFlights(visibleLegs), [visibleLegs]);
  const landedCountries = useMemo(
    () => canEdit ? getLandedCountries(legs, profile.homeCountryCode, visitedCountries) : [],
    [canEdit, legs, profile.homeCountryCode, visitedCountries],
  );
  const showCountryReview = Boolean(onAddVisitedCountries && countryReview.open && landedCountries.length);

  const openCountryReview = () => {
    setCountryBanner(null);
    setCountryReview((current) => ({ open: true, version: current.version + 1 }));
  };
  const closeCountryReview = () => setCountryReview((current) => ({ ...current, open: false }));

  const handleExportOpenFlights = () => {
    if (!canEdit) return;
    const csv = exportToOpenFlightsCsv(visibleLegs);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${profile.username}-flights-openflights.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetManualForm = () => {
    setOrigin("");
    setDest("");
    setCarrier("");
    setFlightNum("");
    setDate("");
    setEquipment("");
    setReturnFlight(false);
    setReturnDate("");
    setReturnFlightNum("");
    setManualMessage(null);
  };

  const openManualModal = () => {
    keepOpen.current = false;
    resetManualForm();
    setManualModal(true);
  };

  const closeManualModal = () => {
    keepOpen.current = false;
    resetManualForm();
    setManualModal(false);
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddLegs || saving) return;
    if (returnFlight && returnDate && date && returnDate < date) {
      setManualMessage("Return date cannot be earlier than the outbound flight.");
      return;
    }
    const entries = buildManualFlightLegs({
      originCode: origin,
      destinationCode: dest,
      departureDate: date,
      flightNumber: flightNum,
      carrierCode: carrier,
      equipment,
      returnFlight: returnFlight ? { departureDate: returnDate, flightNumber: returnFlightNum } : undefined,
    });
    if (!entries) {
      setManualMessage("Choose valid airports and flight dates.");
      return;
    }
    setSaving(true);
    let saved = false;
    try {
      saved = await onAddLegs(entries);
    } catch {
      saved = false;
    }
    setSaving(false);
    if (!saved) {
      setManualMessage("Could not save this flight. Please try again.");
      return;
    }
    const addAnother = keepOpen.current;
    keepOpen.current = false;
    resetManualForm();
    if (addAnother) {
      setManualMessage("Flight saved. You can enter another flight.");
    } else {
      setManualModal(false);
    }
  };

  const handleDeleteFlight = async (leg: JourneyLeg) => {
    if (!canEdit || !onDeleteLeg || deletingFlightId) return;
    const label = labelForFlight(leg);
    if (!window.confirm(`Delete ${label} from your flight log? This cannot be undone.`)) return;

    setDeletingFlightId(leg.id);
    setFlightActionMessage(null);
    let deleted = false;
    try {
      deleted = await onDeleteLeg(leg.id);
    } catch {
      deleted = false;
    }
    setDeletingFlightId(null);
    setFlightActionMessage(deleted
      ? { kind: "success", text: `Deleted ${label} from your flight log.` }
      : { kind: "error", text: "Could not delete this flight. Please try again." });
  };

  return (
    <div className="space-y-6">
      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {canEdit && onAddLegs ? (
            <>
              <button
                type="button"
                onClick={() => setImportModal(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--coral)] px-4 py-2 text-xs font-semibold text-[#FCF8F2] hover:bg-[var(--coral-deep)]"
              >
                <Upload className="h-3.5 w-3.5" /> Import Flighty / CSV
              </button>
              <button
                type="button"
                onClick={openManualModal}
                className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper)] px-4 py-2 text-[11px] uppercase tracking-[0.1em] text-[var(--ink)]"
              >
                <Plus className="h-3.5 w-3.5" /> Log flight
              </button>
            </>
          ) : null}
          {onAddVisitedCountries && landedCountries.length > 0 && !showCountryReview ? (
            <button
              type="button"
              onClick={openCountryReview}
              className="font-mono-code rounded-full border border-[var(--line)] bg-[var(--paper)] px-4 py-2 text-[11px] uppercase tracking-[0.1em] text-[var(--ink)]"
            >
              Add landed countries ({landedCountries.length})
            </button>
          ) : null}
        </div>
        {canEdit ? (
          <button
            type="button"
            onClick={handleExportOpenFlights}
            className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper-warm)] px-3.5 py-2 text-[11px] uppercase tracking-[0.1em] text-[var(--ink-soft)] hover:text-[var(--ink)]"
          >
            <Download className="h-3.5 w-3.5" /> Export OpenFlights CSV
          </button>
        ) : null}
      </div>

      {stats.totalFlights > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Flights" value={stats.totalFlights} />
          {stats.totalKm > 0 ? <StatCard label="Distance" value={`${stats.totalKm.toLocaleString("en-US")} km`} /> : null}
          {stats.earthLaps > 0 ? <StatCard label="Earth laps" value={`${stats.earthLaps}×`} /> : null}
          {stats.flightsWithDuration > 0 ? (
            <StatCard
              label="Flight hours"
              value={`${(stats.totalMinutes / 60).toFixed(1)} h`}
              sub={stats.flightsWithDuration < stats.totalFlights ? `Timed: ${stats.flightsWithDuration} of ${stats.totalFlights}` : undefined}
            />
          ) : null}
          {stats.airportsCount > 0 ? <StatCard label="Airports" value={stats.airportsCount} /> : null}
          {stats.countriesCount > 0 ? <StatCard label="Flight countries" value={stats.countriesCount} /> : null}
          {stats.airlinesCount > 0 ? <StatCard label="Airlines" value={stats.airlinesCount} /> : null}
          {stats.longest && flightDistanceKm(stats.longest) > 0 ? (
            <StatCard
              label="Longest"
              value={`${stats.longest.originCode}→${stats.longest.divertedToCode || stats.longest.destinationCode}`}
              sub={formatFlightDistance(stats.longest)}
            />
          ) : null}
        </div>
      ) : null}

      {importBanner ? (
        <div className="flex items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--sky)]/40 px-4 py-3 text-sm text-[var(--ink)]">
          <ShieldCheck className="h-4 w-4 text-[var(--coral)]" />
          <span>{importBanner}</span>
        </div>
      ) : null}

      {showCountryReview && onAddVisitedCountries ? (
        <LandedCountriesPanel
          key={countryReview.version}
          candidates={landedCountries}
          saving={saving}
          onDismiss={closeCountryReview}
          onConfirm={(countries) => {
            if (saving) return;
            closeCountryReview();
            void Promise.resolve(onAddVisitedCountries(countries)).then((saved) => {
              if (saved) {
                setCountryBanner(`Added ${countries.length} visited ${countries.length === 1 ? "country" : "countries"} to your passport.`);
              } else {
                setFlightActionMessage({ kind: "error", text: "Could not add these countries. Please retry the save." });
              }
            }).catch(() => setFlightActionMessage({ kind: "error", text: "Could not add these countries. Please retry the save." }));
          }}
        />
      ) : null}
      {countryBanner ? (
        <p role="status" className="rounded-2xl border border-[var(--line)] bg-[var(--sky)]/40 px-4 py-3 text-sm text-[var(--ink)]">
          {countryBanner}
        </p>
      ) : null}
      {flightActionMessage ? (
        <p
          role={flightActionMessage.kind === "error" ? "alert" : "status"}
          className="rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] px-4 py-3 text-sm text-[var(--ink)]"
        >
          {flightActionMessage.text}
        </p>
      ) : null}

      {visibleLegs.length === 0 ? (
        <div className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] px-5 py-8 text-center">
          <p className="font-display text-xl text-[var(--ink)]">No flights logged yet.</p>
          <p className="mt-2 text-sm text-[var(--ink-soft)]">Import a flight CSV or add your first flight to start your log.</p>
          {canEdit && onAddLegs ? (
            <button
              type="button"
              onClick={openManualModal}
              className="mt-4 rounded-full bg-[var(--coral)] px-5 py-2.5 text-sm font-semibold text-[#FCF8F2]"
            >
              Log your first flight
            </button>
          ) : null}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-[var(--line)] bg-[var(--paper)]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--line)] bg-[var(--paper-warm)]">
              <tr className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Flight</th>
                <th className="px-4 py-3">Aircraft</th>
                <th className="px-4 py-3 text-right">Distance</th>
                {canEdit && onDeleteLeg ? <th className="px-4 py-3 text-right">Actions</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {(showAllFlights ? visibleLegs : visibleLegs.slice(0, 30)).map((leg) => (
                <tr key={leg.id} className="hover:bg-[var(--paper-warm)]/60">
                  <td className="font-mono-code whitespace-nowrap px-4 py-3 text-xs text-[var(--ink-soft)]">
                    {profile.hideExactDates ? leg.departureDate.slice(0, 4) : leg.departureDate}
                  </td>
                  <td className="font-mono-code whitespace-nowrap px-4 py-3 font-medium text-[var(--ink)]">
                    {leg.originCode} <span className="text-[var(--coral)]">→</span>{" "}
                    {leg.divertedToCode || leg.destinationCode}
                  </td>
                  <td className="px-4 py-3 text-[var(--ink)]">
                    <span className="font-mono-code text-xs">{leg.serviceNumber || leg.carrierCode || "—"}</span>
                    {leg.carrierName ? (
                      <span className="ml-2 text-xs text-[var(--ink-soft)]">{leg.carrierName}</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--ink-soft)]">{leg.equipment || "—"}</td>
                  <td className="font-mono-code whitespace-nowrap px-4 py-3 text-right text-xs text-[var(--ink)]">
                    {formatFlightDistance(leg)}
                  </td>
                  {canEdit && onDeleteLeg ? (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={deletingFlightId !== null}
                        onClick={() => { void handleDeleteFlight(leg); }}
                        aria-label={`Delete flight ${labelForFlight(leg)}`}
                        className="rounded-full border border-[var(--line)] p-2 text-[var(--ink-soft)] hover:border-[var(--coral)] hover:text-[var(--coral)] disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
          {visibleLegs.length > 30 ? (
            <div className="border-t border-[var(--line)] bg-[var(--paper-warm)]/60 px-4 py-3 text-center">
              <button
                type="button"
                onClick={() => setShowAllFlights((v) => !v)}
                className="font-mono-code text-xs uppercase tracking-[0.12em] text-[var(--coral)] hover:underline"
              >
                {showAllFlights
                  ? "Show fewer flights"
                  : `Show all ${visibleLegs.length} flights`}
              </button>
            </div>
          ) : null}
        </div>
      )}

      {importModal && onAddLegs ? (
        <FlightImportPanel
          existingLegs={legs}
          onConfirm={(newLegs, updates) => {
            const updatedExistingLegs = legs.map((leg) => updates?.get(leg) ?? leg);
            const importedLegs = [...newLegs, ...(updates?.values() ?? [])];
            const landedCountries = getEligibleLandedCountriesForImport(
              importedLegs,
              [...updatedExistingLegs, ...newLegs],
              profile.homeCountryCode,
              visitedCountries,
            );
            return onAddLegs(newLegs, updates, { landedCountries });
          }}
          onClose={() => setImportModal(false)}
          onImported={({ format, importedCount, duplicateCount, updateCount, pnrStrippedCount }) => {
            setImportBanner(
              `Imported ${importedCount} flight(s) from ${format.toUpperCase()}` +
                (updateCount > 0 ? ` · updated ${updateCount} saved flight(s)` : "") +
                (duplicateCount > updateCount ? ` · ${duplicateCount - updateCount} duplicate(s) skipped` : "") +
                (pnrStrippedCount > 0 ? ` · ${pnrStrippedCount} PNR code(s) stripped` : ""),
            );
          }}
        />
      ) : null}

      {/* Manual Flight Modal */}
      {manualModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--scrim)]/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Log a flight manually"
        >
          <form
            onSubmit={handleManualSubmit}
            className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display flex items-center gap-2 text-2xl text-[var(--ink)]">
                <Plane className="h-5 w-5 text-[var(--coral)]" /> Log a flight
              </h3>
              <button
                type="button"
                onClick={closeManualModal}
                aria-label="Close flight entry"
                className="rounded-full border border-[var(--line)] p-2 text-[var(--ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-sm text-[var(--ink-soft)]">
              Add the flight number and date first, then choose the airports manually. No flight lookup provider is configured.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor={`${manualFormId}-flight-number`} className="font-mono-code block text-[11px] uppercase text-[var(--ink-soft)]">Flight number</label>
                <input
                  id={`${manualFormId}-flight-number`}
                  type="text"
                  value={flightNum}
                  onChange={(event) => setFlightNum(event.target.value)}
                  autoComplete="off"
                  placeholder="e.g. NH829"
                  className="font-mono-code mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2 text-sm uppercase"
                />
              </div>
              <div>
                <label htmlFor={`${manualFormId}-flight-date`} className="font-mono-code block text-[11px] uppercase text-[var(--ink-soft)]">Flight date</label>
                <input
                  id={`${manualFormId}-flight-date`}
                  type="date"
                  required
                  value={date}
                  onChange={(event) => { setDate(event.target.value); setManualMessage(null); }}
                  className="font-mono-code mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <SearchableCombobox
                label="From airport"
                id={`${manualFormId}-origin`}
                options={airportOptions}
                value={origin}
                onChange={setOrigin}
                placeholder="Search airport"
                required
              />
              <SearchableCombobox
                label="To airport"
                id={`${manualFormId}-destination`}
                options={airportOptions}
                value={dest}
                onChange={setDest}
                placeholder="Search airport"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <SearchableCombobox
                label="Airline (optional)"
                id={`${manualFormId}-airline`}
                options={airlineOptions}
                value={carrier}
                onChange={setCarrier}
                placeholder="Choose airline"
                emptyMessage="No matching airline."
              />
              <div>
                <label htmlFor={`${manualFormId}-aircraft`} className="font-mono-code block text-[11px] uppercase text-[var(--ink-soft)]">
                  Aircraft (optional)
                </label>
                <input
                  id={`${manualFormId}-aircraft`}
                  type="text"
                  value={equipment}
                  onChange={(event) => setEquipment(event.target.value)}
                  placeholder="Aircraft type"
                  className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] p-3">
              <label htmlFor={`${manualFormId}-return-flight`} className="flex items-center gap-2 text-sm text-[var(--ink)]">
                <input
                  id={`${manualFormId}-return-flight`}
                  type="checkbox"
                  checked={returnFlight}
                  onChange={(event) => { setReturnFlight(event.target.checked); setManualMessage(null); }}
                  className="size-4 accent-[var(--coral)]"
                />
                Add a return flight
              </label>
              {returnFlight ? (
                <div className="mt-3 space-y-3">
                  <p className="text-xs text-[var(--ink-soft)]">
                    Return route: {dest || "—"} → {origin || "—"}
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor={`${manualFormId}-return-date`} className="font-mono-code block text-[11px] uppercase text-[var(--ink-soft)]">
                        Return date
                      </label>
                      <input
                        id={`${manualFormId}-return-date`}
                        type="date"
                        required
                        min={date}
                        value={returnDate}
                        onChange={(event) => { setReturnDate(event.target.value); setManualMessage(null); }}
                        className="font-mono-code mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor={`${manualFormId}-return-flight-number`} className="font-mono-code block text-[11px] uppercase text-[var(--ink-soft)]">
                        Return flight number (optional)
                      </label>
                      <input
                        id={`${manualFormId}-return-flight-number`}
                        type="text"
                        value={returnFlightNum}
                        onChange={(event) => setReturnFlightNum(event.target.value)}
                        autoComplete="off"
                        className="font-mono-code mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm uppercase"
                      />
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            {manualMessage ? <p role="status" className="text-sm text-[var(--ink-soft)]">{manualMessage}</p> : null}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="submit"
                disabled={saving}
                onClick={() => { keepOpen.current = false; }}
                className="w-full rounded-full bg-[var(--coral)] py-3 text-sm font-semibold text-[#FCF8F2] disabled:opacity-50"
              >
                Save flight
              </button>
              <button
                type="submit"
                disabled={saving}
                onClick={() => { keepOpen.current = true; }}
                className="w-full rounded-full border border-[var(--line)] bg-[var(--paper-warm)] py-3 text-sm font-semibold text-[var(--ink)] disabled:opacity-50"
              >
                Save &amp; add another
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function LandedCountriesPanel({ candidates, saving, onConfirm, onDismiss }: {
  candidates: ReturnType<typeof getLandedCountries>;
  saving: boolean;
  onConfirm: (countries: { code: string; year: number }[]) => void;
  onDismiss: () => void;
}) {
  const headingId = useId();
  const [checked, setChecked] = useState(() => new Set(
    candidates.filter((candidate) => !candidate.layoverOnly && !candidate.connectionUncertain)
      .map(({ country }) => country.code),
  ));
  const selected = candidates.filter(({ country }) => checked.has(country.code));
  return (
    <section aria-labelledby={headingId} className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-5 sm:p-6">
      <h3 id={headingId} className="font-display text-2xl text-[var(--ink)]">Countries you landed in</h3>
      <p className="mt-1 text-sm text-[var(--ink-soft)]">Confirm the places you visited. Layovers and unclear connections are unchecked by default.</p>
      <ul className="mt-4 grid max-h-80 gap-2 overflow-y-auto p-1 sm:grid-cols-2 lg:grid-cols-3">
        {candidates.map(({ country, landings, firstYear, layoverOnly, connectionUncertain }) => (
          <li key={country.code}>
            <label className="flex h-full cursor-pointer items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2">
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-[var(--coral)]"
                checked={checked.has(country.code)}
                onChange={(event) => {
                  const selected = event.target.checked;
                  setChecked((current) => {
                    const next = new Set(current);
                    if (selected) next.add(country.code);
                    else next.delete(country.code);
                    return next;
                  });
                }}
              />
              <CountryFlag code={country.code} />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[var(--ink)]">{country.name}</span>
                <span className="font-mono-code block text-[11px] text-[var(--ink-soft)]">
                  {landings} {landings === 1 ? "landing" : "landings"} · first {firstYear}
                  {connectionUncertain ? " · Connection timing unclear" : layoverOnly ? " · Layover only" : ""}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={saving || !selected.length}
          onClick={() => onConfirm(selected.map(({ country, visitYear }) => ({ code: country.code, year: visitYear })))}
          className="rounded-full bg-[var(--coral)] px-4 py-2 text-sm font-semibold text-[#FCF8F2] hover:bg-[var(--coral-deep)] disabled:opacity-50"
        >
          Confirm visited ({selected.length})
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-4 py-2 text-sm font-semibold text-[var(--ink)]"
        >
          Not now
        </button>
      </div>
    </section>
  );
}

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] p-4">
      <p className="font-mono-code text-[10.5px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
        {label}
      </p>
      <p className="font-display mt-1 text-2xl text-[var(--ink)]">{value}</p>
      {sub ? <p className="font-mono-code mt-0.5 text-[10.5px] text-[var(--ink-soft)]">{sub}</p> : null}
    </div>
  );
}
