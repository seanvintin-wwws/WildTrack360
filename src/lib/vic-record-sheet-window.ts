import type { Prisma } from '@prisma/client';
import { vicIsoDate } from './vic-date';

/**
 * Which animals belong on the DEECA record sheet.
 *
 * Condition 23 covers all wildlife a shelter receives, acquires, possesses,
 * destroys and disposes of. So an animal belongs on the sheet if it was in the
 * shelter's care at any time in the period, not only if it arrived in it.
 */

const RETENTION_YEARS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

const LEFT_CARE = ['RELEASED', 'DECEASED', 'TRANSFERRED'] as const;

export interface RecordSheetWindow {
  /** Midnight in Melbourne at the start of the first day. */
  startDate: Date;
  /** The last moment in Melbourne of the last day. */
  endDate: Date;
}

/** The instant a Victorian calendar day (2026-12-17) begins, daylight saving included. */
function startOfVicDay(isoDay: string): Date {
  const utcMidnight = Date.parse(`${isoDay}T00:00:00Z`);
  // Melbourne is 11 hours ahead of UTC in daylight saving time, otherwise 10.
  const summer = new Date(utcMidnight - 11 * 60 * 60 * 1000);
  return vicIsoDate(summer) === isoDay ? summer : new Date(utcMidnight - 10 * 60 * 60 * 1000);
}

function shiftDay(isoDay: string, days: number): string {
  return new Date(Date.parse(`${isoDay}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

function yearsBefore(isoDay: string, years: number): string {
  const [year, month, day] = isoDay.split('-');
  // 29 February has no match in most years. Use the day before, so nothing is missed.
  return `${Number(year) - years}-${month}-${month === '02' && day === '29' ? '28' : day}`;
}

/** The Victorian day a query parameter means, or null when it isn't a date. */
function parseDay(raw: string): string | null {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return vicIsoDate(date);
  // JavaScript reads 2026-02-30 as 2 March in some engines.
  return date.toISOString().slice(0, 10) === raw ? raw : null;
}

/** The period to report on, in whole Victorian days, or null if the dates make no sense. */
export function recordSheetWindow(
  startRaw: string | null,
  endRaw: string | null,
  now: Date = new Date()
): RecordSheetWindow | null {
  const endDay = endRaw ? parseDay(endRaw) : vicIsoDate(now);
  if (!endDay) return null;
  const startDay = startRaw ? parseDay(startRaw) : yearsBefore(endDay, RETENTION_YEARS);
  if (!startDay || startDay > endDay) return null;
  return {
    startDate: startOfVicDay(startDay),
    endDate: new Date(startOfVicDay(shiftDay(endDay, 1)).getTime() - 1),
  };
}

/** Animals in care at any time in the period. */
export function recordSheetAnimals(
  clerkOrganizationId: string,
  { startDate, endDate }: RecordSheetWindow
): Prisma.AnimalWhereInput {
  return {
    clerkOrganizationId,
    AND: [
      { OR: [{ dateFound: { lte: endDate } }, { dateAdmitted: { lte: endDate } }] },
      {
        OR: [
          { dateFound: { gte: startDate } },
          { dateAdmitted: { gte: startDate } },
          // Arrived earlier, and still here.
          { status: { notIn: [...LEFT_CARE] } },
          // Arrived earlier, and left in the period or since. The sheet's date
          // out is outcomeDate, or dateReleased when there is none.
          { outcomeDate: { gte: startDate } },
          { outcomeDate: null, dateReleased: { gte: startDate } },
          // Left, but nobody recorded when. Show the gap rather than hide it.
          { outcomeDate: null, dateReleased: null },
        ],
      },
    ],
  };
}
