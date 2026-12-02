import { CompareFriendSearch } from "@/components/CompareFriendSearch";

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ left?: string | string[] }>;
}) {
  const { left } = await searchParams;
  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-10 sm:px-6">
      <p className="font-mono-code text-xs uppercase tracking-[0.14em] text-[var(--coral)]">FRIEND PASSPORTS</p>
      <h1 className="font-display mt-3 text-4xl leading-tight text-[var(--ink)] sm:text-5xl">Compare with a friend</h1>
      <p className="mt-3 max-w-xl text-sm text-[var(--ink-soft)]">Find a public passport by username and compare the places you have visited.</p>
      <CompareFriendSearch initialLeftUsername={Array.isArray(left) ? left[0] : left} />
    </main>
  );
}
