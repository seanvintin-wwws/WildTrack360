/**
 * Daily flying-fox feed-volume alerts.
 *
 * Each morning, work out every in-care grey-headed flying-fox's milk-for-age
 * and email the carers when any pup's volume or feed split changes.
 *
 * SOURCES (The Flying-fox Manual v4.0.0, 2026, s3.025)
 * - Goat's milk: Pinson, "Flying-fox Milk Replacer v3" (cow's milk chart for
 *   Grey-headed & Black Flying-foxes), released 2 Feb 2026. The Manual says
 *   this chart is used for goat's milk.
 * - Biolac: Pinson, "Biolac Flying-fox Milk v4", released 2 Feb 2026.
 *   Every day 1-78 below was checked against the FFMv4 charts on 4 Nov 2026
 *   and is identical (the earlier 2019 charts had the same values). Every
 *   schedule sums to its daily total (tested); weekly rows are pinned in tests.
 *
 * AGE (Flying-fox Manual v3 s3.024 and s3.027)
 * "Age is determined by forearm length on intake", then counted on day by day.
 * So age = the day on Pinson's chart matching the pup's FIRST recorded
 * forearm, plus the days since that measurement. Pinson's forearm column is
 * identical on both charts. A pup with no forearm recorded falls back to its
 * date of birth, and the email says so.
 *
 * WEIGHT (see assessFeed below)
 * Age is never re-worked from a later forearm (Manual v4 s3.009 p.308), but the
 * latest weight decides how much milk a new arrival starts on and whether an
 * older pup is ready to have milk cut.
 */

import { nailColour } from './nail-colours';
import { PINSON_GHFF_CHART } from './pinson-ghff-chart';

export type AlertFormula = 'goats-milk' | 'biolac';

/** [ageDay, mLPerDay, schedule (mL per feed, earliest feed first)] */
type FeedRow = [number, number, number[]];

/** Cow's milk chart (used for goat's milk), days 1-78. Day 79 on: weaned. */
export const PINSON_COWS_FEED_CHART: FeedRow[] = [
  [1, 23, [4, 4, 5, 5, 5]],
  [2, 24, [4, 5, 5, 5, 5]],
  [3, 24, [4, 5, 5, 5, 5]],
  [4, 25, [5, 5, 5, 5, 5]],
  [5, 25, [5, 5, 5, 5, 5]],
  [6, 26, [5, 5, 5, 5, 6]],
  [7, 26, [5, 5, 5, 5, 6]],
  [8, 27, [5, 5, 5, 6, 6]],
  [9, 27, [5, 5, 5, 6, 6]],
  [10, 28, [5, 5, 6, 6, 6]],
  [11, 29, [5, 6, 6, 6, 6]],
  [12, 29, [5, 6, 6, 6, 6]],
  [13, 30, [6, 6, 6, 6, 6]],
  [14, 31, [6, 6, 6, 6, 7]],
  [15, 32, [6, 6, 6, 7, 7]],
  [16, 33, [6, 6, 7, 7, 7]],
  [17, 33, [6, 6, 7, 7, 7]],
  [18, 34, [6, 7, 7, 7, 7]],
  [19, 35, [7, 7, 7, 7, 7]],
  [20, 36, [7, 7, 7, 7, 8]],
  [21, 36, [7, 7, 7, 7, 8]],
  [22, 37, [7, 7, 7, 8, 8]],
  [23, 38, [7, 7, 8, 8, 8]],
  [24, 38, [7, 7, 8, 8, 8]],
  [25, 39, [7, 8, 8, 8, 8]],
  [26, 40, [8, 8, 8, 8, 8]],
  [27, 40, [8, 8, 8, 8, 8]],
  [28, 41, [10, 10, 10, 11]],
  [29, 42, [10, 10, 11, 11]],
  [30, 42, [10, 10, 11, 11]],
  [31, 43, [10, 11, 11, 11]],
  [32, 44, [11, 11, 11, 11]],
  [33, 44, [11, 11, 11, 11]],
  [34, 45, [11, 11, 11, 12]],
  [35, 46, [11, 11, 12, 12]],
  [36, 46, [11, 11, 12, 12]],
  [37, 47, [11, 12, 12, 12]],
  [38, 48, [12, 12, 12, 12]],
  [39, 48, [12, 12, 12, 12]],
  [40, 49, [12, 12, 12, 13]],
  [41, 49, [12, 12, 12, 13]],
  [42, 50, [12, 12, 13, 13]],
  [43, 50, [12, 12, 13, 13]],
  [44, 51, [12, 13, 13, 13]],
  [45, 51, [12, 13, 13, 13]],
  [46, 52, [13, 13, 13, 13]],
  [47, 52, [13, 13, 13, 13]],
  [48, 53, [13, 13, 13, 14]],
  [49, 53, [13, 13, 13, 14]],
  [50, 54, [13, 13, 14, 14]],
  [51, 54, [13, 13, 14, 14]],
  [52, 54, [13, 13, 14, 14]],
  [53, 55, [13, 14, 14, 14]],
  [54, 55, [13, 14, 14, 14]],
  [55, 56, [14, 14, 14, 14]],
  [56, 56, [14, 14, 14, 14]],
  [57, 56, [14, 14, 14, 14]],
  [58, 57, [14, 14, 14, 15]],
  [59, 57, [14, 14, 14, 15]],
  [60, 57, [14, 14, 14, 15]],
  [61, 58, [14, 14, 15, 15]],
  [62, 58, [14, 14, 15, 15]],
  [63, 58, [14, 14, 15, 15]],
  [64, 59, [14, 15, 15, 15]],
  [65, 59, [14, 15, 15, 15]],
  [66, 59, [14, 15, 15, 15]],
  [67, 60, [15, 15, 15, 15]],
  [68, 60, [15, 15, 15, 15]],
  [69, 60, [15, 15, 15, 15]],
  [70, 45, [15, 15, 15]],
  [71, 45, [15, 15, 15]],
  [72, 45, [15, 15, 15]],
  [73, 30, [15, 15]],
  [74, 30, [15, 15]],
  [75, 30, [15, 15]],
  [76, 15, [15]],
  [77, 15, [15]],
  [78, 15, [15]],
];

