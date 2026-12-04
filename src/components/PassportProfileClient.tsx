"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { CountryFlag } from "@/components/CountryFlag";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeftRight, Lock, Plus, Share2, Upload } from "lucide-react";
import { ALL_CONTINENTS, getCountryByCode } from "@/lib/countries";
import { getMostRecentVisitedCountryCode } from "@/lib/most-recent-visited-country";
import { calculateTravellerScore } from "@/lib/scoring";
import { usePassports } from "@/lib/passport-store";
import { ProfileGlobe } from "@/components/ProfileGlobe";
import { ProfileStat } from "@/components/ProfileStat";
import { PassportBooklet } from "@/components/PassportBooklet";
import { OwnerShareCardRepair } from "@/components/OwnerShareCardRepair";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import type { TravellerPassportData } from "@/lib/types";
const MemoriesTab = dynamic(() => import("./MemoriesTab").then(module => module.MemoriesTab));
const FlightsTab = dynamic(() => import("./FlightsTab").then(module => module.FlightsTab));
const TravellerClassReveal = dynamic(() => import("./TravellerClassReveal").then(module => module.TravellerClassReveal));
const StampUploadStudio = dynamic(() => import("./StampUploadStudio").then(module => module.StampUploadStudio));
const ShareCardModal = dynamic(() => import("./ShareCardModal").then(module => module.ShareCardModal));

type TabId = "stamps" | "memories" | "flights" | "score";

