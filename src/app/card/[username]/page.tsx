import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { notFound, permanentRedirect } from "next/navigation";
import { CARD_DIMENSIONS, cardImagePath, getCardClass, profileSharePath, type CardSnapshot } from "@/lib/share-card";
import { resolvePublicPassportHandle } from "@/lib/public-passport-handle";
import { loadCanonicalShareCard } from "@/lib/canonical-share-card";
import { publicProfileCard } from "@/lib/public-profile-card";
import { passportShareMetadata } from "@/lib/share-card-metadata";
import { isPositiveShareCardStat, shareCardStats } from "@/lib/share-card-highlights";
import { Card } from "@/components/ui/card";

type SharePageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function getCard({ params, searchParams }: SharePageProps): Promise<{ card: CardSnapshot; hasCurrentImage: boolean }> {
  const query = await searchParams;
  const requestedHandle = (await params).username;
  const handle = requestedHandle.toLowerCase();
  const username = await resolvePublicPassportHandle(handle);
  // A leftover ?palette= on old links is ignored: there is one palette.
  const publishedCard = await publicProfileCard(username);
  if (username !== requestedHandle) {
    permanentRedirect(`${profileSharePath(username)}/card${query.theme === "night" ? "?theme=night" : ""}`);
  }
  const canonical = publishedCard ? null : await loadCanonicalShareCard(username);
  const card = publishedCard ?? canonical?.card;
  if (!card) notFound();
  const hasCurrentImage = Boolean(publishedCard && (!publishedCard.storageOwner || publishedCard.publishedRevision));
  return {
    card: { ...card, theme: query.theme === "night" ? "night" : "day" },
    hasCurrentImage,
  };
}

function cardAlt(card: CardSnapshot): string {
  const details = shareCardStats(card).map(({ value, label }) => `${value} ${label}`);
  if (isPositiveShareCardStat(card.points)) details.push(`${card.points} points`);
  return `${card.name}'s Traveller Class card: ${getCardClass(card).name}${details.length ? `, ${details.join(", ")}` : ""}`;
}

export async function generateMetadata(props: SharePageProps) {
  const { card, hasCurrentImage } = await getCard(props);
  return {
    ...await passportShareMetadata(card, hasCurrentImage ? cardImagePath(card) : undefined),
    robots: { index: false, follow: true },
  };
}

export default async function SharedCardPage(props: SharePageProps) {
  const { card, hasCurrentImage } = await getCard(props);
  const travellerClass = getCardClass(card);
  return (
    <main className="mx-auto max-w-3xl px-4 py-7 text-center sm:px-6 sm:py-12">
      <p className="font-mono-code text-xs uppercase tracking-[0.14em] text-[var(--ink)]">
        Shared Traveller Class · @{card.username}
      </p>
      <h1 className="font-display mt-2 break-words text-3xl text-[var(--ink)] sm:text-4xl">
        {card.name} · {travellerClass.name}
      </h1>
      {hasCurrentImage ? <img
        src={cardImagePath(card)}
        {...CARD_DIMENSIONS.og}
        alt={cardAlt(card)}
        className="mt-5 h-auto w-full rounded-2xl border border-[var(--rule)]"
      /> : <Card asChild className="mt-5 rounded-2xl border-[var(--rule)] p-6 text-left"><section role="status">
        <h2 className="font-display text-2xl text-[var(--ink)]">Current passport summary</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">A current card image isn’t available. These details come from the saved passport.</p>
        <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold text-[var(--ink)]">
          {shareCardStats(card).map(({ value, label }) => <span key={label}>{value} {label}</span>)}
          {isPositiveShareCardStat(card.points) ? <span>{card.points} Traveller Score points</span> : null}
        </div>
      </section></Card>}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link prefetch={false} href={profileSharePath(card.username)}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--coral)] px-6 py-3 text-sm font-semibold text-[var(--button-ink)] hover:bg-[var(--coral-hover)]"
        >
          View passport <ArrowRight className="h-4 w-4" />
        </Link>
        <Link prefetch={false} href="/onboarding"
          className="font-mono-code inline-flex min-h-11 items-center rounded-full border border-[var(--rule)] px-5 text-xs uppercase tracking-[0.1em] text-[var(--ink)]"
        >
          Create my passport
        </Link>
      </div>
      <p className="mt-3 text-sm text-[var(--muted)]">
        A snapshot, not a live passport. Make your own in a few taps.
      </p>
    </main>
  );
}