/** Biolac Flying-fox Milk chart v4 (FFMv4 s3.025), days 1-78. Day 79 on: weaned. */
export const PINSON_FEED_CHART: FeedRow[] = [
  [1, 18, [3, 3, 4, 4, 4]],
  [2, 18, [3, 3, 4, 4, 4]],
  [3, 18, [3, 3, 4, 4, 4]],
  [4, 19, [3, 4, 4, 4, 4]],
  [5, 19, [3, 4, 4, 4, 4]],
  [6, 19, [3, 4, 4, 4, 4]],
  [7, 20, [4, 4, 4, 4, 4]],
  [8, 20, [4, 4, 4, 4, 4]],
  [9, 20, [4, 4, 4, 4, 4]],
  [10, 21, [4, 4, 4, 4, 5]],
  [11, 21, [4, 4, 4, 4, 5]],
  [12, 21, [4, 4, 4, 4, 5]],
  [13, 22, [4, 4, 4, 5, 5]],
  [14, 22, [4, 4, 4, 5, 5]],
  [15, 23, [4, 4, 5, 5, 5]],
  [16, 23, [4, 4, 5, 5, 5]],
  [17, 24, [4, 5, 5, 5, 5]],
  [18, 25, [5, 5, 5, 5, 5]],
  [19, 25, [5, 5, 5, 5, 5]],
  [20, 26, [5, 5, 5, 5, 6]],
  [21, 26, [5, 5, 5, 5, 6]],
  [22, 27, [5, 5, 5, 6, 6]],
  [23, 27, [5, 5, 5, 6, 6]],
  [24, 28, [5, 5, 6, 6, 6]],
  [25, 28, [5, 5, 6, 6, 6]],
  [26, 29, [5, 6, 6, 6, 6]],
  [27, 30, [6, 6, 6, 6, 6]],
  [28, 31, [7, 8, 8, 8]],
  [29, 31, [7, 8, 8, 8]],
  [30, 32, [8, 8, 8, 8]],
  [31, 33, [8, 8, 8, 9]],
  [32, 34, [8, 8, 9, 9]],
  [33, 34, [8, 8, 9, 9]],
  [34, 35, [8, 9, 9, 9]],
  [35, 36, [9, 9, 9, 9]],
  [36, 37, [9, 9, 9, 10]],
  [37, 38, [9, 9, 10, 10]],
  [38, 38, [9, 9, 10, 10]],
  [39, 39, [9, 10, 10, 10]],
  [40, 40, [10, 10, 10, 10]],
  [41, 41, [10, 10, 10, 11]],
  [42, 42, [10, 10, 11, 11]],
  [43, 42, [10, 10, 11, 11]],
  [44, 43, [10, 11, 11, 11]],
  [45, 44, [11, 11, 11, 11]],
  [46, 45, [11, 11, 11, 12]],
  [47, 46, [11, 11, 12, 12]],
  [48, 47, [11, 12, 12, 12]],
  [49, 48, [12, 12, 12, 12]],
  [50, 49, [12, 12, 12, 13]],
  [51, 50, [12, 12, 13, 13]],
  [52, 51, [12, 13, 13, 13]],
  [53, 51, [12, 13, 13, 13]],
  [54, 52, [13, 13, 13, 13]],
  [55, 53, [13, 13, 13, 14]],
  [56, 54, [13, 13, 14, 14]],
  [57, 55, [13, 14, 14, 14]],
  [58, 56, [14, 14, 14, 14]],
  [59, 57, [14, 14, 14, 15]],
  [60, 58, [14, 14, 15, 15]],
  [61, 59, [14, 15, 15, 15]],
  [62, 60, [15, 15, 15, 15]],
  [63, 60, [15, 15, 15, 15]],
  [64, 60, [15, 15, 15, 15]],
  [65, 60, [15, 15, 15, 15]],
  [66, 60, [15, 15, 15, 15]],
  [67, 60, [15, 15, 15, 15]],
  [68, 60, [15, 15, 15, 15]],
  [69, 60, [15, 15, 15, 15]],
  [70, 45, [15, 15, 15]],
  [71, 45, [15, 15, 15]],
  [72, 45, [15, 15, 15]],
  [73, 30, [15, 15]],
  [74, 30, [15, 15]],
  [75, 30, [15, 15]],
  [76, 15, [15]],
  [77, 15, [15]],
  [78, 15, [15]],
];

/** Weaned from day 79 on the chart. */
export const WEANED_FROM_DAY = 79;

/**
 * Fruit starts at day 49, as Pinson's charts say ("Introduce fruit", and
 * "apple only" on the Biolac chart). How it is prepared is the shelter's own
 * practice (Sean Vintin, 4 Nov 2026), not Pinson's. An earlier version also
 * had an apple note at 105 mm forearm, taken from an old Wombaroo chart;
 * removed 16 Dec 2026 at Sean's request.
 */
export const FRUIT_START_DAY = 49;
const APPLE_PREP = 'Offer it steamed or microwaved until soft and then left to cool (not pureed).';

