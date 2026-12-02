import ComparePassportsClient from "@/components/ComparePassportsClient";
import { resolvePublicPassportHandle } from "@/lib/public-passport-handle";
import { permanentRedirect } from "next/navigation";

// Only the public shell is cached. Owner/private records stay in the browser.
export const dynamic = "force-static";
export const revalidate = 600;
export default async function Page({ params }: { params: Promise<{ left: string; right: string }> }) {
  const { left, right } = await params;
  const [canonicalLeft, canonicalRight] = await Promise.all([resolvePublicPassportHandle(left), resolvePublicPassportHandle(right)]);
  if (canonicalLeft !== left.toLowerCase() || canonicalRight !== right.toLowerCase()) permanentRedirect(`/@${canonicalLeft}/vs/@${canonicalRight}`);
  return <ComparePassportsClient />;
}
