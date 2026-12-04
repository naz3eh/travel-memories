"use client";

import React, { useId, useRef, useState } from "react";
import { CountryFlag } from "@/components/CountryFlag";
import Link from "next/link";
import { Calendar, MapPin, Pencil, Plus, Share2, Trash2, X } from "lucide-react";
import { COUNTRIES, getCountryByCode } from "@/lib/countries";
import { isMemoryIdVersion7 } from "@/lib/memory-identity";
import type { Memory, Profile } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MemoryPhoto } from "@/components/MemoryPhoto";
import { MemoryPhotoField } from "@/components/MemoryPhotoField";

interface MemoriesTabProps {
  profile: Profile;
  memories: Memory[];
  canEdit?: boolean;
  onAddMemory?: (memory: Omit<Memory, "id" | "serialNumber">) => Promise<Memory | null>;
  onUpdateMemory?: (memoryId: string, patch: Partial<Omit<Memory, "id" | "serialNumber">>) => Promise<Memory | null>;
  onDeleteMemory?: (memoryId: string) => Promise<boolean>;
  /** A save is in flight, so new photos are uploading. */
  uploading?: boolean;
}

export function MemoriesTab({
  profile,
  memories,
  canEdit = false,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
  uploading = false,
}: MemoriesTabProps) {
  const [openModal, setOpenModal] = useState(false);
  const [editing, setEditing] = useState<Memory | null>(null);
  const memoryOpener = useRef<HTMLElement | null>(null);
  const openMemoryModal = (memory: Memory | null = null) => {
    memoryOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setEditing(memory);
    setTitle(memory?.title ?? "");
    setPlaceName(memory?.placeName ?? "");
    setCountryCode(memory?.countryCode ?? "JP");
    setVisitedDate(memory?.visitedDate ?? new Date().toISOString().slice(0, 10));
    setNote(memory?.note ?? "");
    setPhotoUrl(memory?.photoUrl);
    setPhotoBusy(false);
    setOpenModal(true);
  };
  const fieldId = useId();
  const [title, setTitle] = useState("");
  const [placeName, setPlaceName] = useState("");
  const [countryCode, setCountryCode] = useState("JP");
  const [visitedDate, setVisitedDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  const visibleMemories = memories.filter((m) => !m.isHidden);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Never save while a picked photo is still being prepared (it would be lost).
    if (!title.trim() || saving || photoBusy) return;
    const fields = {
      title: title.trim(),
      placeName: placeName.trim() || getCountryByCode(countryCode)?.name || countryCode,
      countryCode,
      visitedDate,
      note: note.trim(),
      photoUrl,
    };
    const save = editing ? onUpdateMemory && (() => onUpdateMemory(editing.id, fields)) : onAddMemory && (() => onAddMemory(fields));
    if (!save) return;
    setSaving(true);
    const saved = await save();
    setSaving(false);
    if (saved) setOpenModal(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {visibleMemories.length > 0 ? <div>
          <p className="font-mono-code text-xs uppercase tracking-[0.12em] text-[var(--ink-soft)]">
            {visibleMemories.length} COLLECTIBLE MEMORIES · PROOF YOU WERE THERE
          </p>
        </div> : null}
        {visibleMemories.length > 0 && canEdit && onAddMemory ? (
          <Button
            type="button"
            onClick={() => openMemoryModal()}
            variant="accent" size="sm"
          >
            <Plus className="h-3.5 w-3.5" /> Add memory
          </Button>
        ) : null}
      </div>

      {visibleMemories.length === 0 ? (
        <Card className="flex flex-wrap items-center justify-between gap-4 border-dashed border-[var(--rule)] bg-[var(--paper-warm)] p-6">
          <p className="font-display text-lg text-[var(--ink)]">No memories yet. Save a favorite moment from your travels.</p>
          {canEdit && onAddMemory ? (
            <Button
              type="button"
              onClick={() => openMemoryModal()}
              variant="accent" size="sm" className="min-h-11"
            >
              <Plus className="h-3.5 w-3.5" /> Add memory
            </Button>
          ) : null}
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleMemories.map((mem) => {
            const country = getCountryByCode(mem.countryCode);
            const serialPadded = String(mem.serialNumber).padStart(4, "0");
            return (
              <article
                key={mem.id}
                className="group flex flex-col overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--paper)] shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative h-48 overflow-hidden bg-[var(--paper-warm)]">
                  <MemoryPhoto memory={mem} profileId={profile.id} uploading={uploading}
                    className="transition duration-300 group-hover:scale-105" />
                  <Badge variant="overlay" className="absolute left-3 top-3">
                    Memory #{serialPadded}
                  </Badge>
                  {canEdit && onUpdateMemory ? (
                    <button
                      type="button"
                      aria-label={`Edit memory ${mem.title}`}
                      title="Edit memory"
                      onClick={() => openMemoryModal(mem)}
                      className={`absolute top-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--rule)] bg-[var(--paper)] text-[var(--ink)] shadow-sm hover:text-[var(--coral)] ${onDeleteMemory ? "right-16" : "right-3"}`}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null}
                  {canEdit && onDeleteMemory ? (
                    <button
                      type="button"
                      aria-label={`Delete memory ${mem.title}`}
                      title="Delete memory"
                      onClick={() => {
                        if (window.confirm(`Delete “${mem.title}” from your memories? This cannot be undone.`)) {
                          void onDeleteMemory(mem.id);
                        }
                      }}
                      className="absolute right-3 top-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--rule)] bg-[var(--paper)] text-[var(--ink)] shadow-sm hover:text-[var(--coral)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                  <div className="space-y-1.5">
                    <h3 className="font-display text-xl leading-snug text-[var(--ink)]">
                      {mem.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-soft)]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[var(--coral)]" />
                        <CountryFlag code={country?.code} /> {mem.placeName}
                      </span>
                      <span className="font-mono-code inline-flex items-center gap-1 text-[11px]">
                        <Calendar className="h-3 w-3" />
                        {profile.hideExactDates
                          ? (mem.visitedDate || "").slice(0, 4) || "—"
                          : mem.visitedDate || "—"}
                      </span>
                    </div>
                    {mem.note ? (
                      <p className="pt-1 text-sm leading-relaxed text-[var(--ink-soft)]">
                        {mem.note}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between border-t border-dashed border-[var(--line)] pt-3">
                    <span className="font-mono-code text-[10.5px] uppercase tracking-[0.1em] text-[var(--ink-soft)]">
                      @{profile.username}
                    </span>
                    <Link prefetch={false} href={`/@${profile.username}/memory/${isMemoryIdVersion7(mem.id) ? mem.id : mem.serialNumber}`}
                      className="font-mono-code inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.1em] text-[var(--coral)] hover:underline"
                    >
                      <Share2 className="h-3 w-3" /> Open card
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add Memory Modal */}
      <Dialog open={openModal} onOpenChange={setOpenModal}>
        <DialogContent
          aria-describedby={undefined}
          aria-labelledby={undefined}
          aria-label={editing ? "Edit travel memory" : "Add a travel memory"}
          onCloseAutoFocus={(event) => { event.preventDefault(); memoryOpener.current?.focus(); }}
          onInteractOutside={(event) => event.preventDefault()}
          className="max-h-[90vh] max-w-lg overflow-y-auto p-6"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--coral)]">
                  {editing ? "EDIT TRAVEL MEMORY" : "MINT A TRAVEL MEMORY"}
                </p>
                <DialogTitle className="font-display text-2xl text-[var(--ink)]">Proof you were there</DialogTitle>
              </div>
              <Button
                type="button"
                onClick={() => setOpenModal(false)}
                aria-label="Close memory form"
                variant="outline" size="icon" className="bg-transparent"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div>
              <Label variant="field" htmlFor={`${fieldId}-title`}>
                Title
              </Label>
              <Input
                id={`${fieldId}-title`}
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Dawn ramen in Shinjuku"
                className="mt-1 px-3.5"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label variant="field" htmlFor={`${fieldId}-country`}>
                  Country
                </Label>
                <select
                  id={`${fieldId}-country`}
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3 py-2.5 text-sm text-[var(--ink)]"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label variant="field" htmlFor={`${fieldId}-date`}>
                  Date
                </Label>
                <Input
                  id={`${fieldId}-date`}
                  type="date"
                  required
                  value={visitedDate}
                  onChange={(e) => setVisitedDate(e.target.value)}
                  className="font-mono-code mt-1"
                />
              </div>
            </div>

            <div>
              <Label variant="field" htmlFor={`${fieldId}-place`}>
                Place
              </Label>
              <Input
                id={`${fieldId}-place`}
                type="text"
                value={placeName}
                onChange={(e) => setPlaceName(e.target.value)}
                placeholder="Kyoto, Japan"
                className="mt-1 px-3.5"
              />
            </div>

            <div>
              <Label variant="field" htmlFor={`${fieldId}-note`}>
                Note
              </Label>
              <textarea
                id={`${fieldId}-note`}
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What made this moment stick?"
                className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper-warm)] px-3.5 py-2.5 text-sm text-[var(--ink)]"
              />
            </div>

            <div>
              <Label variant="field" htmlFor={`${fieldId}-photo`}>
                Photo (optional)
              </Label>
              <MemoryPhotoField id={`${fieldId}-photo`} value={photoUrl} onChange={setPhotoUrl} onBusyChange={setPhotoBusy} />
            </div>

            <Button
              type="submit"
              disabled={saving || photoBusy}
              variant="accent" size="lg"
            >
              {editing ? "Save changes" : "Mint memory"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
