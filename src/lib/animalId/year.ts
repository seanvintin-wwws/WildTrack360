/**
 * The year that goes into an animal ID, read on the Victorian calendar.
 *
 * The server runs in UTC, but the intake date picker stores a Melbourne
 * midnight, which is 13:00 or 14:00 UTC the day before. Reading the year in
 * the server's own time zone gave an animal admitted on 1 January the
 * previous year's ID (e.g. ORG-2026-… for a 1 Jan 2027 intake).
 */
const TIME_ZONE = "Australia/Melbourne";

export function victorianYear(date: Date | string): number {
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) {
    throw new Error(`Invalid date passed to victorianYear: ${String(date)}`);
  }
  const year = new Intl.DateTimeFormat("en-AU", {
    timeZone: TIME_ZONE,
    year: "numeric",
  }).format(d);
  return Number(year);
}
