import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { retireAllStoredCards } from "./retire-share-card";

const owner = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";

describe("card privacy withdrawal", () => {
  it("removes every revision and partial output, across pages, without crossing owners or buckets", async () => {
    const files = new Set([`${owner}/palette-a/day-og.png`, `${owner}/palette-a/snapshot.json`, `${owner}/palette-b/night-og.png`, `${owner}/partial/day-square.png`, `${other}/keep/day-og.png`]);
    const bucket = {
      list: vi.fn(async (directory: string, _options?: { offset: number }) => {
        const children = new Map<string, { name: string; id: string | null }>();
        for (const file of files) {
          if (!file.startsWith(`${directory}/`)) continue;
          const [name, nested] = file.slice(directory.length + 1).split("/");
          children.set(name, { name, id: nested ? null : file });
        }
        return { data: [...children.values()].sort((a, b) => a.name.localeCompare(b.name)).slice(0, 1), error: null };
      }),
      remove: vi.fn(async (paths: string[]) => { paths.forEach(path => files.delete(path)); return { error: null }; }),
    };
    const from = vi.fn(() => bucket);
    await retireAllStoredCards({ storage: { from } } as unknown as SupabaseClient, owner);
    expect([...files]).toEqual([`${other}/keep/day-og.png`]);
    expect(from).toHaveBeenCalledTimes(1);
    expect(from).toHaveBeenCalledWith("share-cards");
    expect(bucket.list.mock.calls.every(([, options]) => options?.offset === 0)).toBe(true);
  });

  it("refuses invalid owner prefixes before touching Storage", async () => {
    const from = vi.fn();
    await expect(retireAllStoredCards({ storage: { from } } as unknown as SupabaseClient, "../someone-else")).rejects.toThrow("Invalid verified owner");
    expect(from).not.toHaveBeenCalled();
  });

  it("does not report successful withdrawal when Storage deletion fails", async () => {
    const bucket = { list: vi.fn(async () => ({ data: [{ name: "old.png", id: "file" }], error: null })), remove: vi.fn(async () => ({ error: new Error("Storage unavailable") })) };
    await expect(retireAllStoredCards({ storage: { from: () => bucket } } as unknown as SupabaseClient, owner)).rejects.toThrow("Storage unavailable");
  });
});
