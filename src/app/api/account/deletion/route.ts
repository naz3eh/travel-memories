import { revalidatePath, revalidateTag } from "next/cache";
import { removeOwnedAccountFiles } from "@/lib/delete-account";
import { authenticatedCacheClient } from "@/lib/public-cache-revalidation";
import { isPreviewAccountDeletionEnabled } from "@/lib/preview-account-deletion";

export const maxDuration = 60;

function invalidatePublicViews() {
  revalidateTag("public-leaderboards");
  revalidateTag("public-cards");
  revalidatePath("/api/leaderboard");
}

async function accountDeletion(request: Request, confirmed: boolean) {
  const requestId = crypto.randomUUID();
  const headers = { "Cache-Control": "private, no-store", "X-Request-ID": requestId };
  // Check before creating a client: inherited production credentials must
  // never make destructive account actions available on a preview.
  if (!isPreviewAccountDeletionEnabled()) {
    return Response.json({ available: false, error: "Account deletion is not enabled here." }, { status: confirmed ? 503 : 200, headers });
  }
  let stage = "authenticate";
  try {
    const owner = await authenticatedCacheClient(request);
    if (!owner) return new Response(null, { status: 401, headers });
    if (request.headers.get("x-passport-owner") !== owner.userId) return new Response(null, { status: 403, headers });
    if (confirmed) {
      const body: unknown = await request.json().catch(() => null);
      if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== 1 ||
        !("confirmation" in body) || body.confirmation !== "DELETE") {
        return Response.json({ error: "Type DELETE to confirm account deletion." }, { status: 400, headers });
      }
    }
    // Read-only capability probe. Until the approved migration is installed,
    // both UI and POST fail closed BEFORE withdrawing a profile or removing files.
    stage = "capability";
    const probe = await owner.client.rpc("prepare_my_account_deletion", { p_confirmation: null });
    if (probe.error?.code === "PGRST202" || probe.error?.code === "42883") {
      return Response.json({ available: false, error: "Account deletion is not enabled yet." }, { status: confirmed ? 503 : 200, headers });
    }
    if (probe.error) throw probe.error;
    if (!confirmed) return Response.json({ available: true, pending: probe.data === true }, { headers });
    stage = "prepare";
    const prepare = await owner.client.rpc("prepare_my_account_deletion", { p_confirmation: "DELETE" });
    if (prepare.error) throw prepare.error;
    invalidatePublicViews();
    stage = "storage-cleanup";
    await removeOwnedAccountFiles(owner.client, owner.userId);
    stage = "delete-self";
    const deletion = await owner.client.rpc("delete_my_account", { p_confirmation: "DELETE" });
    if (deletion.error) throw deletion.error;
    invalidatePublicViews();
    return new Response(null, { status: 204, headers });
  } catch (error) {
    const cause = error as { code?: string; message?: string };
    console.error("Account deletion failed", { requestId, stage, code: cause.code, message: cause.message?.slice(0, 400) });
    return Response.json({ error: "Deletion could not finish. Retry here to complete it; your passport may already be private.", requestId }, { status: 503, headers });
  }
}

export function GET(request: Request) { return accountDeletion(request, false); }
export function POST(request: Request) { return accountDeletion(request, true); }
