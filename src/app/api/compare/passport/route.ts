import { createPublicCompareClient, loadPublicComparePassport } from "@/lib/public-compare";
import { isPassportHandle } from "@/lib/passport-handle";
import { resolvePublicPassportHandle } from "@/lib/public-passport-handle";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const username = new URL(request.url).searchParams.get("username")?.trim().toLowerCase().replace(/^@/, "") ?? "";
  if (!isPassportHandle(username)) return Response.json({ error: "Passport not found." }, { status: 404, headers });

  const client = createPublicCompareClient();
  if (!client) return Response.json({ error: "Passport lookup is unavailable." }, { status: 503, headers });
  try {
    const passport = await loadPublicComparePassport(client, await resolvePublicPassportHandle(username));
    return passport
      ? Response.json(passport, { headers })
      : Response.json({ error: "Passport not found." }, { status: 404, headers });
  } catch {
    return Response.json({ error: "Passport lookup is unavailable." }, { status: 503, headers });
  }
}
