import { expect, it } from "vitest";
import { createMemoryId, findMemoryByRoute, isMemoryIdVersion7 } from "./memory-identity";

it("creates UUIDv7 IDs that resolve by identity", () => {
  const id = createMemoryId();
  const memory = { id, serialNumber: 3 };

  expect(isMemoryIdVersion7(id)).toBe(true);
  expect(findMemoryByRoute([memory], id)).toBe(memory);
});

it("keeps legacy numeric links but does not resolve them to a newer memory", () => {
  const legacy = { id: "123e4567-e89b-42d3-a456-426614174000", serialNumber: 7 };
  const replacement = { id: "0194c3e0-0a3b-7a12-8abc-0123456789ab", serialNumber: 7 };

  expect(findMemoryByRoute([legacy], "7")).toBe(legacy);
  expect(findMemoryByRoute([replacement], "7")).toBeUndefined();
  expect(findMemoryByRoute([replacement], replacement.id)).toBe(replacement);
});