export function PassportProfileClient({ username, reveal = false, publicPassport }: {
  username: string;
  reveal?: boolean;
  /** Server-loaded read-only passport for visitors; the owner's own live data takes precedence. */
  publicPassport?: TravellerPassportData;
}) {
  const [queryReveal, setQueryReveal] = useState(false);
  useEffect(() => {
    setQueryReveal(new URLSearchParams(window.location.search).get("reveal") === "1");
  }, [username]);
  const {
    ready,
    accountEnabled,
    accountLoadFailed,
    getPassport,
    activeUsername,
    addStamp,
    addMemory,
    updateMemory,
    savePending,
    deleteStamp,
    deleteMemory,
    addFlightLegs,
    deleteFlightLeg,
    addVisitedCountries,
  } = usePassports();

  const [tab, setTab] = useState<TabId>("stamps");
  const [showUpload, setShowUpload] = useState(false);
  const uploadTriggerRef = useRef<HTMLButtonElement | null>(null);
  const openUpload = (trigger: HTMLButtonElement) => {
    uploadTriggerRef.current = trigger;
    setShowUpload(true);
  };
  const [lastSavedStampId, setLastSavedStampId] = useState<string | null>(null);
  const [showShare, setShowShare] = useState(false);

  const data = getPassport(username) ?? publicPassport ?? null;

  const score = useMemo(() => (data ? calculateTravellerScore(data) : null), [data]);
  const defaultStampCountry = useMemo(() => data
    ? getMostRecentVisitedCountryCode(data.visitedCountries, data.stamps, data.legs)
    : "", [data]);

  const continentCounts = useMemo(() => {
    if (!data) return [];
    const counts = new Map<string, number>();
    for (const vc of data.visitedCountries) {
      if (vc.status === "transit") continue;
      const info = getCountryByCode(vc.countryCode);
      if (!info) continue;
      if (info.isTerritory && !data.profile.countTerritories) continue;
      counts.set(info.continent, (counts.get(info.continent) ?? 0) + 1);
    }
    return ALL_CONTINENTS.map((continent) => ({
      continent,
      count: counts.get(continent) ?? 0,
    }));
  }, [data]);

  if (!data || !score) {
    if (!ready) {
      return <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6" aria-busy="true">
        <p role="status" className="sr-only">Loading passport…</p>
        <Skeleton aria-hidden="true" className="h-72 rounded-3xl" />
        <div aria-hidden="true" className="mt-10 flex flex-wrap gap-2">
          {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-8 w-28 rounded-full" />)}
        </div>
        <Skeleton aria-hidden="true" className="mt-6 h-96 rounded-3xl" />
      </main>;
    }
    return (
      <main className="mx-auto max-w-3xl px-4 py-20 text-center">
        <p className="font-mono-code text-xs uppercase tracking-[0.14em] text-[var(--coral)]">
          PASSPORT NOT FOUND
        </p>
        <h1 className="font-display mt-2 text-4xl text-[var(--ink)]">
          No passport at @{username} yet
        </h1>
        <p className="mt-3 text-[var(--ink-soft)]">
          {accountLoadFailed
            ? "Your account passport couldn’t be loaded. Reload this page to try again."
            : accountEnabled
              ? "Sign in to open your own passport, or explore an example."
              : "This passport isn’t on this device. You can still create your own or explore an example."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link prefetch={false} href="/onboarding"
            className="rounded-full bg-[var(--coral)] px-6 py-3 text-sm font-semibold text-[#FCF8F2]"
          >
            Create my passport
          </Link>
          <Link prefetch={false} href="/@demo"
            className="font-mono-code rounded-full border border-[var(--line)] px-5 py-3 text-xs uppercase tracking-[0.12em] text-[var(--ink)]"
          >
            Explore @demo
          </Link>
        </div>
      </main>
    );
  }

  const isOwner = activeUsername === data.profile.username || (!accountEnabled && data.profile.username === "demo");
  const isDemo = data.profile.id.startsWith("demo-");
  // Memories stay off real passports until custom photo upload ships (PR #32).
  const showMemories = isDemo;
  // Sharing and editing are the owner's; demo passports keep their showcase Share button.
  const canShare = isOwner || isDemo;
  const compareHref = !isDemo && activeUsername && activeUsername !== data.profile.username
    ? `/@${activeUsername}/vs/@${data.profile.username}`
    : `/compare?left=${encodeURIComponent(data.profile.username)}`;
  const homeCountry = getCountryByCode(data.profile.homeCountryCode);
  const profileStats = [
    ...(score.visitedCount > 0 ? [{ value: score.visitedCount, label: "Countries", sublabel: `${score.worldPercent}% of the world` }] : []),
    ...(score.stampedCountriesCount > 0 ? [{ value: score.stampedCountriesCount, label: "Real Stamps", sublabel: `${data.stamps.length} total stamps` }] : []),
    ...(score.totalFlights > 0 ? [{ value: score.totalFlights, label: "Flights", sublabel: score.totalFlightKm > 0 ? `${(score.totalFlightKm / 40075).toFixed(1)}× Earth laps` : undefined }] : []),
    ...(score.total > 0 ? [{ value: score.total, label: "Traveller Score", sublabel: score.tier }] : []),
  ];
  const visitedContinentCounts = continentCounts.filter(({ count }) => count > 0);

  if (data.profile.visibility === "private" && !isOwner) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-20 text-center">
        <Lock className="mx-auto h-10 w-10 text-[var(--coral)]" />
        <h1 className="font-display mt-3 text-3xl text-[var(--ink)]">
          @{data.profile.username}&apos;s passport is private
        </h1>
        <p className="mt-2 text-sm text-[var(--ink-soft)]">
          Only the owner can view this travel passport right now.
        </p>
      </main>
    );
  }

  const shareModal = showShare ? (
    <ShareCardModal
      profile={data.profile}
      score={score}
      onClose={() => setShowShare(false)}
    />
  ) : null;
  const shareCardRepair = isOwner ? <OwnerShareCardRepair key={data.profile.username} profile={data.profile} isOwner={isOwner} /> : null;

  if ((reveal || queryReveal) && isOwner) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        {shareCardRepair}
        <Link prefetch={false} href={`/@${data.profile.username}`} onClick={() => setQueryReveal(false)} className="mb-4 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--ink)] underline underline-offset-4">
          View my passport
        </Link>
        <TravellerClassReveal
          profile={data.profile}
          score={score}
          onShare={() => setShowShare(true)}
        />
        {shareModal}
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
      {shareCardRepair}
      {/* Boarding-Pass Header */}
      <Card asChild className="p-6 shadow-sm sm:p-8"><section>
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex min-w-0 max-w-full items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] p-2">
              <img
                src={score.travellerClass.mascotAsset}
                alt={score.travellerClass.name}
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display min-w-0 max-w-full text-3xl leading-none text-[var(--ink)] [overflow-wrap:anywhere] sm:text-4xl">
                  {data.profile.displayName}
                </h1>
                <Badge>
                  {score.tier}
                </Badge>
              </div>
              <p className="font-mono-code text-xs uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                @{data.profile.username} · {homeCountry ? <><CountryFlag code={homeCountry.code} /> Based in {homeCountry.name}</> : data.profile.homeCountryCode} · {score.travellerClass.name}
              </p>
              {data.profile.bio ? (
                <p className="max-w-xl pt-1 text-sm text-[var(--ink-soft)]">{data.profile.bio}</p>
              ) : isOwner ? (
                <Link prefetch={false} href="/onboarding?edit=1"
                  className="inline-block pt-1 text-sm italic text-[var(--ink-soft)] underline decoration-dotted underline-offset-4 hover:text-[var(--ink)]">
                  Add a line about you
                </Link>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!activeUsername ? (
              <Link prefetch={false} href="/onboarding" className="inline-flex min-h-11 items-center rounded-full bg-[var(--coral)] px-4 text-sm font-semibold text-[#FCF8F2]">
                Create my passport
              </Link>
            ) : null}
            {isOwner ? (
              <Link
                prefetch={false}
                href="/onboarding?edit=1"
                className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[var(--rule)] px-4 py-2 text-[11px] uppercase tracking-[0.1em] text-[var(--ink)]"
              >
                <Plus className="h-3.5 w-3.5" /> Add countries
              </Link>
            ) : null}
            {isOwner ? (
              <Button
                type="button"
                onClick={(event) => openUpload(event.currentTarget)}
                variant="accent" size="sm" className="scroll-my-24"
              >
                <Upload className="h-3.5 w-3.5" /> Upload real stamp
              </Button>
            ) : null}
            {canShare ? <Button
              type="button"
              onClick={() => setShowShare(true)}
              variant="mono" size="sm" className="bg-[var(--paper-warm)]"
            >
              <Share2 className="h-3.5 w-3.5" /> Share
            </Button> : null}
            <Link prefetch={false}
              href={compareHref}
              className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-4 py-2 text-[11px] uppercase tracking-[0.1em] text-[var(--ink)]"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" /> {isOwner || isDemo ? "Compare with a friend" : `Compare with @${data.profile.username}`}
            </Link>
          </div>
        </div>

        {/* Lining serif numerals, matching the landing journal strip. */}
        {profileStats.length > 0 ? (
          <div className="mt-6 grid grid-cols-2 gap-5 border-t border-dashed border-[var(--rule)] pt-6 sm:grid-cols-4">
            {profileStats.map((stat) => <ProfileStat key={stat.label} {...stat} />)}
          </div>
        ) : null}
      </section></Card>

      {/* Interactive 3D Globe + Continent Breakdown */}
      <section className="mt-8 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <ProfileGlobe
            visitedCountries={data.visitedCountries}
            legs={data.legs}
          />
        </div>
        <Card className="flex flex-col justify-between p-6 lg:col-span-4">
          <div>
            <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--coral)]">
              CONTINENT BREAKDOWN
            </p>
            <h2 className="font-display mt-1 text-2xl text-[var(--ink)]">
              {score.continentsCount > 0 ? `${score.continentsCount} of 7 continents` : "A map ready to be filled"}
            </h2>
            {visitedContinentCounts.length > 0 ? <div className="mt-4 space-y-3">
              {visitedContinentCounts.map(({ continent, count }) => (
                <div key={continent} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[var(--ink)]">{continent}</span>
                    <span className="font-mono-code text-[var(--ink-soft)]">{count}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--paper-warm)]">
                    <div
                      className="h-full rounded-full bg-[var(--coral)]"
                      style={{ width: `${Math.min(100, count * 9)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div> : <p className="mt-3 text-sm text-[var(--ink-soft)]">Add countries to light up your map.</p>}
          </div>

          <p className="mt-4 text-xs italic text-[var(--ink-soft)]">
            {data.profile.countTerritories
              ? "Counting UN states + territories."
              : "Counting 195 UN member & observer states."}
          </p>
        </Card>
      </section>

      {/* Wayfinding Tabs */}
      <Tabs value={tab} onValueChange={(next) => setTab(next as TabId)}>
        <TabsList aria-label="Passport sections" className="mt-10 flex flex-wrap gap-2 border-b border-[var(--line)] pb-3">
          {(
            [
              { id: "stamps", label: `Stamps (${data.stamps.length})` },
              { id: "memories", label: `Memories (${data.memories.length})` },
              { id: "flights", label: `Flights (${score.totalFlights})` },
              { id: "score", label: `Score & Class` },
            ] as { id: TabId; label: string }[]
          ).filter((item) => item.id !== "memories" || showMemories).map((item) => (
            <TabsTrigger
              key={item.id}
              value={item.id}
              className="font-mono-code rounded-full px-4 py-2 text-xs uppercase tracking-[0.12em] transition data-[state=active]:bg-[var(--ink)] data-[state=active]:text-[var(--paper)] data-[state=inactive]:text-[var(--ink-soft)] data-[state=inactive]:hover:bg-[var(--paper-warm)] data-[state=inactive]:hover:text-[var(--ink)]"
            >
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Tab Content */}
        <section className="mt-6">
          <TabsContent value="stamps">
            <PassportBooklet
              profile={data.profile}
              stamps={data.stamps}
              focusStampId={lastSavedStampId}
              onStampFocused={() => setLastSavedStampId(null)}
              canEdit={isOwner}
              onOpenUpload={openUpload}
              onDeleteStamp={(stampId) => deleteStamp(data.profile.username, stampId)}
            />
          </TabsContent>

          {showMemories ? <TabsContent value="memories">
            <MemoriesTab
              profile={data.profile}
              memories={data.memories}
              canEdit={isOwner}
              onAddMemory={(mem) => addMemory(data.profile.username, mem)}
              onUpdateMemory={(memoryId, patch) => updateMemory(data.profile.username, memoryId, patch)}
              onDeleteMemory={(memoryId) => deleteMemory(data.profile.username, memoryId)}
              uploading={isOwner && savePending}
            />
          </TabsContent> : null}

          <TabsContent value="flights">
            <FlightsTab
              profile={data.profile}
              legs={data.legs}
              visitedCountries={data.visitedCountries}
              canEdit={isOwner}
              onAddLegs={(newLegs, updates, options) => addFlightLegs(data.profile.username, newLegs, updates, options)}
              onDeleteLeg={isOwner ? (legId) => deleteFlightLeg(data.profile.username, legId) : undefined}
              onAddVisitedCountries={(countries) => addVisitedCountries(data.profile.username, countries)}
            />
          </TabsContent>

          <TabsContent value="score">
            <TravellerClassReveal
              profile={data.profile}
              score={score}
              onShare={canShare ? () => setShowShare(true) : undefined}
            />
          </TabsContent>
        </section>
      </Tabs>

      {showUpload ? (
        <StampUploadStudio
          returnFocusTo={uploadTriggerRef.current}
          defaultCountryCode={defaultStampCountry}
          onSave={(stamp) => {
            const saving = addStamp(data.profile.username, stamp);
            setTab("stamps");
            void saving.then((saved) => {
              if (saved) setLastSavedStampId(saved.id);
            });
            return Promise.resolve(true);
          }}
          accountEnabled={accountEnabled}
          onClose={() => setShowUpload(false)}
        />
      ) : null}

      {shareModal}
    </main>
  );
}
