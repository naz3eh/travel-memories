const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function createMemoryId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let timestamp = Date.now();
  for (let index = 5; index >= 0; index -= 1) {
    bytes[index] = timestamp % 256;
    timestamp = Math.floor(timestamp / 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function isMemoryIdVersion7(id: string) {
  return UUID_V7_PATTERN.test(id);
}

export function findMemoryByRoute<T extends { id: string; serialNumber: number }>(memories: T[], routeId: string) {
  const byId = memories.find((memory) => memory.id.toLowerCase() === routeId.toLowerCase());
  if (byId) return byId;

  if (!/^\d+$/.test(routeId)) return undefined;
  const serialNumber = Number(routeId);
  if (!Number.isSafeInteger(serialNumber)) return undefined;
  return memories.find((memory) => !isMemoryIdVersion7(memory.id) && memory.serialNumber === serialNumber);
}