/** Each chart's own stage notes, keyed by the day they appear. */
export const CHART_MILESTONES: Record<AlertFormula, Record<number, string>> = {
  'goats-milk': {
    14: 'Start the transition to feeding for age.',
    21: 'All orphans should now be drinking the volume of milk for their age.',
    28: 'Reduce from 5 feeds a day to 4.',
    [FRUIT_START_DAY]: `Introduce fruit, starting with apple. ${APPLE_PREP}`,
    70: 'Start adding powder to fruit.',
    79: 'All orphans should now be weaned and eating appropriately sized fruit, ready for crèche.',
  },
  biolac: {
    1: 'Feed for weight; offer the volume only, never force.',
    14: 'Start the transition to feeding for age.',
    21: 'All orphans should now be drinking the volume of milk for their age.',
    28: 'Reduce from 5 feeds a day to 4.',
    [FRUIT_START_DAY]: `Introduce fruit (apple only). ${APPLE_PREP}`,
    62: 'Maximum volume per feed reached: 15 mL.',
    70: 'Weaning: start adding powder to fruit.',
    79: 'All orphans now weaned, and eating appropriately sized fruit, ready for crèche.',
  },
};

/** Suggested feed times from the chart. */
export const FEED_TIMES: Record<number, string> = {
  5: '7am, 11am, 3pm, 7pm, 11pm',
  4: '7am, 12pm, 5pm, 10pm',
};

export interface FeedPlanForAge {
  ageDays: number;
  weaned: boolean;
  dailyMl: number;
  schedule: number[];
  feedsPerDay: number;
  milestone: string | null;
}

export function feedPlanForAge(ageDays: number, formula: AlertFormula): FeedPlanForAge {
  const day = Math.max(1, ageDays);
  const milestone = CHART_MILESTONES[formula][day] ?? null;
  if (day >= WEANED_FROM_DAY) {
    return { ageDays, weaned: true, dailyMl: 0, schedule: [], feedsPerDay: 0, milestone };
  }
  const chart = formula === 'goats-milk' ? PINSON_COWS_FEED_CHART : PINSON_FEED_CHART;
  const [, dailyMl, schedule] = chart.find((r) => r[0] === day)!;
  return { ageDays, weaned: false, dailyMl, schedule: [...schedule], feedsPerDay: schedule.length, milestone };
}

/**
 * Age in days on Pinson's chart for a forearm length: the first day whose
 * forearm reaches it, interpolated from the day before and rounded to the
 * nearest day. Clamped to the chart's range (day 1 to day 112).
 */
export function ageForForearm(forearmMm: number): { ageDays: number; outsideChart: boolean } {
  const c = PINSON_GHFF_CHART;
  if (forearmMm <= c[0][1]) return { ageDays: c[0][0], outsideChart: forearmMm < c[0][1] };
  const last = c[c.length - 1];
  if (forearmMm > last[1]) return { ageDays: last[0], outsideChart: true };
  for (let i = 1; i < c.length; i++) {
    const [d, fa] = c[i];
    if (fa >= forearmMm) {
      if (fa === forearmMm) {
        // first day the chart reaches this exact forearm
        let j = i;
        while (j > 0 && c[j - 1][1] === forearmMm) j--;
        return { ageDays: c[j][0], outsideChart: false };
      }
      const [pd, pfa] = c[i - 1];
      return { ageDays: Math.round(pd + ((forearmMm - pfa) / (fa - pfa)) * (d - pd)), outsideChart: false };
    }
  }
  return { ageDays: last[0], outsideChart: true };
}

/** Chart forearm for an age, for comparing with the latest measurement. */
export function chartForearmForAge(ageDays: number): number | null {
  return PINSON_GHFF_CHART.find((r) => r[0] === ageDays)?.[1] ?? null;
}

export function plansDiffer(a: FeedPlanForAge, b: FeedPlanForAge): boolean {
  return a.weaned !== b.weaned || a.schedule.join(',') !== b.schedule.join(',');
}

/** Calendar date (YYYY-MM-DD) in Sydney for an instant. */
export function sydneyDate(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Australia/Sydney',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export function sydneyHour(d: Date): number {
  return Number(
    new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', hour: '2-digit', hour12: false }).format(d)
  ) % 24;
}

function daysBetweenDates(a: string, b: string): number {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}

export interface AlertAnimal {
  name: string;
  orgAnimalId: string | null;
  /** 'Male' / 'Female' (anything else is ignored). */
  sex?: string | null;
  dateOfBirth: Date | null;
  /** Start of care. Without it, the first measurement is used. */
  dateAdmitted?: Date | null;
  /** Growth measurements, any order. */
  measurements?: { date: Date; armLengthMm: number | null; weightGrams?: number | null }[];
}

export interface AgeBasis {
  ageDays: number;
  source: 'intake-forearm' | 'date-of-birth';
  intakeForearmMm?: number;
  intakeDate?: string;
  latestForearmMm?: number;
  latestDate?: string;
  outsideChart?: boolean;
}

/** Age today following the manual: from the first forearm recorded, else date of birth. */
export function resolveAge(a: AlertAnimal, today: string): AgeBasis | null {
  const fa = (a.measurements ?? [])
    .filter((m) => m.armLengthMm != null && m.armLengthMm > 0)
    .sort((x, y) => new Date(x.date).getTime() - new Date(y.date).getTime());
  if (fa.length > 0) {
    const first = fa[0];
    const latest = fa[fa.length - 1];
    const intakeDate = sydneyDate(new Date(first.date));
    const { ageDays, outsideChart } = ageForForearm(first.armLengthMm as number);
    return {
      ageDays: ageDays + daysBetweenDates(intakeDate, today),
      source: 'intake-forearm',
      intakeForearmMm: first.armLengthMm as number,
      intakeDate,
      latestForearmMm: latest.armLengthMm as number,
      latestDate: sydneyDate(new Date(latest.date)),
      outsideChart,
    };
  }
  if (a.dateOfBirth) {
    return { ageDays: daysBetweenDates(sydneyDate(a.dateOfBirth), today), source: 'date-of-birth' };
  }
  return null;
}

