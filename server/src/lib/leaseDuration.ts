// Ukrainian commercial lease terms of 3 years (36 months) or more require
// notarization and state registration (standard practice caps an
// un-notarized lease at 35 months). This just flags it — it never blocks
// saving the lease.
export const NOTARIZATION_THRESHOLD_MONTHS = 36;

export function computeDurationMonths(start: Date, end: Date): number {
  const months =
    (end.getFullYear() - start.getFullYear()) * 12 +
    (end.getMonth() - start.getMonth()) +
    (end.getDate() >= start.getDate() ? 0 : -1);
  return Math.max(0, months);
}

export function requiresNotarization(durationMonths: number): boolean {
  return durationMonths >= NOTARIZATION_THRESHOLD_MONTHS;
}
