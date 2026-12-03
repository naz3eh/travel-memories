import MemoryDetailClient from "@/components/MemoryDetailClient";
import { resolvePublicPassportHandle } from "@/lib/public-passport-handle";
import { permanentRedirect } from "next/navigation";

// Only the public shell is cached. Owner/private records stay in the browser.
export const dynamic = "force-static";
export const revalidate = 600;
export default async function Page({ params }: { params: Promise<{ username: string; serial: string }> }) {
  const { username, serial } = await params;
  const canonical = await resolvePublicPassportHandle(username);
  if (canonical !== username.toLowerCase()) permanentRedirect(`/@${canonical}/memory/${encodeURIComponent(serial)}`);
  return <MemoryDetailClient />;
}
