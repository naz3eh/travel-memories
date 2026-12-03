"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { getFlightCountryCount } from "@/lib/flight-countries";
import { parseFlightCsv, prepareFlightImport, type FlightImportResult } from "@/lib/importers";
import type { JourneyLeg } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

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
  const confirming = useRef(false);
  const importRequest = useRef(0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const instructionsId = useId();
  const fileInputId = useId();

  const { unique, duplicateCount, updates, rows } = useMemo(
    () => prepareFlightImport(preview, existingLegs),
    [existingLegs, preview],
  );
  const updateCount = updates?.size ?? 0;
  // Invalid rows fail validation but aren't deliberately skipped like canceled flights.
  const invalidRows = useMemo(
    () => preview?.rows.filter((row) => !row.selected && row.skippedReason !== "Canceled flight skipped") ?? [],
    [preview],
  );
  const { previewFlightCount, previewCountryCount } = useMemo(() => {
    const flights = preview?.rows.flatMap((row) => row.selected && row.leg ? [row.leg] : []) ?? [];
    return { previewFlightCount: flights.length, previewCountryCount: getFlightCountryCount(flights) };
  }, [preview]);

  // Return focus to the opener ourselves: Radix's own restore can capture the
  // dialog's close button when Strict Mode mounts effects twice.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => { if (opener?.isConnected) opener.focus({ preventScroll: true }); };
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
    importRequest.current += 1;
    setPreview(null);
    setImportError(null);
    onClose();
  };

  const handleConfirm = () => {
    if (confirming.current || !preview || (!unique.length && !updateCount)) return;
    confirming.current = true;
    const summary = {
      format: preview.format,
      importedCount: unique.length,
      duplicateCount,
      updateCount,
      pnrStrippedCount: preview.pnrStrippedCount,
    };
    let result: boolean | void | Promise<boolean | void>;
    try {
      result = onConfirm(unique, updates);
    } catch {
      result = false;
    }
    if (result && typeof result === "object" && "then" in result) {
      handleClose();
      void Promise.resolve(result).then((saved) => {
        if (saved !== false) onImported?.(summary);
      }).catch(() => undefined).finally(() => { confirming.current = false; });
      return;
    }
    confirming.current = false;
    if (result === false) {
      setImportError("Could not save these flights. Please try again.");
      return;
    }
    onImported?.(summary);
    handleClose();
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) handleClose(); }}>
    {/* Above the paper texture, as the native top-layer dialog was. Focus returns to the opener on close. */}
    <DialogContent
      aria-describedby={undefined}
      aria-labelledby={undefined}
      aria-label="Import flights CSV"
      onOpenAutoFocus={(event) => { event.preventDefault(); closeRef.current?.focus(); }}
      onCloseAutoFocus={(event) => event.preventDefault()}
      overlayClassName="z-[70]"
      className="z-[70] max-h-[90vh] max-w-2xl overflow-y-auto overscroll-contain p-6"
    >
      <div>
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--coral)]">
              FLIGHTY · OPENFLIGHTS · MYFLIGHTRADAR24
            </p>
            <DialogTitle className="font-display text-2xl text-[var(--ink)]">Import your flight log</DialogTitle>
          </div>
          <Button
            ref={closeRef}
            type="button"
            variant="outline"
            size="icon"
            onClick={handleClose}
            aria-label="Close flight import"
            className="bg-transparent disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </Button>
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
            className="cursor-pointer rounded-full bg-[var(--coral)] px-4 py-2 text-xs font-semibold text-[#FCF8F2] focus-within:outline-2 focus-within:outline-offset-[5px] focus-within:outline-[var(--ring)]"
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

            {invalidRows.length ? (
              <div role="alert" className="rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] p-3.5 text-xs">
                <p className="font-semibold text-[var(--ink)]">
                  {invalidRows.length} {invalidRows.length === 1 ? "row" : "rows"} can’t be imported:
                </p>
                <ul className="mt-1 list-inside list-disc space-y-0.5 text-[var(--ink-soft)]">
                  {invalidRows.map((row) => (
                    <li key={row.rowIndex}>
                      Row {row.rowIndex + 1}
                      {row.flight
                        ? ` (${[row.flight.departureDate,
                            row.flight.originCode && row.flight.destinationCode
                              ? `${row.flight.originCode} → ${row.flight.destinationCode}`
                              : null,
                            row.flight.serviceNumber].filter(Boolean).join(", ")})`
                        : ""}
                      : {row.skippedReason}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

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

            <Button
              type="button"
              variant="accent"
              size="lg"
              disabled={!unique.length && !updateCount}
              onClick={handleConfirm}
              className="disabled:opacity-50"
            >
              {unique.length || !updateCount
                ? invalidRows.length ? `Import the ${unique.length} valid rows` : `Import ${unique.length} flight(s)`
                : `Update ${updateCount} saved flight(s)`}
            </Button>
          </div>
        ) : null}
      </div>
    </DialogContent>
    </Dialog>
  );
}
