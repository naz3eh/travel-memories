import { cardImagePath, isCardFormat } from "@/lib/share-card";
import { publicProfileCard } from "@/lib/public-profile-card";
import { isSharedDatabasePreview } from "@/lib/shared-preview";

// Old links may still contain stats. Ignore them, always use canonical DB facts.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") ?? "og";
  if (!isCardFormat(format)) return new Response("Unsupported format", { status: 400 });
  const username = (searchParams.get("username") ?? "demo").toLowerCase().replace(/^@/, "");
  const card = await publicProfileCard(username);
  if (!card) return new Response("Share card not available yet.", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (isSharedDatabasePreview() && card.storageOwner) {
    return new Response("Card images are disabled in this shared preview.", { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  const theme = searchParams.get("theme") === "night" ? "night" : "day";
  const image = cardImagePath({ ...card, theme }, format);
  // A stable username resolver must NEVER cache a redirect to an outdated revision.
  return new Response(null, { status: 302, headers: {
    Location: new URL(image, request.url).href,
    "Cache-Control": "public, max-age=0, must-revalidate",
  } });
}
