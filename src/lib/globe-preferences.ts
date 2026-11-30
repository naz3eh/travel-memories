export function prefersStaticGlobe({
  reducedMotion,
  saveData,
  deviceMemory,
  hardwareConcurrency,
}: {
  reducedMotion: boolean;
  saveData?: boolean;
  deviceMemory?: number;
  hardwareConcurrency?: number;
}) {
  return reducedMotion || saveData === true ||
    (deviceMemory !== undefined && deviceMemory <= 2) ||
    (hardwareConcurrency !== undefined && hardwareConcurrency <= 2);
}
