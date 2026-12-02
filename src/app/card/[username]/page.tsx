import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { notFound } from "next/navigation";
import { CARD_DIMENSIONS, cardImagePath, cardSharePath, getCardClass } from "@/lib/share-card";
import { publicProfileCard } from "@/lib/public-profile-card";
import { shareCardMetadata } from "@/lib/share-card-metadata";

type SharePageProps = {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function getCard({ params, searchParams }: SharePageProps) {
  const query = await searchParams;
  // Ignore stats in legacy links. Current card data comes only from the database.
  const card = await publicProfileCard((await params).username.toLowerCase());
  if (!card) notFound();
  return { ...card, theme: query.theme === "night" ? "night" as const : "day" as const };
}

export async function generateMetadata(props: SharePageProps) {
  const card = await getCard(props);
  return {
    ...await shareCardMetadata(
      `${card.name} · ${getCardClass(card).name} | Travel Memories`,
      `${card.countries} countries across ${card.continents} continents. Create your own travel passport with Travel Memories.`,
      cardSharePath(card),
      cardImagePath(card),
    ),
    robots: { index: false, follow: true },
  };
}

export default async function SharedCardPage(props: SharePageProps) {
  const card = await getCard(props);
  const travellerClass = getCardClass(card);
  return (
    <main className="mx-auto max-w-3xl px-4 py-7 text-center sm:px-6 sm:py-12">
      <p className="font-mono-code text-xs uppercase tracking-[0.14em] text-[var(--coral)]">
        Shared Traveller Class · @{card.username}
      </p>
      <h1 className="font-display mt-2 break-words text-3xl text-[var(--ink)] sm:text-4xl">
        {card.name} · {travellerClass.name}
      </h1>
      <img
        src={cardImagePath(card)}
        {...CARD_DIMENSIONS.og}
        alt={`${card.countries} countries, ${card.continents} continents, ${card.stamps} real stamps and ${card.points} Traveller Score points`}
        className="mt-5 h-auto w-full rounded-2xl border border-[var(--line)]"
      />
      <Link prefetch={false} href="/onboarding"
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-[var(--coral)] px-6 py-3 text-sm font-semibold text-[#FCF8F2] hover:bg-[var(--coral-deep)]"
      >
        Create my passport <ArrowRight className="h-4 w-4" />
      </Link>
      <p className="mt-3 text-sm text-[var(--ink-soft)]">
        A snapshot, not a live passport. Make your own in a few taps.
      </p>
    </main>
  );
}
