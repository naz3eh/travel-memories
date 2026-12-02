import type { SupabaseClient } from "@supabase/supabase-js";

const ACCOUNT_BUCKETS = ["stamps-redacted", "memories-photos", "share-cards"] as const;

/** All paths come from the verified JWT owner, never a request body or URL. */
export async function removeOwnedAccountFiles(client: SupabaseClient, ownerId: string) {
  for (const bucketName of ACCOUNT_BUCKETS) await removeOwnedStorageFiles(client, ownerId, bucketName);
}

/** Shared owner-prefix cleanup for account deletion and card privacy withdrawal. */
export async function removeOwnedStorageFiles(client: SupabaseClient, ownerId: string, bucketName: typeof ACCOUNT_BUCKETS[number]) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(ownerId)) throw new Error("Invalid verified owner.");
    const bucket = client.storage.from(bucketName);
    const removeDirectory = async (directory: string): Promise<void> => {
      // Always read page zero: deleting files/folders shifts pagination offsets.
      for (;;) {
        const { data: entries, error } = await bucket.list(directory, { limit: 1000, offset: 0, sortBy: { column: "name", order: "asc" } });
        if (error) throw error;
        if (!entries?.length) return;
        const files: string[] = [];
        for (const entry of entries) {
          if (!entry.name || entry.name === "." || entry.name === ".." || /[\\/]/.test(entry.name) || /%2f|%5c|%2e/i.test(entry.name)) throw new Error("Invalid Storage entry.");
          const path = `${directory}/${entry.name}`;
          if (entry.id) files.push(path);
          else await removeDirectory(path);
        }
        if (files.length) {
          const { error: removeError } = await bucket.remove(files);
          if (removeError) throw removeError;
        }
      }
    };
    await removeDirectory(ownerId);
}