/**
 * Lightly salted water (Flying-fox Manual v4).
 * s3.029 p.433: babies under eleven weeks must not be given salted water
 * under any circumstances. Recipe: s4.030 p.923 and s5.148 p.2000. Plain water
 * is offered as well. p.2000 says not to use stainless steel for it (p.923
 * allows steel bowls), so the note sticks to plastic or glass.
 */
export const SALTED_WATER_FROM_DAY = 77;
export const SALTED_WATER_RECIPE =
  'Mix 1 level teaspoon of iodised table salt into 2 litres of water and store it in the fridge.';
const SALTED_WATER_SOURCE = 'Flying-fox Manual v4, 3.029 p.433, 4.030 p.923, 5.148 p.2000';
const SALTED_WATER_CARE =
  'Use plastic or glass drippers, not stainless steel, and always keep plain water available in a separate dripper. If a pup under 11 weeks arrives, go back to plain water only.';

/**
 * True once every animal is at least 11 weeks old by forearm. Uses the younger
 * of two ages: first forearm plus days in care (the age shown in the email),
 * and latest forearm plus days since. An animal with no known age holds it back.
 */
export function saltedWaterOk(animals: AlertAnimal[], today: string): boolean {
  return (
    animals.length > 0 &&
    animals.every((a) => {
      const basis = resolveAge(a, today);
      if (!basis) return false;
      const latestAge =
        basis.latestForearmMm != null && basis.latestDate
          ? ageForForearm(basis.latestForearmMm).ageDays + daysBetweenDates(basis.latestDate, today)
          : basis.ageDays;
      return Math.min(basis.ageDays, latestAge) >= SALTED_WATER_FROM_DAY;
    })
  );
}

/**
 * First email it applies to. Yesterday is judged without yesterday's or today's
 * measurements, so a re-measure that tips the youngest over 11 weeks still
 * triggers an email the next morning.
 */
