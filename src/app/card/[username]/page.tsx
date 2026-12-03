import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { notFound, permanentRedirect } from "next/navigation";
import { CARD_DIMENSIONS, cardImagePath, cardSharePath, getCardClass, type CardSnapshot } from "@/lib/share-card";
import { resolvePalette } from "@/lib/palettes";
import { resolvePublicPassportHandle } from "@/lib/public-passport-handle";
import { loadCanonicalShareCard } from "@/lib/canonical-share-card";
import { publicProfileCard } from "@/lib/public-profile-card";
import { shareCardMetadata } from "@/lib/share-card-metadata";
import { isPositiveShareCardStat, shareCardStats } from "@/lib/share-card-highlights";
import { Card } from "@/components/ui/card";
import { siteUrl } from "@/lib/site";

type SharePageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function getCard({ params, searchParams }: SharePageProps): Promise<{ card: CardSnapshot; hasCurrentImage: boolean }> {
  const query = await searchParams;
  const requestedHandle = (await params).username;
  const handle = requestedHandle.toLowerCase();
  const username = await resolvePublicPassportHandle(handle);
  const requestedPalette = query.palette === undefined ? undefined : resolvePalette(query.palette);
  const publishedCard = await publicProfileCard(username, requestedPalette);
  if (username !== requestedHandle) {
    const redirectQuery = new URLSearchParams({ palette: resolvePalette(query.palette) });
    if (query.theme === "night") redirectQuery.set("theme", "night");
    permanentRedirect(`/@${encodeURIComponent(username)}/card?${redirectQuery.toString()}`);
  }
  const canonical = publishedCard ? null : await loadCanonicalShareCard(username);
  let card = publishedCard ?? canonical?.card;
  if (!card) notFound();
  const hasCurrentImage = Boolean(publishedCard && (!publishedCard.storageOwner || publishedCard.publishedRevision));
  if (!card.storageOwner || !hasCurrentImage) card = { ...card, paletteId: resolvePalette(query.palette) };
  return {
    card: { ...card, theme: query.theme === "night" ? "night" : "day" },
    hasCurrentImage,
  };
}

function cardDescription(card: CardSnapshot): string {
  const stats = shareCardStats(card).map(({ value, label }) => `${value} ${label}`);
  if (isPositiveShareCardStat(card.points)) stats.push(`${card.points} Traveller Score points`);
  return stats.length ? stats.join(" · ") : "Explore this travel passport, then create your own.";
}

function cardAlt(card: CardSnapshot): string {
  const details = shareCardStats(card).map(({ value, label }) => `${value} ${label}`);
  if (isPositiveShareCardStat(card.points)) details.push(`${card.points} points`);
  return `${card.name}'s Traveller Class card: ${getCardClass(card).name}${details.length ? `, ${details.join(", ")}` : ""}`;
}

export async function generateMetadata(props: SharePageProps) {
  const { card, hasCurrentImage } = await getCard(props);
  const title = `${card.name} · ${getCardClass(card).name} | Travel Memories`;
  const description = cardDescription(card);
  if (!hasCurrentImage) {
    const canonical = siteUrl(`/@${card.username}`);
    return {
      title,
      description,
      alternates: { canonical },
      openGraph: { type: "website" as const, url: canonical, title, description },
      twitter: { card: "summary" as const, title, description },
      robots: { index: false, follow: true },
    };
  }
  return {
    ...await shareCardMetadata(
      title,
      description,
      cardSharePath(card),
      cardImagePath(card),
    ),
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
        <Link prefetch={false} href="/onboarding"
          className="inline-flex items-center gap-2 rounded-full bg-[var(--coral)] px-6 py-3 text-sm font-semibold text-[var(--button-ink)] hover:bg-[var(--coral-hover)]"
        >
          Create my passport <ArrowRight className="h-4 w-4" />
        </Link>
        <Link prefetch={false} href={`/@${card.username}`}
          className="font-mono-code inline-flex min-h-11 items-center rounded-full border border-[var(--rule)] px-5 text-xs uppercase tracking-[0.1em] text-[var(--ink)]"
        >
          View @{card.username}’s passport
        </Link>
      </div>
      <p className="mt-3 text-sm text-[var(--muted)]">
        A snapshot, not a live passport. Make your own in a few taps.
      </p>
    </main>
  );
}
