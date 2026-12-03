import MemoryDetailClient from "@/components/MemoryDetailClient";
import { resolvePublicPassportHandle } from "@/lib/public-passport-handle";
import { notFound, permanentRedirect } from "next/navigation";
import { DEMO_PROFILES } from "@/lib/demo-data";

// Only the public shell is cached. Owner/private records stay in the browser.
export const dynamic = "force-static";
export const revalidate = 600;
export default async function Page({ params }: { params: Promise<{ username: string; serial: string }> }) {
  const { username, serial } = await params;
  const canonical = await resolvePublicPassportHandle(username);
  if (canonical !== username.toLowerCase()) permanentRedirect(`/@${canonical}/memory/${encodeURIComponent(serial)}`);
  // Memories are shown on demo passports only until custom photo upload ships (PR #32).
  if (!Object.hasOwn(DEMO_PROFILES, canonical)) notFound();
  return <MemoryDetailClient />;
}
