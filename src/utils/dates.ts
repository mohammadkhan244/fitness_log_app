const TZ = 'America/New_York';

/** Current date as YYYY-MM-DD in Eastern Time. */
export function todayEST(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
}

/** Date N days ago as YYYY-MM-DD in Eastern Time. */
export function daysAgoEST(n: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(
    new Date(Date.now() - n * 24 * 60 * 60 * 1000),
  );
}

/** Program week 1 starts Monday June 23, 2025. */
export const PROGRAM_START = '2025-06-23';

/** Program week for a YYYY-MM-DD date (weeks start Monday, never below 1). */
export function weekFromDate(date: string): number {
  // UTC on both sides so daylight-saving changes can't shift a week boundary.
  const days = Math.floor((Date.parse(date) - Date.parse(PROGRAM_START)) / 86_400_000);
  return Math.max(1, Math.floor(days / 7) + 1);
}
