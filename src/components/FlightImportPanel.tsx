"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { parseFlightCsv, prepareFlightImport, type FlightImportResult } from "@/lib/importers";
import { findAirport } from "@/lib/airports";
import type { JourneyLeg } from "@/lib/types";

export interface FlightImportPanelProps {
  existingLegs: JourneyLeg[];
  onConfirm: (
    newLegs: JourneyLeg[],
    existingUpdates?: ReadonlyMap<JourneyLeg, JourneyLeg>,
  ) => boolean | void | Promise<boolean | void>;
  onClose: () => void;
  onImported?: (summary: {
    format: string;
    importedCount: number;
    duplicateCount: number;
    updateCount: number;
    pnrStrippedCount: number;
  }) => void;
}

export function FlightImportPanel({ existingLegs, onConfirm, onClose, onImported }: FlightImportPanelProps) {
  const [preview, setPreview] = useState<FlightImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const importRequest = useRef(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const instructionsId = useId();
  const fileInputId = useId();

  const { unique, duplicateCount, updates, rows } = useMemo(
    () => prepareFlightImport(preview, existingLegs),
    [existingLegs, preview],
  );
  const updateCount = updates?.size ?? 0;
  const { previewFlightCount, previewCountryCount } = useMemo(() => {
    const flights = preview?.rows.flatMap((row) => row.selected && row.leg ? [row.leg] : []) ?? [];
    const countries = new Set<string>();
    for (const leg of flights) {
      const originCountry = leg.originCountryCode ?? findAirport(leg.originCode)?.countryCode;
      const destinationCountry = leg.destinationCountryCode ?? findAirport(leg.destinationCode)?.countryCode;
      if (originCountry) countries.add(originCountry);
      if (destinationCountry) countries.add(destinationCountry);
    }
    return { previewFlightCount: flights.length, previewCountryCount: countries.size };
  }, [preview]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog?.showModal();
    closeRef.current?.focus();
    return () => {
      dialog?.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  const handleCsvFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";
    const request = ++importRequest.current;
    setPreview(null);
    setImportError(null);
    try {
      const csv = await file.text();
      if (request === importRequest.current) setPreview(parseFlightCsv(csv));
    } catch {
      if (request === importRequest.current) setImportError("Could not read this file. Try selecting it again.");
    }
  };

  const handleClose = () => {
    if (saving) return;
    importRequest.current += 1;
    setPreview(null);
    setImportError(null);
    onClose();
  };

  const handleConfirm = async () => {
    if (saving || !preview || (!unique.length && !updateCount)) return;
    setSaving(true);
    let saved: boolean | void;
    try {
      saved = await onConfirm(unique, updates);
    } catch {
      saved = false;
    }
    setSaving(false);
    if (saved === false) {
      setImportError("Could not save these flights. Please try again.");
      return;
    }
    onImported?.({
      format: preview.format,
      importedCount: unique.length,
      duplicateCount,
      updateCount,
      pnrStrippedCount: preview.pnrStrippedCount,
    });
    handleClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto overscroll-contain rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 text-[var(--ink)] shadow-2xl backdrop:bg-[#202D48]/65 backdrop:backdrop-blur-sm"
      aria-modal="true"
      aria-label="Import flights CSV"
      onCancel={(event) => { event.preventDefault(); if (!saving) handleClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget && !saving) handleClose(); }}
    >
      <div>
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--coral)]">
              FLIGHTY · OPENFLIGHTS · MYFLIGHTRADAR24
            </p>
            <h3 className="font-display text-2xl text-[var(--ink)]">Import your flight log</h3>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={handleClose}
            disabled={saving}
            aria-label="Close flight import"
            className="rounded-full border border-[var(--line)] p-2 text-[var(--ink)] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-sm text-[var(--ink-soft)]">
          Upload a CSV export from Flighty, OpenFlights, or myFlightradar24. We match columns by
          header name, skip canceled flights, and strip PNR booking codes automatically.
        </p>

        <div
          id={instructionsId}
          className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] p-3 text-sm text-[var(--ink)]"
        >
          <p className="font-semibold">Export from Flighty</p>
          <ol className="mt-1 list-inside list-decimal space-y-1 text-[var(--ink-soft)]">
            <li>Open Flighty Settings.</li>
            <li>Choose Export flights.</li>
            <li>Save the CSV, then upload it below.</li>
          </ol>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <label
            htmlFor={fileInputId}
            className="cursor-pointer rounded-full bg-[var(--coral)] px-4 py-2 text-xs font-semibold text-[#FCF8F2] focus-within:ring-2 focus-within:ring-[var(--ink)]"
          >
            Select CSV file
            <input
              id={fileInputId}
              type="file"
              accept=".csv,text/csv"
              aria-describedby={instructionsId}
              onChange={handleCsvFile}
              className="sr-only"
            />
          </label>
        </div>

        {importError || preview?.error ? (
          <p role="alert" className="mt-4 text-sm text-[var(--coral-deep)]">
            {importError || preview?.error}
          </p>
        ) : null}

        {preview && !preview.error ? (
          <div className="mt-5 space-y-4">
            <p role="status" className="text-sm font-semibold text-[var(--ink)]">
              {previewFlightCount} {previewFlightCount === 1 ? "flight" : "flights"} · {previewCountryCount}{" "}
              {previewCountryCount === 1 ? "country" : "countries"} found
            </p>
            <div className="flex flex-wrap gap-3 rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] p-3.5 text-xs">
              <span className="font-mono-code uppercase text-[var(--ink)]">
                Format: <strong>{preview.format}</strong>
              </span>
              <span>Ready: <strong>{unique.length}</strong></span>
              <span>Skipped: <strong>{preview.skippedCount}</strong></span>
              {duplicateCount > 0 ? <span>Duplicates: <strong>{duplicateCount}</strong></span> : null}
              {updateCount > 0 ? <span>Flight updates: <strong>{updateCount}</strong></span> : null}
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
                  {rows.map((row) => (
                    <tr key={row.rowIndex}>
                      <td className="font-mono-code px-3 py-2">{row.flight?.departureDate || "—"}</td>
                      <td className="font-mono-code px-3 py-2">
                        {row.flight?.originCode && row.flight.destinationCode
                          ? `${row.flight.originCode} → ${row.flight.destinationCode}`
                          : "—"}
                      </td>
                      <td className="font-mono-code px-3 py-2">{row.flight?.serviceNumber || "—"}</td>
                      <td className="px-3 py-2">{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              disabled={saving || (!unique.length && !updateCount)}
              onClick={handleConfirm}
              className="w-full rounded-full bg-[var(--coral)] py-3 text-sm font-semibold text-[#FCF8F2] hover:bg-[var(--coral-deep)] disabled:opacity-50"
            >
              {unique.length || !updateCount ? `Import ${unique.length} flight(s)` : `Update ${updateCount} saved flight(s)`}
            </button>
          </div>
        ) : null}
      </div>
    </dialog>
  );
}
