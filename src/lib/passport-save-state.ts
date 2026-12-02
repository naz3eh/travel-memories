import type { TravellerPassportData } from "@/lib/types";

export interface FailedPassportSnapshot {
  previous: TravellerPassportData | null;
  next: TravellerPassportData;
  routeRecovery: boolean;
}

export function rollbackPassportSnapshot(
  previous: TravellerPassportData | null,
  next: TravellerPassportData,
): { visible: TravellerPassportData | null; failed: FailedPassportSnapshot } {
  return {
    visible: previous,
    failed: {
      previous,
      next,
      routeRecovery: !previous || previous.profile.username !== next.profile.username,
    },
  };
}

export function retryPassportSnapshot(failed: FailedPassportSnapshot): TravellerPassportData {
  return failed.next;
}
