/**
 * Dates as Victorian carers and DEECA expect them: Melbourne time, day first.
 * Use these instead of toLocaleDateString() / toISOString(), which follow the
 * viewer's computer settings or UTC and can show the wrong day or US order.
 */
const TZ = 'Australia/Melbourne';

type DateInput = Date | string | number | null | undefined;

function toDate(d: DateInput): Date | null {
  if (d === null) return null;
  const date = d === undefined ? new Date() : d instanceof Date ? d : new Date(d);
  return Number.isNaN(date.valueOf()) ? null : date;
}

/** 17/12/2026 (blank if missing or invalid) */
export function formatVicDate(d?: DateInput): string {
  const date = toDate(d);
  if (!date) return '';
  return new Intl.DateTimeFormat('en-AU', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
}

/** 17/12/2026, 9:05 am (blank if missing or invalid) */
export function formatVicDateTime(d?: DateInput): string {
  const date = toDate(d);
  if (!date) return '';
  return new Intl.DateTimeFormat('en-AU', {
    timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit',
  }).format(date);
}

/** 2026-12-17 in Melbourne time, for file names, CSV columns and date inputs (blank if missing or invalid) */
export function vicIsoDate(d?: DateInput): string {
  const date = toDate(d);
  if (!date) return '';
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}
