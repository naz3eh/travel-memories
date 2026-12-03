import { authenticatedCacheClient, invalidateChangedPublicPassport } from "@/lib/public-cache-revalidation";

export async function POST(request: Request) {
  const owner = await authenticatedCacheClient(request);
  if (!owner) return new Response(null, { status: 401 });
  await invalidateChangedPublicPassport(owner.client);
  return new Response(null, { status: 204 });
}
