"use client";

import React from "react";
import { CountryFlag } from "@/components/CountryFlag";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, MapPin } from "lucide-react";
import { findMemoryByRoute } from "@/lib/memory-identity";
import { usePassports } from "@/lib/passport-store";
import { getCountryByCode } from "@/lib/countries";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function MemoryDetailClient() {
  const params = useParams<{ username: string; serial: string }>();
  const { getPassport, activeUsername } = usePassports();
  const username = decodeURIComponent(params.username || "demo");
  const serialNum = Number(params.serial);
  const passport = getPassport(username);
  const isOwner = Boolean(passport && activeUsername === passport.profile.username);
  const isPrivateBlocked = Boolean(passport && passport.profile.visibility === "private" && !isOwner);
  const visibleMemories = passport?.memories.filter((item) => isOwner || !item.isHidden) ?? [];
  // Memory pages stay off real passports until custom photo upload ships (PR #32).
  const memoriesShown = Boolean(passport?.profile.id.startsWith("demo-"));
  const memory = isPrivateBlocked || !memoriesShown ? undefined : findMemoryByRoute(visibleMemories, params.serial);
  const memoryNotFoundMessage = /^\d+$/.test(params.serial)
    ? `Memory #${String(serialNum || 0).padStart(4, "0")} isn't in this passport`
    : "This memory isn't in this passport";

  if (!passport || isPrivateBlocked || !memory) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-20 text-center">
        <p className="font-mono-code text-xs uppercase tracking-[0.14em] text-[var(--coral)]">
          {isPrivateBlocked ? "PRIVATE PASSPORT" : "MEMORY NOT FOUND"}
        </p>
        <h1 className="font-display mt-2 text-3xl text-[var(--ink)]">
          {isPrivateBlocked
            ? `@${passport?.profile.username}'s passport is private`
            : memoryNotFoundMessage}
        </h1>
        <Link prefetch={false} href={`/@${username}`}
          className="font-mono-code mt-6 inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-5 py-2.5 text-xs uppercase tracking-[0.1em] text-[var(--ink)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to @{username}
        </Link>
      </main>
    );
  }

  const country = getCountryByCode(memory.countryCode);
  const serialPadded = String(memory.serialNumber).padStart(4, "0");

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Link prefetch={false} href={`/@${passport.profile.username}`}
        className="font-mono-code inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.12em] text-[var(--ink-soft)] hover:text-[var(--ink)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to @{passport.profile.username}&apos;s passport
      </Link>

      <Card asChild className="mt-6 overflow-hidden shadow-xl"><article>
        <div className="relative aspect-[16/10] w-full bg-[var(--paper-warm)]">
          <img
            src={memory.photoUrl || "/assets/samples/kyoto.jpg"}
            alt={memory.title}
            className="h-full w-full object-cover"
          />
          <Badge variant="overlay" className="absolute left-4 top-4 px-3 text-xs tracking-[0.14em]">
            Memory #{serialPadded}
          </Badge>
        </div>

        <div className="space-y-4 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="wordmark text-lg text-[var(--ink)]">Travel Memories</span>
            <span className="font-mono-code text-xs uppercase tracking-[0.12em] text-[var(--coral)]">
              Proof I was there
            </span>
          </div>

          <h1 className="font-display text-3xl text-[var(--ink)] sm:text-4xl">{memory.title}</h1>

          <div className="flex flex-wrap gap-4 text-sm text-[var(--ink-soft)]">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[var(--coral)]" />
              <CountryFlag code={country?.code} /> {memory.placeName}
            </span>
            <span className="font-mono-code inline-flex items-center gap-1.5 text-xs">
              <Calendar className="h-4 w-4" />
              {passport.profile.hideExactDates
                ? (memory.visitedDate || "").slice(0, 4) || "—"
                : memory.visitedDate || "—"}
            </span>
          </div>

          {memory.note ? (
            <p className="border-t border-dashed border-[var(--line)] pt-4 text-base leading-relaxed text-[var(--ink)]">
              {memory.note}
            </p>
          ) : null}

          <div className="flex items-center justify-between border-t border-[var(--line)] pt-4 text-xs text-[var(--ink-soft)]">
            <span className="font-mono-code uppercase tracking-[0.1em]">
              Collected by {passport.profile.displayName} (@{passport.profile.username})
            </span>
            <span className="font-mono-code uppercase">#{serialPadded}</span>
          </div>
        </div>
      </article></Card>
    </main>
  );
}
