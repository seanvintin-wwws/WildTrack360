/**
 * Helpers for converting between the browser's local wall-clock time
 * (what carers type into date/time boxes) and full ISO timestamps.
 *
 * Why: a value like "2026-12-18T17:28" has no time zone. If it is sent to
 * the server as-is, the server reads it in ITS OWN time zone (UTC on Vercel,
 * containers and many dev machines), which shifts records by 10-11 hours in
 * Victoria. These helpers must run in the browser, where the carer's local
 * time zone is known, so the server always receives an unambiguous instant.
 */

const LOCAL_INPUT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** "2026-12-18" + "17:28" (local time) -> ISO string in UTC, or null if invalid. */
export function localDateAndTimeToIso(date: string, time: string): string | null {
  if (!date || !time) return null;
  const d = new Date(`${date}T${time.slice(0, 5)}:00`);
  return Number.isNaN(d.valueOf()) ? null : d.toISOString();
}

/** datetime-local value ("2026-12-18T17:28", local time) -> ISO string in UTC, or null. */
export function localInputToIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.valueOf()) ? null : d.toISOString();
}

/** ISO string or Date -> datetime-local value in the browser's local time ("" if invalid). */
export function isoToLocalInput(value: string | Date | null | undefined): string {
  if (!value) return '';
  if (typeof value === 'string' && LOCAL_INPUT_RE.test(value)) return value;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.valueOf())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Current local time as "HH:mm" (never "24:xx"). */
export function currentLocalTime(now: Date = new Date()): string {
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
}
