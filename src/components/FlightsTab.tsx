"use client";

import React, { useMemo, useState } from "react";
import { Download, Plane, Plus, ShieldCheck, Upload, X } from "lucide-react";
import { computeFlightDistanceKm } from "@/lib/airports";
import {
  deduplicateFlightLegs,
  exportToOpenFlightsCsv,
  parseFlightCsv,
  type FlightImportResult,
} from "@/lib/importers";
import type { JourneyLeg, Profile } from "@/lib/types";

interface FlightsTabProps {
  profile: Profile;
  legs: JourneyLeg[];
  canEdit?: boolean;
  onAddLegs?: (legs: JourneyLeg[]) => void;
}

const SAMPLE_FLIGHTY_CSV = `Date,Airline,Flight,From,To,Canceled,Diverted To,PNR,Aircraft Type Name,Seat,Seat Type,Cabin Class,Flight Flighty ID
2025-10-14,JL,44,LHR,HND,false,,AB12CD,Airbus A350-1000,12A,Window,Business,demo-fl-1001
2025-10-21,NH,829,NRT,BOM,false,,XY99ZZ,Boeing 787-9,7K,Window,Business,demo-fl-1002
2025-11-02,SQ,423,BOM,SIN,false,,PR44QT,Airbus A350-900,14A,Window,Economy,demo-fl-1003`;

