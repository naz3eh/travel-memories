import type { SupabaseClient } from "@supabase/supabase-js";
import { CARD_DIMENSIONS, SHARE_CARD_BUCKET } from "./share-card";
import { removeOwnedStorageFiles } from "./delete-account";

/** Privacy withdrawal must include older palettes and incomplete publications. */
export async function retireAllStoredCards(client: SupabaseClient, ownerId: string) {
  await removeOwnedStorageFiles(client, ownerId, SHARE_CARD_BUCKET);
}

/** Withdraw the prior origin files as well as its canonical publication pointer.
 * Already downloaded/browser-cached copies cannot be recalled.
 */
export async function retireStoredCard(client: SupabaseClient, ownerId: string, revision: unknown) {
  if (typeof revision !== "string" || !/^[0-9a-f]{64}$/.test(revision)) return;
  const directory = `${ownerId}/${revision}`;
  const files = ["day", "night"].flatMap(theme =>
    Object.keys(CARD_DIMENSIONS).map(format => `${directory}/${theme}-${format}.png`));
  const { error } = await client.storage.from(SHARE_CARD_BUCKET).remove([...files, `${directory}/snapshot.json`]);
  if (error) throw error;
}
