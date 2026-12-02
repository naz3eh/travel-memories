"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { CountryFlag } from "@/components/CountryFlag";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeftRight, Lock, Settings2, Share2, Upload } from "lucide-react";
import { ALL_CONTINENTS, getCountryByCode } from "@/lib/countries";
import { calculateTravellerScore } from "@/lib/scoring";
import { usePassports } from "@/lib/passport-store";
import { ProfileGlobe } from "@/components/ProfileGlobe";
import { ProfileStat } from "@/components/ProfileStat";
import { PassportBooklet } from "@/components/PassportBooklet";
const MemoriesTab = dynamic(() => import("./MemoriesTab").then(module => module.MemoriesTab));
const FlightsTab = dynamic(() => import("./FlightsTab").then(module => module.FlightsTab));
const TravellerClassReveal = dynamic(() => import("./TravellerClassReveal").then(module => module.TravellerClassReveal));
const StampUploadStudio = dynamic(() => import("./StampUploadStudio").then(module => module.StampUploadStudio));
const ShareCardModal = dynamic(() => import("./ShareCardModal").then(module => module.ShareCardModal));

type TabId = "stamps" | "memories" | "flights" | "score";

export function PassportProfileClient({ username, reveal = false }: { username: string; reveal?: boolean }) {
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
    addFlightLegs,
    deleteFlightLeg,
    addVisitedCountries,
    updateProfileSettings,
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
  const [showSettings, setShowSettings] = useState(false);

  const data = getPassport(username);

  const score = useMemo(() => (data ? calculateTravellerScore(data) : null), [data]);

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
      return <main className="mx-auto max-w-3xl px-4 py-20 text-center" aria-busy="true">Loading passport…</main>;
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
  const homeCountry = getCountryByCode(data.profile.homeCountryCode);
  const compareTarget = data.profile.username === "maya" ? "demo" : "maya";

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

  if ((reveal || queryReveal) && isOwner) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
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
      {/* Boarding-Pass Header */}
      <section className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 shadow-sm sm:p-8">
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
                <span className="font-mono-code rounded-full bg-[var(--ink)] px-2.5 py-1 text-[10.5px] uppercase tracking-[0.1em] text-[var(--paper)]">
                  {score.tier}
                </span>
              </div>
              <p className="font-mono-code text-xs uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                @{data.profile.username} · {homeCountry ? <><CountryFlag code={homeCountry.code} /> Based in {homeCountry.name}</> : data.profile.homeCountryCode} · {score.travellerClass.name}
              </p>
              {data.profile.bio ? (
                <p className="max-w-xl pt-1 text-sm text-[var(--ink-soft)]">{data.profile.bio}</p>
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
              <button
                type="button"
                onClick={(event) => openUpload(event.currentTarget)}
                className="inline-flex scroll-my-24 items-center gap-1.5 rounded-full bg-[var(--coral)] px-4 py-2 text-xs font-semibold text-[#FCF8F2] hover:bg-[var(--coral-deep)]"
              >
                <Upload className="h-3.5 w-3.5" /> Upload real stamp
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setShowShare(true)}
              className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper-warm)] px-4 py-2 text-[11px] uppercase tracking-[0.1em] text-[var(--ink)]"
            >
              <Share2 className="h-3.5 w-3.5" /> Share
            </button>
            <Link prefetch={false}
              href={`/@${data.profile.username}/vs/@${compareTarget}`}
              className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-4 py-2 text-[11px] uppercase tracking-[0.1em] text-[var(--ink)]"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" /> vs @{compareTarget}
            </Link>
            {isOwner ? (
              <button
                type="button"
                onClick={() => setShowSettings((s) => !s)}
                aria-label="Passport privacy settings"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--line)] text-[var(--ink)]"
              >
                <Settings2 className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Inline Privacy & Preferences Drawer */}
        {showSettings && isOwner ? (
          <div className="mt-5 grid gap-4 rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] p-4 sm:grid-cols-3">
            <div>
              <label className="font-mono-code block text-[10.5px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">
                Profile visibility
              </label>
              <select
                value={data.profile.visibility}
                onChange={(e) =>
                  updateProfileSettings(data.profile.username, {
                    visibility: e.target.value as "public" | "unlisted" | "private",
                  })
                }
                className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-xs text-[var(--ink)]"
              >
                <option value="public">Public (discoverable)</option>
                <option value="unlisted">Unlisted (link only)</option>
                <option value="private">Private (only me)</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-[var(--ink)]">
              <input
                type="checkbox"
                checked={data.profile.hideExactDates}
                onChange={(e) =>
                  updateProfileSettings(data.profile.username, {
                    hideExactDates: e.target.checked,
                  })
                }
                className="accent-[var(--coral)]"
              />
              Hide exact dates (show year only)
            </label>
            <label className="flex items-center gap-2 text-xs text-[var(--ink)]">
              <input
                type="checkbox"
                checked={data.profile.countTerritories}
                onChange={(e) =>
                  updateProfileSettings(data.profile.username, {
                    countTerritories: e.target.checked,
                  })
                }
                className="accent-[var(--coral)]"
              />
              Count territories (HK, PR, etc.)
            </label>
            <label className="flex items-center gap-2 text-xs text-[var(--ink)]">
              <input type="checkbox"
                checked={data.profile.leaderboardOptIn && (Boolean(data.profile.isDemo) || data.profile.leaderboardConsentVersion === 1)}
                onChange={event => updateProfileSettings(data.profile.username, {
                  leaderboardOptIn: event.target.checked,
                  leaderboardConsentVersion: event.target.checked ? 1 : undefined,
                })}
                className="accent-[var(--coral)]" />
              Join public leaderboards (only while public)
            </label>
          </div>
        ) : null}

        {/* Lining serif numerals, matching the landing journal strip. */}
        <div className="mt-6 grid grid-cols-2 gap-5 border-t border-dashed border-[var(--line)] pt-6 sm:grid-cols-4">
          <ProfileStat value={score.visitedCount} label="Countries" sublabel={`${score.worldPercent}% of the world`} />
          <ProfileStat value={score.stampedCountriesCount} label="Real Stamps" sublabel={`${data.stamps.length} total stamps`} />
          <ProfileStat value={score.totalFlights} label="Flights" sublabel={`${(score.totalFlightKm / 40075).toFixed(1)}× Earth laps`} />
          <ProfileStat value={score.total} label="Traveller Score" sublabel={score.tier} />
        </div>
      </section>

      {/* Interactive 3D Globe + Continent Breakdown */}
      <section className="mt-8 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <ProfileGlobe
            visitedCountries={data.visitedCountries}
            legs={data.legs}
          />
        </div>
        <div className="flex flex-col justify-between rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 lg:col-span-4">
          <div>
            <p className="font-mono-code text-[11px] uppercase tracking-[0.14em] text-[var(--coral)]">
              CONTINENT BREAKDOWN
            </p>
            <h2 className="font-display mt-1 text-2xl text-[var(--ink)]">
              {score.continentsCount} of 7 continents
            </h2>
            <div className="mt-4 space-y-3">
              {continentCounts.map(({ continent, count }) => (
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
            </div>
          </div>

          <p className="mt-4 text-xs italic text-[var(--ink-soft)]">
            {data.profile.countTerritories
              ? "Counting UN states + territories."
              : "Counting 195 UN member & observer states."}
          </p>
        </div>
      </section>

      {/* Wayfinding Tabs */}
      <div className="mt-10 flex flex-wrap gap-2 border-b border-[var(--line)] pb-3">
        {(
          [
            { id: "stamps", label: `Stamps (${data.stamps.length})` },
            { id: "memories", label: `Memories (${data.memories.length})` },
            { id: "flights", label: `Flights (${score.totalFlights})` },
            { id: "score", label: `Score & Class` },
          ] as { id: TabId; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`font-mono-code rounded-full px-4 py-2 text-xs uppercase tracking-[0.12em] transition ${
              tab === item.id
                ? "bg-[var(--ink)] text-[var(--paper)]"
                : "text-[var(--ink-soft)] hover:bg-[var(--paper-warm)] hover:text-[var(--ink)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <section className="mt-6">
        {tab === "stamps" ? (
          <PassportBooklet
            profile={data.profile}
            stamps={data.stamps}
            focusStampId={lastSavedStampId}
            onStampFocused={() => setLastSavedStampId(null)}
            canEdit={isOwner}
            onOpenUpload={openUpload}
          />
        ) : null}

        {tab === "memories" ? (
          <MemoriesTab
            profile={data.profile}
            memories={data.memories}
            canEdit={isOwner}
            onAddMemory={(mem) => addMemory(data.profile.username, mem)}
          />
        ) : null}

        {tab === "flights" ? (
          <FlightsTab
            profile={data.profile}
            legs={data.legs}
            visitedCountries={data.visitedCountries}
            canEdit={isOwner}
            onAddLegs={(newLegs, updates, options) => addFlightLegs(data.profile.username, newLegs, updates, options)}
            onDeleteLeg={isOwner ? (legId) => deleteFlightLeg(data.profile.username, legId) : undefined}
            onAddVisitedCountries={(countries) => addVisitedCountries(data.profile.username, countries)}
          />
        ) : null}

        {tab === "score" ? (
          <TravellerClassReveal
            profile={data.profile}
            score={score}
            onShare={() => setShowShare(true)}
          />
        ) : null}
      </section>

      {showUpload ? (
        <StampUploadStudio
          returnFocusTo={uploadTriggerRef.current}
          onSave={async (stamp) => {
            const saved = await addStamp(data.profile.username, stamp);
            if (!saved) return false;
            setLastSavedStampId(saved.id);
            setTab("stamps");
            return true;
          }}
          accountEnabled={accountEnabled}
          onClose={() => setShowUpload(false)}
        />
      ) : null}

      {shareModal}
    </main>
  );
}