export function FlightsTab({
  profile,
  legs,
  canEdit = false,
  onAddLegs,
}: FlightsTabProps) {
  const [importModal, setImportModal] = useState(false);
  const [manualModal, setManualModal] = useState(false);
  const [preview, setPreview] = useState<FlightImportResult | null>(null);
  const [importBanner, setImportBanner] = useState<string | null>(null);
  const [showAllFlights, setShowAllFlights] = useState(false);

  // Manual flight form state
  const [origin, setOrigin] = useState("BOM");
  const [dest, setDest] = useState("NRT");
  const [carrier, setCarrier] = useState("NH");
  const [flightNum, setFlightNum] = useState("NH829");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [equipment, setEquipment] = useState("Boeing 787-9");

  const visibleLegs = useMemo(
    () => legs.filter((l) => !l.isHidden && l.mode === "flight"),
    [legs],
  );

  const stats = useMemo(() => {
    const totalKm = visibleLegs.reduce((sum, l) => sum + (l.distanceKm || 0), 0);
    const airports = new Set<string>();
    const airlines = new Set<string>();
    const aircraft = new Set<string>();
    let longest: JourneyLeg | null = null;

    for (const leg of visibleLegs) {
      airports.add(leg.originCode.toUpperCase());
      airports.add((leg.divertedToCode || leg.destinationCode).toUpperCase());
      if (leg.carrierName || leg.carrierCode) airlines.add(leg.carrierName || leg.carrierCode || "");
      if (leg.equipment) aircraft.add(leg.equipment);
      if (!longest || leg.distanceKm > longest.distanceKm) longest = leg;
    }

    return {
      totalFlights: visibleLegs.length,
      totalKm: Math.round(totalKm),
      earthLaps: Math.round((totalKm / 40075) * 100) / 100,
      airportsCount: airports.size,
      airlinesCount: airlines.size,
      aircraftCount: aircraft.size,
      longest,
    };
  }, [visibleLegs]);

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPreview(parseFlightCsv(reader.result));
      }
    };
    reader.readAsText(file);
  };

  const handleLoadSampleCsv = () => {
    setPreview(parseFlightCsv(SAMPLE_FLIGHTY_CSV, "flighty"));
  };

  const handleConfirmImport = () => {
    if (!preview || !onAddLegs) return;
    const incoming = preview.rows.filter((r) => r.selected && r.leg).map((r) => r.leg!);
    const { unique, duplicateCount } = deduplicateFlightLegs(legs, incoming);
    if (unique.length > 0) onAddLegs(unique);
    setImportBanner(
      `Imported ${unique.length} flight(s) from ${preview.format.toUpperCase()}` +
        (duplicateCount > 0 ? ` (${duplicateCount} duplicate skipped)` : "") +
        (preview.pnrStrippedCount > 0 ? ` · ${preview.pnrStrippedCount} PNR code(s) stripped` : ""),
    );
    setPreview(null);
    setImportModal(false);
  };

  const handleExportOpenFlights = () => {
    const legsToExport =
      profile.hideExactDates && !canEdit
        ? visibleLegs.map((leg) => ({
            ...leg,
            departureDate: leg.departureDate.slice(0, 4),
            departureTime: undefined,
          }))
        : visibleLegs;
    const csv = exportToOpenFlightsCsv(legsToExport);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${profile.username}-flights-openflights.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddLegs) return;
    const orig = origin.trim().toUpperCase();
    const dst = dest.trim().toUpperCase();
    const leg: JourneyLeg = {
      id: `manual-${Date.now()}`,
      mode: "flight",
      originCode: orig,
      destinationCode: dst,
      carrierCode: carrier.trim().toUpperCase() || undefined,
      serviceNumber: flightNum.trim().toUpperCase() || undefined,
      equipment: equipment.trim() || undefined,
      distanceKm: computeFlightDistanceKm(orig, dst),
      departureDate: date,
      source: "manual",
    };
    onAddLegs([leg]);
    setManualModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Flight Stats Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Flights" value={stats.totalFlights} />
        <StatCard label="Distance" value={`${stats.totalKm.toLocaleString("en-US")} km`} />
        <StatCard label="Earth laps" value={`${stats.earthLaps}×`} />
        <StatCard label="Airports" value={stats.airportsCount} />
        <StatCard label="Airlines" value={stats.airlinesCount} />
        <StatCard
          label="Longest"
          value={
            stats.longest
              ? `${stats.longest.originCode}→${stats.longest.destinationCode}`
              : "—"
          }
          sub={stats.longest ? `${stats.longest.distanceKm.toLocaleString("en-US")} km` : undefined}
        />
      </div>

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
                onClick={() => setManualModal(true)}
                className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper)] px-4 py-2 text-[11px] uppercase tracking-[0.1em] text-[var(--ink)]"
              >
                <Plus className="h-3.5 w-3.5" /> Log flight
              </button>
            </>
          ) : null}
        </div>
        <button
          type="button"
          onClick={handleExportOpenFlights}
          className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper-warm)] px-3.5 py-2 text-[11px] uppercase tracking-[0.1em] text-[var(--ink-soft)] hover:text-[var(--ink)]"
        >
          <Download className="h-3.5 w-3.5" /> Export OpenFlights CSV
        </button>
      </div>

      {importBanner ? (
        <div className="flex items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--sky)]/40 px-4 py-3 text-sm text-[var(--ink)]">
          <ShieldCheck className="h-4 w-4 text-[var(--coral)]" />
          <span>{importBanner}</span>
        </div>
      ) : null}

      {/* Flight Log Table */}
      <div className="overflow-x-auto rounded-3xl border border-[var(--line)] bg-[var(--paper)]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--line)] bg-[var(--paper-warm)]">
            <tr className="font-mono-code text-[11px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Route</th>
              <th className="px-4 py-3">Flight</th>
              <th className="px-4 py-3">Aircraft</th>
              <th className="px-4 py-3 text-right">Distance</th>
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
                  {leg.distanceKm.toLocaleString("en-US")} km
                </td>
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

      {/* CSV Import Modal */}
      {importModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#202D48]/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Import flights CSV"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--coral)]">
                  FLIGHTY · OPENFLIGHTS · MYFLIGHTRADAR24
                </p>
                <h3 className="font-display text-2xl text-[var(--ink)]">Import your flight log</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setImportModal(false);
                  setPreview(null);
                }}
                className="rounded-full border border-[var(--line)] p-2 text-[var(--ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-2 text-sm text-[var(--ink-soft)]">
              Upload a CSV export from Flighty, OpenFlights, or myFlightradar24. We match columns by
              header name, skip canceled flights, and strip PNR booking codes automatically.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <label className="cursor-pointer rounded-full bg-[var(--coral)] px-4 py-2 text-xs font-semibold text-[#FCF8F2]">
                Select CSV file
                <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} className="hidden" />
              </label>
              <button
                type="button"
                onClick={handleLoadSampleCsv}
                className="font-mono-code rounded-full border border-[var(--line)] bg-[var(--paper-warm)] px-4 py-2 text-[11px] uppercase tracking-[0.1em] text-[var(--ink)]"
              >
                Try sample Flighty CSV
              </button>
            </div>

            {preview ? (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap gap-3 rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] p-3.5 text-xs">
                  <span className="font-mono-code uppercase text-[var(--ink)]">
                    Format: <strong>{preview.format}</strong>
                  </span>
                  <span>Ready: <strong>{preview.importedCount}</strong></span>
                  <span>Skipped: <strong>{preview.skippedCount}</strong></span>
                  <span>Warnings: <strong>{preview.warningCount}</strong></span>
                  <span className="text-[var(--coral)]">
                    PNRs stripped: <strong>{preview.pnrStrippedCount}</strong>
                  </span>
                </div>

                <div className="max-h-56 overflow-y-auto rounded-2xl border border-[var(--line)]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[var(--paper-warm)] font-mono-code uppercase text-[var(--ink-soft)]">
                      <tr>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Route</th>
                        <th className="px-3 py-2">Flight</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {preview.rows.map((r) => (
                        <tr key={r.rowIndex}>
                          <td className="font-mono-code px-3 py-2">{r.leg?.departureDate || "—"}</td>
                          <td className="font-mono-code px-3 py-2">
                            {r.leg ? `${r.leg.originCode} → ${r.leg.divertedToCode || r.leg.destinationCode}` : "—"}
                          </td>
                          <td className="font-mono-code px-3 py-2">{r.leg?.serviceNumber || "—"}</td>
                          <td className="px-3 py-2">{r.warning || "Ready"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <button
                  type="button"
                  onClick={handleConfirmImport}
                  className="w-full rounded-full bg-[var(--coral)] py-3 text-sm font-semibold text-[#FCF8F2] hover:bg-[var(--coral-deep)]"
                >
                  Import {preview.importedCount} flight(s)
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Manual Flight Modal */}
      {manualModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#202D48]/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Log a flight manually"
        >
          <form
            onSubmit={handleManualSubmit}
            className="w-full max-w-md space-y-4 rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display flex items-center gap-2 text-2xl text-[var(--ink)]">
                <Plane className="h-5 w-5 text-[var(--coral)]" /> Log a flight
              </h3>
              <button
                type="button"
                onClick={() => setManualModal(false)}
                className="rounded-full border border-[var(--line)] p-2 text-[var(--ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-mono-code block text-[11px] uppercase text-[var(--ink-soft)]">
                  From (IATA)
                </label>
                <input
                  type="text"
                  required
                  maxLength={4}
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  className="font-mono-code mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2 text-sm uppercase"
                />
              </div>
              <div>
                <label className="font-mono-code block text-[11px] uppercase text-[var(--ink-soft)]">
                  To (IATA)
                </label>
                <input
                  type="text"
                  required
                  maxLength={4}
                  value={dest}
                  onChange={(e) => setDest(e.target.value)}
                  className="font-mono-code mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2 text-sm uppercase"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-mono-code block text-[11px] uppercase text-[var(--ink-soft)]">
                  Flight #
                </label>
                <input
                  type="text"
                  value={flightNum}
                  onChange={(e) => setFlightNum(e.target.value)}
                  className="font-mono-code mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2 text-sm uppercase"
                />
              </div>
              <div>
                <label className="font-mono-code block text-[11px] uppercase text-[var(--ink-soft)]">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="font-mono-code mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-mono-code block text-[11px] uppercase text-[var(--ink-soft)]">
                  Airline code
                </label>
                <input
                  type="text"
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                  className="font-mono-code mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2 text-sm uppercase"
                />
              </div>
              <div>
                <label className="font-mono-code block text-[11px] uppercase text-[var(--ink-soft)]">
                  Aircraft
                </label>
                <input
                  type="text"
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-full bg-[var(--coral)] py-3 text-sm font-semibold text-[#FCF8F2]"
            >
              Add to flight log
            </button>
          </form>
        </div>
      ) : null}
    </div>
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