function saltedWaterStartsToday(animals: AlertAnimal[], today: string): boolean {
  if (!saltedWaterOk(animals, today)) return false;
  const yesterday = new Date(Date.parse(today + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
  const before = animals.map((a) => ({
    ...a,
    measurements: (a.measurements ?? []).filter((m) => sydneyDate(new Date(m.date)) < yesterday),
  }));
  return !saltedWaterOk(before, yesterday);
}

// ---------------------------------------------------------------------------
// Latest weight: what to feed today
// ---------------------------------------------------------------------------

/** New arrivals are fed for weight, and for age by the end of their second week (Manual v4 s3.027 p.423). */
export const NEW_ARRIVAL_DAYS = 14;
/** Weaning starts (Manual v4 s3.041 p.515). */
export const WEANING_FROM_DAY = 70;
/** Manual v4 minimum gain, grams a day: 7-10 weeks (s3.040 p.507) and 10-12 weeks (s3.041 p.514). */
export const MIN_GAIN_G_PER_DAY = 2.6;
const MIN_GAIN_FROM_DAY = 49;
/** Pinson has fed milk to underweight pups up to 15 weeks (Manual v4 s3.041 p.516). No hold after that. */
export const HOLD_UNTIL_DAY = 105;
/** Pups are weighed weekly (Manual v4 s3.041 p.516), so an older weight is out of date. */
export const WEIGHT_STALE_AFTER_DAYS = 7;
/** Gain is measured across about a week, so one full belly or one poo doesn't decide it. */
const GAIN_MIN_SPAN_DAYS = 6;

export interface WeightCheck {
  grams: number;
  date: string;
  daysOld: number;
  /** Chart weight for the pup's age on the day it was weighed. */
  chartGrams: number | null;
  /** Grams a day since `gainSince`, to 1 decimal. Null without an earlier weight at least 6 days before. */
  gainPerDay: number | null;
  gainSince: string | null;
  stale: boolean;
}

/** Latest weight, its gap to the chart, and the gain leading up to it. */
export function checkWeight(a: AlertAnimal, today: string, ageToday: number): WeightCheck | null {
  const w = (a.measurements ?? [])
    .filter((m) => m.weightGrams != null && m.weightGrams > 0)
    .sort((x, y) => new Date(x.date).getTime() - new Date(y.date).getTime())
    .map((m) => ({ grams: m.weightGrams as number, date: sydneyDate(new Date(m.date)) }));
  const latest = w[w.length - 1];
  if (!latest) return null;
  const daysOld = daysBetweenDates(latest.date, today);
  const earlier = [...w].reverse().find((x) => daysBetweenDates(x.date, latest.date) >= GAIN_MIN_SPAN_DAYS);
  return {
    grams: latest.grams,
    date: latest.date,
    daysOld,
    chartGrams: PINSON_GHFF_CHART.find((r) => r[0] === ageToday - daysOld)?.[2] ?? null,
    gainPerDay: earlier
      ? Math.round(((latest.grams - earlier.grams) / daysBetweenDates(earlier.date, latest.date)) * 10) / 10 + 0
      : null,
    gainSince: earlier?.date ?? null,
    stale: daysOld > WEIGHT_STALE_AFTER_DAYS,
  };
}

/** Last chart day whose weight the pup has reached (never rounds up, so never overstates the milk). */
export function chartDayForWeight(grams: number): number {
  let day = PINSON_GHFF_CHART[0][0];
  for (const [d, , g] of PINSON_GHFF_CHART) if (g <= grams) day = d;
  return day;
}

/**
 * chart:   follow the chart for age.
 * arrival: new in care and light, so start on milk for weight and work up.
 * hold:    old enough to wean, but not gaining well enough to cut milk.
 */
export type FeedStatus = 'chart' | 'arrival' | 'hold';

export interface FeedAssessment {
  basis: AgeBasis;
  status: FeedStatus;
  /** What to feed today. */
  plan: FeedPlanForAge;
  /** What the chart alone says for this age. */
  agePlan: FeedPlanForAge;
  weight: WeightCheck | null;
  newArrival: boolean;
  /** Gaining under the Manual's minimum (from 7 weeks). */
  slowGain: boolean;
  /** No weight, or it is more than a week old. */
  weighDue: boolean;
}

/**
 * Today's feed for one pup, from its age and its latest weight.
 *
 * 1. New arrivals under 70 days are fed for weight, working up to age.
 * 2. Settled pups under 70 days are fed for age whatever they weigh. Cutting
 *    milk because a pup is small starves it further (Manual v4 s3.009 p.308).
 * 3. From day 70 milk is only cut if a recent weight shows the pup gaining at
 *    least the Manual's minimum. The hold itself is the shelter's rule (Sean
 *    Vintin, 26 Dec 2026): the Manual gives the growth figure, not a cut-off.
 */
export function assessFeed(a: AlertAnimal, today: string, formula: AlertFormula): FeedAssessment | null {
  const basis = resolveAge(a, today);
  if (!basis) return null;
  const age = basis.ageDays;
  const agePlan = feedPlanForAge(age, formula);
  const weight = checkWeight(a, today, age);

  const inCareFrom = a.dateAdmitted
    ? sydneyDate(new Date(a.dateAdmitted))
    : (a.measurements ?? []).map((m) => sydneyDate(new Date(m.date))).sort()[0];
  const newArrival = !!inCareFrom && daysBetweenDates(inCareFrom, today) < NEW_ARRIVAL_DAYS;

  const gain = weight?.gainPerDay ?? null;
  const slowGain = age >= MIN_GAIN_FROM_DAY && gain != null && gain < MIN_GAIN_G_PER_DAY;
  const weighDue = !weight || weight.stale;

  let status: FeedStatus = 'chart';
  let plan = agePlan;
  // Milk for weight is read off the milk-only part of the chart up to weaning weight.
  const weightPlan = weight ? feedPlanForAge(chartDayForWeight(weight.grams), formula) : null;

  if (age >= WEANING_FROM_DAY && age <= HOLD_UNTIL_DAY) {
    const gainingWell = gain != null && gain >= MIN_GAIN_G_PER_DAY;
    // A pup already weaned and gaining well isn't put back on milk just because its weigh-in is late.
    const ready = gainingWell && (!weight!.stale || agePlan.weaned);
    if (!ready) {
      status = 'hold';
      // Never less than the chart's own amount for the pup's age.
      if (weightPlan && weightPlan.dailyMl > agePlan.dailyMl) plan = weightPlan;
    }
  } else if (age < WEANING_FROM_DAY && newArrival && weightPlan && !weightPlan.weaned && weightPlan.dailyMl < agePlan.dailyMl) {
    status = 'arrival';
    plan = weightPlan;
  }
  return { basis, status, plan, agePlan, weight, newArrival, slowGain, weighDue };
}

/** Anything a carer would do differently: used to decide whether to send the email. */
function assessmentsDiffer(a: FeedAssessment, b: FeedAssessment | null): boolean {
  return (
    !b ||
    a.status !== b.status ||
    plansDiffer(a.plan, b.plan) ||
    a.slowGain !== b.slowGain ||
    a.weighDue !== b.weighDue
  );
}

/** Yesterday's morning, as yesterday's email saw it: without anything measured since. */
function asOfYesterday(a: AlertAnimal, now: Date): AlertAnimal {
  const cutoff = now.getTime() - 86400000;
  return { ...a, measurements: (a.measurements ?? []).filter((m) => new Date(m.date).getTime() <= cutoff) };
}

const gramsPerDay = (g: number) => `${g} g a day`;

/** e.g. "Weight 210 g on 23/12/2026, 97 g under the chart. Gain since 9/12/2026: 1.4 g a day (aim for 2.6 or more)." */
export function weightNote(x: FeedAssessment): string {
  const w = x.weight;
  if (!w) return 'No weight recorded: weigh first.';
  const gap = w.chartGrams == null ? null : Math.round(w.grams - w.chartGrams);
  const gapText = gap == null ? '' : gap === 0 ? ', on the chart' : `, ${Math.abs(gap)} g ${gap < 0 ? 'under' : 'over'} the chart (${w.chartGrams} g)`;
  const aim = x.basis.ageDays >= MIN_GAIN_FROM_DAY ? ` (aim for ${MIN_GAIN_G_PER_DAY} or more)` : '';
  const gainText =
    w.gainPerDay == null
      ? ' Not enough weigh-ins yet to work out gain.'
      : ` Gain since ${fmtDate(w.gainSince!)}: ${gramsPerDay(w.gainPerDay)}${aim}.`;
  const staleText = w.stale ? ` That weight is ${w.daysOld} days old: weigh first.` : '';
  return `Weight ${w.grams} g on ${fmtDate(w.date)}${gapText}.${gainText}${staleText}`;
}

/** Why a pup is not simply on the chart for its age. Empty when it is. */
export function statusNote(x: FeedAssessment): string {
  if (x.status === 'arrival') {
    return `New arrival: this is milk for weight. Work up to ${x.agePlan.dailyMl} mL/day (milk for age) by the end of week two.`;
  }
  if (x.status === 'hold') {
    const chart = x.agePlan.weaned ? 'weaned' : `${x.agePlan.dailyMl} mL/day`;
    const why = !x.weight
      ? 'there is no weight recorded'
      : x.slowGain
        ? 'the pup is gaining too slowly'
        : x.weight.gainPerDay == null
          ? 'there is no second weight yet to show it is gaining'
          : 'the last weight is over a week old';
    return `The chart says ${chart} at this age, but ${why}.`;
  }
  return '';
}

const HOLD_HEADING = "HOLD, don't cut milk";

/** The amount, with where it comes from when that isn't the pup's age. */
export function describeAssessment(x: FeedAssessment): string {
  if (x.status === 'hold') {
    if (x.plan.weaned) return `${HOLD_HEADING}. ${x.weight ? 'Keep to the milk they are on now' : 'Weigh before changing anything'}`;
    const from = x.plan === x.agePlan ? 'Chart milk for age' : `Chart milk for ${x.weight!.grams} g`;
    return `${HOLD_HEADING}. ${from}: ${describe(x.plan)}`;
  }
  if (x.status === 'arrival') return `Milk for ${x.weight!.grams} g: ${describe(x.plan)}`;
  return describe(x.plan);
}

export interface AlertLine {
  name: string;
  orgAnimalId: string | null;
  sex?: string | null;
  today: FeedPlanForAge | null;
  basis: AgeBasis | null;
  assessment: FeedAssessment | null;
  changed: boolean;
}

export interface FeedAlert {
  date: string;
  formula: AlertFormula;
  lines: AlertLine[];
  anyChanged: boolean;
  /** Every pup is 11 weeks or older, so the salted water note is included. */
  saltedWater: boolean;
  subject: string;
  text: string;
  html: string;
  /** Short plain message for the shelter WhatsApp group (WhatsApp *bold* markup). */
  whatsappText: string;
  /** One-tap link that opens WhatsApp with whatsappText ready to send. */
  whatsappUrl: string;
  /** WildTrack360 page showing whatsappText with a Copy button (keeps emoji intact). */
  shareUrl: string;
}

function nailDot(name: string): string {
  const { css } = nailColour(name);
  if (!css) return '';
  const sparkle = /glitter/i.test(name) ? '✨' : '';
  return `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${css};border:1px solid rgba(0,0,0,.15);margin-right:6px;vertical-align:middle"></span>${sparkle}`;
}

/** Public page that shows the WhatsApp text with a Copy button. */
export function feedSharePageUrl(text: string, appUrl = 'https://wild-track360.vercel.app'): string {
  return `${appUrl}/api/internal/feed-share?t=${encodeURIComponent(text)}`;
}

/** wa.me link that opens WhatsApp (phone or desktop) with the message filled in; the user picks the chat. */
export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export const FORMULA_LABEL: Record<AlertFormula, string> = {
  'goats-milk': "goat's milk with additives",
  biolac: 'Biolac Flying Fox',
};

export function describe(p: FeedPlanForAge): string {
  if (p.weaned) return 'weaned, no milk';
  const sameAll = p.schedule.every((v) => v === p.schedule[0]);
  const perFeed = sameAll ? `${p.schedule[0]} mL` : p.schedule.map((v) => `${v}`).join(' / ') + ' mL';
  return `${p.dailyMl} mL/day, ${p.feedsPerDay} ${p.feedsPerDay === 1 ? 'feed' : 'feeds'}: ${perFeed}`;
}

function describeShort(p: FeedPlanForAge): string {
  if (p.weaned) return 'weaned, no milk';
  const sameAll = p.schedule.every((v) => v === p.schedule[0]);
  return `${p.dailyMl} mL a day → ${sameAll ? `${p.schedule[0]} mL × ${p.feedsPerDay}` : p.schedule.join(' / ') + ' mL'}`;
}

/** Chart age in words, e.g. 66 -> "9 weeks 3 days". */
export function ageWords(days: number): string {
  const w = Math.floor(days / 7);
  const d = days % 7;
  const wk = w === 1 ? '1 week' : `${w} weeks`;
  const dy = d === 1 ? '1 day' : `${d} days`;
  if (w === 0) return dy;
  return d === 0 ? wk : `${wk} ${dy}`;
}

function sexWord(sex?: string | null): string {
  if (!sex) return '';
  if (/^f/i.test(sex)) return ' · girl';
  if (/^m/i.test(sex)) return ' · boy';
  return '';
}

function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${Number(d)}/${Number(m)}/${y}`;
}

/** Weight line for WhatsApp, e.g. "⚖️ 210 g on 23/12, 97 g under chart, gaining 1.4 g a day". */
function waWeight(x: FeedAssessment): string {
  const w = x.weight;
  if (!w) return '⚖️ No weight yet: weigh first';
  const gap = w.chartGrams == null ? 0 : Math.round(w.grams - w.chartGrams);
  return [
    `⚖️ ${w.grams} g on ${fmtDate(w.date).replace(/\/\d+$/, '')}`,
    gap < 0 ? `${-gap} g under chart` : null,
    w.gainPerDay == null ? null : w.gainPerDay > 0 ? `gaining ${gramsPerDay(w.gainPerDay)}` : w.gainPerDay < 0 ? `losing ${gramsPerDay(-w.gainPerDay)}` : 'no gain',
    w.stale ? '*weigh first*' : null,
  ]
    .filter(Boolean)
    .join(', ');
}

function goatRecipeFor(ml: number): string {
  const glucose = Math.round(((ml * 3.5) / 100) * 10) / 10;
  const syrup = Math.round((ml / 100) * 10) / 10;
  return `${ml} mL goat's milk + ${glucose} g Glucodin + ${syrup} mL Troy/Vetsense calcium syrup`;
}

export function buildFeedAlert(
  animals: AlertAnimal[],
  now: Date,
  formula: AlertFormula,
  appUrl = 'https://wild-track360.vercel.app'
): FeedAlert {
  const today = sydneyDate(now);
  const yesterday = new Date(Date.parse(today + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
  const lines: AlertLine[] = animals.map((a) => {
    const x = assessFeed(a, today, formula);
    const who = { name: a.name, orgAnimalId: a.orgAnimalId, sex: a.sex };
    if (!x) return { ...who, today: null, basis: null, assessment: null, changed: false };
    // "Now weaned" would contradict a hold.
    const t = x.status === 'hold' && x.agePlan.weaned ? { ...x.plan, milestone: null } : { ...x.plan, milestone: x.agePlan.milestone };
    const y = assessFeed(asOfYesterday(a, now), yesterday, formula);
    return { ...who, today: t, basis: x.basis, assessment: x, changed: assessmentsDiffer(x, y) || !!t.milestone };
  });
  const changed = lines.filter((l) => l.changed);
  const saltedWater = saltedWaterOk(animals, today);
  const saltedWaterNew = saltedWaterStartsToday(animals, today);
  const anyChanged = changed.length > 0 || saltedWaterNew;
  const nice = new Date(today + 'T00:00:00Z').toLocaleDateString('en-AU', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

  const held = lines.filter((l) => l.assessment?.status === 'hold');
  const changeList = changed
    .filter((l) => l.assessment!.status !== 'hold')
    .map((l) => `${l.name} ${l.today!.weaned ? 'weaned' : `${l.today!.dailyMl} mL/day`}`);
  // Holds are always named, changed or not: they are what a carer must not miss.
  if (held.length > 0) changeList.push(`hold milk for ${held.map((l) => l.name).join(', ')}`);
  if (saltedWaterNew) changeList.push('salted water now OK');
  const subject = anyChanged ? `Feed change ${nice}: ${changeList.join(', ')}` : `Feeds ${nice}: no changes`;

  const totalToday = lines.reduce((s, l) => s + (l.today && !l.today.weaned ? l.today.dailyMl : 0), 0);

  const textLines: string[] = [
    `Flying-fox feeds for ${nice} (${FORMULA_LABEL[formula]})`,
    '',
  ];
  const htmlRows: string[] = [];
  const milkLines = lines.filter((l) => l.today && !l.today.weaned);
  const feedCounts = new Set(milkLines.map((l) => l.today!.feedsPerDay));
  const sharedTimes = feedCounts.size === 1 ? FEED_TIMES[[...feedCounts][0]] : undefined;
  // Emoji survive copy-and-paste into WhatsApp, but WhatsApp Desktop turns
  // emoji from a wa.me share link into ? boxes (10 Dec 2026). So the email's
  // button opens a copy page (/api/internal/feed-share), not wa.me.
  const waLines: string[] = [`🦇 *Flying-fox feeds · ${nice}*`, `🍼 ${FORMULA_LABEL[formula][0].toUpperCase()}${FORMULA_LABEL[formula].slice(1)}`];
  if (sharedTimes) waLines.push(`⏰ ${sharedTimes.split(', ').join(' · ')}`);
  waLines.push('');
  for (const l of lines) {
    const id = l.orgAnimalId ? ` (${l.orgAnimalId.replace(/^.*-(\d+)$/, '$1')})` : '';
    if (!l.today) {
      textLines.push(`${l.name}${id}: no forearm or date of birth recorded, can't work out age.`);
      htmlRows.push(`<tr><td>${nailDot(l.name)}<b>${l.name}</b>${id}</td><td colspan="2">No forearm or date of birth recorded, can't work out age.</td></tr>`);
      if (waLines[waLines.length - 1] !== '') waLines.push('');
      waLines.push(`${nailColour(l.name).emoji} *${l.name}*: no forearm or date of birth recorded, check WildTrack360`);
      continue;
    }
    const p = l.today;
    const times = FEED_TIMES[p.feedsPerDay] ? ` at ${FEED_TIMES[p.feedsPerDay]}` : '';
    const flag = l.changed ? 'CHANGED: ' : '';
    const x = l.assessment!;
    const b = l.basis!;
    const headline = describeAssessment(x);
    const why = statusNote(x);
    const wt = weightNote(x);
    textLines.push(`${flag}${l.name}${id}, day ${b.ageDays}: ${headline}${p.weaned ? '' : times}`);
    if (why) textLines.push(`   ${why}`);
    textLines.push(`   ${wt}`);
    const ageNote =
      b.source === 'intake-forearm'
        ? `Age from intake forearm ${b.intakeForearmMm} mm on ${fmtDate(b.intakeDate!)}${b.outsideChart ? ' (outside the chart, check)' : ''}.` +
          (b.latestDate !== b.intakeDate
            ? ` Latest forearm ${b.latestForearmMm} mm on ${fmtDate(b.latestDate!)}; chart forearm for day ${b.ageDays} is ${chartForearmForAge(b.ageDays) ?? 'n/a'} mm.`
            : '')
        : 'No forearm recorded: age is from the date of birth in WildTrack360.';
    textLines.push(`   ${ageNote}`);
    if (p.milestone) textLines.push(`   Chart note: ${p.milestone}`);
    const waTimes = p.weaned || sharedTimes ? '' : times;
    if (waLines[waLines.length - 1] !== '') waLines.push('');
    waLines.push(`${nailColour(l.name).emoji} *${l.name}*  ·  ${sexWord(l.sex).replace(' · ', '')}${sexWord(l.sex) ? ', ' : ''}${ageWords(b.ageDays)}`);
    if (x.status === 'hold') waLines.push(`✋ *Hold: don't cut milk*`);
    if (!(x.status === 'hold' && p.weaned)) {
      const forWeight = x.status !== 'chart' && x.plan !== x.agePlan ? ` (for ${x.weight!.grams} g)` : '';
      waLines.push(`${describeShort(p)}${forWeight}${waTimes}`);
    }
    if (x.status === 'arrival') waLines.push(`New arrival: work up to ${x.agePlan.dailyMl} mL a day`);
    if (l.changed) waLines.push('🔺 _Feed changed today_');
    if (p.milestone) waLines.push(`📌 _${p.milestone}_`);
    waLines.push(waWeight(x));
    htmlRows.push(
      `<tr style="${l.changed ? 'background:#fff7d6' : ''}"><td>${nailDot(l.name)}<b>${l.name}</b>${id}${l.changed ? ' <span style="color:#b45309">changed</span>' : ''}</td><td>day ${b.ageDays}</td><td>${x.status === 'hold' ? `<b style="color:#b91c1c">${headline}</b>` : headline}${p.weaned || !times ? '' : `<br><span style="color:#666">${times.replace(' at ', '')}</span>`}${why ? `<br>${why}` : ''}<br><span style="${x.slowGain || x.weighDue ? 'color:#b45309;font-weight:bold' : 'color:#444'};font-size:13px">${wt}</span><br><span style="color:#666;font-size:12px">${ageNote}</span>${p.milestone ? `<br><i>Chart note: ${p.milestone}</i>` : ''}</td></tr>`
    );
  }

  // Safety note for held pups: the chart amount may be well above what they are on now.
  const holdNote =
    held.length > 0
      ? `Held pups: if a pup is already on less milk than shown, don't jump to that amount. Build up gradually, offer, never force, and ask your vet how fast. If weight has slowed or stopped, get help from your vet or an experienced flying-fox carer straight away (Flying-fox Manual v4, 3.041 p.514).`
      : '';
  const recipe =
    formula === 'goats-milk' && totalToday > 0
      ? `Make up for today (all pups, ${Math.round(totalToday)} mL): ${goatRecipeFor(Math.ceil(totalToday))}.`
      : '';
  const derived =
    formula === 'goats-milk'
      ? "Volumes: Pinson, Flying-fox Milk Replacer chart v3 (cow's milk, 2 Feb 2026), which the Flying-fox Manual v4 (3.025) uses for goat's milk. Recipe per 100 mL from the Manual (3.021)."
      : 'Volumes: Pinson, Biolac Flying-fox Milk chart v4 (2 Feb 2026), Flying-fox Manual v4 (3.025).';
  const footer =
    'Settled pups are fed for their age, set by intake forearm. New arrivals are fed for their latest weight, and should be on milk-for-age by the end of their second week in care (Manual 3.027 p.423). From day 70, milk is only cut if the latest weights show a gain of at least 2.6 g a day (the figure is from Manual 3.041 p.514; the hold is our own shelter rule). The chart is a guide only: offer, never force.';

  if (recipe) {
    const ml = Math.ceil(totalToday);
    const glucose = Math.round(((ml * 3.5) / 100) * 10) / 10;
    const syrup = Math.round((ml / 100) * 10) / 10;
    waLines.push('', `🥛 *Make up today:* ${ml} mL goat's milk · ${glucose} g Glucodin · ${syrup} mL calcium syrup`);
  }
  const saltedHeading = 'Now OK to make lightly salted water available in drippers';
  const saltedWhy = 'All pups in care are now 11 weeks or older by forearm.';
  if (saltedWater) waLines.push('', `🧂 *${saltedHeading}*`, `${saltedWhy} ${SALTED_WATER_RECIPE}`, SALTED_WATER_CARE);
  if (holdNote) waLines.push('', "✋ _Held pups: if already on less milk than shown, build up gradually. Don't jump to it._");
  waLines.push('', '💛 _Offer, never force: the chart is a guide only._');
  const whatsappText = waLines.join('\n');
  const whatsappUrl = whatsappShareUrl(whatsappText);
  const shareUrl = feedSharePageUrl(whatsappText, appUrl);

  if (saltedWater) textLines.push('', `${saltedHeading}. ${saltedWhy}`, `Recipe: ${SALTED_WATER_RECIPE}`, `${SALTED_WATER_CARE} (${SALTED_WATER_SOURCE})`);
  if (holdNote) textLines.push('', holdNote);
  textLines.push('', recipe, derived, footer, '', `Copy for the shelter WhatsApp group: ${shareUrl}`, '', `WildTrack360: ${appUrl}/tools/growth-comparison`);
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">
<p><b>Flying-fox feeds for ${nice}</b> (${FORMULA_LABEL[formula]})</p>
<table cellpadding="6" style="border-collapse:collapse;border:1px solid #ddd">${htmlRows.join('')}</table>
${holdNote ? `<div style="background:#fdecec;color:#222;border-left:4px solid #b91c1c;padding:10px 14px;margin:12px 0">${holdNote}</div>` : ''}
${recipe ? `<p>${recipe}</p>` : ''}
${saltedWater ? `<div style="background:#e8f3ee;border-left:4px solid #2d6a4f;padding:10px 14px;margin:12px 0"><b>${saltedHeading}</b><br>${saltedWhy}<br><b>Recipe:</b> ${SALTED_WATER_RECIPE}<br>${SALTED_WATER_CARE}<br><span style="color:#666;font-size:12px">${SALTED_WATER_SOURCE}</span></div>` : ''}
<p><a href="${shareUrl}" style="display:inline-block;background:#25D366;color:#ffffff;text-decoration:none;font-weight:bold;padding:10px 18px;border-radius:6px">Copy for WhatsApp group</a><br><span style="color:#666;font-size:12px">Opens today's feeds with a Copy button. Copy, open the shelter group, paste and send.</span></p>
<p style="color:#666;font-size:12px">${derived} ${footer}</p>
<p style="font-size:12px"><a href="${appUrl}/tools/growth-comparison">Open WildTrack360 growth comparison</a></p>
</div>`;

  return { date: today, formula, lines, anyChanged, saltedWater, subject, text: textLines.filter((x, i, arr) => x !== '' || arr[i - 1] !== '').join('\n'), html, whatsappText, whatsappUrl, shareUrl };
}
