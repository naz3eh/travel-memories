import { cardImagePath, isCardFormat } from "@/lib/share-card";
import { publicProfileCard } from "@/lib/public-profile-card";

// Only username/format/theme; resolver never renders an image or trusts query stats.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if ([...searchParams.keys()].some(key => !["username", "format", "theme"].includes(key))) {
    return new Response("Only username, format and theme are supported.", { status: 400 });
  }
  const format = searchParams.get("format") ?? "og";
  if (!isCardFormat(format)) return new Response("Unsupported format", { status: 400 });
  const username = (searchParams.get("username") ?? "demo").toLowerCase().replace(/^@/, "");
  const card = await publicProfileCard(username);
  if (!card) return new Response("Share card not available yet.", { status: 404, headers: { "Cache-Control": "no-store" } });
  const theme = searchParams.get("theme") === "night" ? "night" : "day";
  const image = cardImagePath({ ...card, theme }, format);
  // A stable username resolver must NEVER cache a redirect to an outdated revision.
  return new Response(null, { status: 302, headers: {
    Location: new URL(image, request.url).href,
    "Cache-Control": "public, max-age=0, must-revalidate",
  } });
}
