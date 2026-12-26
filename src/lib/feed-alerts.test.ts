import { describe, expect, it } from 'vitest';
import { nailColour } from './nail-colours';
import {
  PINSON_COWS_FEED_CHART,
  PINSON_FEED_CHART,
  ageForForearm,
  ageWords,
  assessFeed,
  buildFeedAlert,
  chartDayForWeight,
  feedPlanForAge,
  resolveAge,
  sydneyDate,
  sydneyHour,
} from './feed-alerts';

/**
 * Feed volumes go straight into a daily email carers act on, so every value
 * is pinned to the printed charts. If a test here fails, the chart data has
 * changed: check it against the PDF before touching the test.
 */

const days = (chart: [number, number, number[]][]) => chart.map((r) => r[0]);
const at = (chart: [number, number, number[]][], d: number) => chart.find((r) => r[0] === d)!;

describe("Pinson & Kerr cow's milk chart (used for goat's milk)", () => {
  it('has every day from 1 to 78', () => {
    expect(days(PINSON_COWS_FEED_CHART)).toEqual(Array.from({ length: 78 }, (_, i) => i + 1));
  });

  it('every day’s feeds add up to its mL/day', () => {
    for (const [d, ml, s] of PINSON_COWS_FEED_CHART) {
      expect(s.reduce((a, b) => a + b, 0), `day ${d}`).toBe(ml);
    }
  });

  it('matches every printed weekly row', () => {
    expect(at(PINSON_COWS_FEED_CHART, 1)).toEqual([1, 23, [4, 4, 5, 5, 5]]);
    expect(at(PINSON_COWS_FEED_CHART, 7)).toEqual([7, 26, [5, 5, 5, 5, 6]]);
    expect(at(PINSON_COWS_FEED_CHART, 14)).toEqual([14, 31, [6, 6, 6, 6, 7]]);
    expect(at(PINSON_COWS_FEED_CHART, 21)).toEqual([21, 36, [7, 7, 7, 7, 8]]);
    expect(at(PINSON_COWS_FEED_CHART, 28)).toEqual([28, 41, [10, 10, 10, 11]]);
    expect(at(PINSON_COWS_FEED_CHART, 35)).toEqual([35, 46, [11, 11, 12, 12]]);
    expect(at(PINSON_COWS_FEED_CHART, 42)).toEqual([42, 50, [12, 12, 13, 13]]);
    expect(at(PINSON_COWS_FEED_CHART, 49)).toEqual([49, 53, [13, 13, 13, 14]]);
    expect(at(PINSON_COWS_FEED_CHART, 56)).toEqual([56, 56, [14, 14, 14, 14]]);
    expect(at(PINSON_COWS_FEED_CHART, 63)).toEqual([63, 58, [14, 14, 15, 15]]);
    expect(at(PINSON_COWS_FEED_CHART, 70)).toEqual([70, 45, [15, 15, 15]]);
    expect(at(PINSON_COWS_FEED_CHART, 73)).toEqual([73, 30, [15, 15]]);
    expect(at(PINSON_COWS_FEED_CHART, 77)).toEqual([77, 15, [15]]);
  });

  it('never exceeds 15 mL a feed, and volume only rises until weaning starts (day 70)', () => {
    for (const [d, ml, s] of PINSON_COWS_FEED_CHART) {
      expect(Math.max(...s), `day ${d}`).toBeLessThanOrEqual(15);
      if (d > 1 && d < 70) expect(ml, `day ${d}`).toBeGreaterThanOrEqual(at(PINSON_COWS_FEED_CHART, d - 1)[1]);
    }
  });
});

describe('Pinson & Kerr Biolac chart v3', () => {
  it('has every day 1-78, each adding up', () => {
    expect(days(PINSON_FEED_CHART)).toEqual(Array.from({ length: 78 }, (_, i) => i + 1));
    for (const [d, ml, s] of PINSON_FEED_CHART) expect(s.reduce((a, b) => a + b, 0), `day ${d}`).toBe(ml);
  });

  it('matches printed rows, including the worked example in Manual 3.026 (day 17 = 24 mL)', () => {
    expect(at(PINSON_FEED_CHART, 1)).toEqual([1, 18, [3, 3, 4, 4, 4]]);
    expect(at(PINSON_FEED_CHART, 17)).toEqual([17, 24, [4, 5, 5, 5, 5]]);
    expect(at(PINSON_FEED_CHART, 28)).toEqual([28, 31, [7, 8, 8, 8]]);
    expect(at(PINSON_FEED_CHART, 62)).toEqual([62, 60, [15, 15, 15, 15]]);
  });

  it('is a lower volume than the cow’s milk chart every day to 8 weeks (as printed; they cross near day 60)', () => {
    for (let d = 1; d <= 56; d++) expect(at(PINSON_FEED_CHART, d)[1], `day ${d}`).toBeLessThan(at(PINSON_COWS_FEED_CHART, d)[1]);
  });
});

describe('ageForForearm (Pinson forearm column)', () => {
  it('reads exact chart values as that day', () => {
    expect(ageForForearm(57.5).ageDays).toBe(1);
    expect(ageForForearm(63).ageDays).toBe(5);
    expect(ageForForearm(73.5).ageDays).toBe(14);
    expect(ageForForearm(77).ageDays).toBe(17); // Manual 3.026 worked example: 77 mm = about 17 days
  });
  it('interpolates between days and rounds to the nearest', () => {
    expect(ageForForearm(74).ageDays).toBe(14); // 73.5 (d14) .. 75 (d15) -> 14.33
    expect(ageForForearm(79).ageDays).toBe(19); // 78.5 (d18) .. 79.5 (d19) -> 18.5 -> 19
  });
  it('flags a forearm outside the chart', () => {
    expect(ageForForearm(50)).toEqual({ ageDays: 1, outsideChart: true });
  });
});

describe("feedPlanForAge: goat's milk uses the cow's milk chart as printed", () => {
  it('no scaling, no rounding', () => {
    expect(feedPlanForAge(13, 'goats-milk')).toMatchObject({ dailyMl: 30, schedule: [6, 6, 6, 6, 6], feedsPerDay: 5 });
    expect(feedPlanForAge(16, 'goats-milk')).toMatchObject({ dailyMl: 33, schedule: [6, 6, 7, 7, 7] });
    expect(feedPlanForAge(16, 'biolac')).toMatchObject({ dailyMl: 23, schedule: [4, 4, 5, 5, 5] });
  });
  it('is weaned from day 79', () => {
    expect(feedPlanForAge(79, 'goats-milk')).toMatchObject({ weaned: true, dailyMl: 0 });
  });
  it('uses each chart’s own stage notes', () => {
    expect(feedPlanForAge(28, 'goats-milk').milestone).toMatch(/5 feeds a day to 4/);
    expect(feedPlanForAge(62, 'goats-milk').milestone).toBeNull(); // the 15 mL note is Biolac-only
    expect(feedPlanForAge(62, 'biolac').milestone).toMatch(/15 mL/);
  });
});

// Made-up pups. Measurements are stored at Sydney local times.
const pip = {
  name: 'Pip',
  orgAnimalId: 'TEST-0001',
  dateOfBirth: new Date('2026-10-07T13:00:00.000Z'),
  measurements: [
    { date: new Date('2026-10-14T13:00:00.000Z'), armLengthMm: 65 }, // 15 Oct, intake
    { date: new Date('2026-10-17T13:00:00.000Z'), armLengthMm: 69 },
    { date: new Date('2026-10-21T01:00:00.000Z'), armLengthMm: 72 }, // 21 Oct noon
  ],
};
const moss = {
  name: 'Moss',
  orgAnimalId: 'TEST-0002',
  dateOfBirth: new Date('2026-10-05T13:00:00.000Z'),
  measurements: [
    { date: new Date('2026-10-16T13:00:00.000Z'), armLengthMm: 71.5 }, // 17 Oct, intake
    { date: new Date('2026-10-21T01:00:00.000Z'), armLengthMm: 75.5 },
  ],
};

describe('resolveAge follows the Manual: intake forearm, then count days', () => {
  it('Pip: 65 mm on 15 Oct = day 7, so day 13 on 21 Oct', () => {
    const b = resolveAge(pip, '2026-10-21')!;
    expect(b).toMatchObject({ ageDays: 13, source: 'intake-forearm', intakeForearmMm: 65, latestForearmMm: 72 });
  });
  it('Moss: 71.5 mm on 17 Oct = day 12, so day 16 on 21 Oct', () => {
    expect(resolveAge(moss, '2026-10-21')!.ageDays).toBe(16);
  });
  it('ignores later forearms for age (they are shown, not used)', () => {
    const later = { ...moss, measurements: [...moss.measurements, { date: new Date('2026-10-22T01:00:00.000Z'), armLengthMm: 88 }] };
    expect(resolveAge(later, '2026-10-21')!.ageDays).toBe(16);
  });
  it('falls back to date of birth when no forearm is recorded', () => {
    expect(resolveAge({ ...moss, measurements: [] }, '2026-10-21')).toMatchObject({ ageDays: 15, source: 'date-of-birth' });
  });
});

describe('buildFeedAlert', () => {
  // 6:05am Sydney on 22 Oct = 19:05 UTC on 21 Oct.
  const now = new Date('2026-10-21T19:05:00.000Z');

  it("gives the cow's milk chart volumes for goat's milk", () => {
    const a = buildFeedAlert([pip, moss], now, 'goats-milk');
    expect(a.date).toBe('2026-10-22');
    const [b, s] = a.lines;
    expect(b.today).toMatchObject({ ageDays: 14, dailyMl: 31, schedule: [6, 6, 6, 6, 7] });
    expect(s.today).toMatchObject({ ageDays: 17, dailyMl: 33, schedule: [6, 6, 7, 7, 7] });
    // Pip 30 -> 31 changes; Moss 33 -> 33 doesn't.
    expect(b.changed).toBe(true);
    expect(s.changed).toBe(false);
    expect(a.subject).toBe('Feed change Thu, 22 Oct: Pip 31 mL/day');
    expect(a.text).toMatch(/Age from intake forearm 65 mm on 15\/10\/2026/);
    expect(a.text).toMatch(/goat's milk/);
    expect(a.text).not.toMatch(/derived/i);
  });

  it('builds a one-tap WhatsApp share with the same volumes as the email', () => {
    const a = buildFeedAlert([pip, moss], now, 'goats-milk');
    expect(a.whatsappText).toMatch(/^🦇 \*Flying-fox feeds · Thu, 22 Oct\*/);
    expect(a.whatsappText).toMatch(/\*Pip\*  ·  2 weeks\n31 mL a day → 6 \/ 6 \/ 6 \/ 6 \/ 7 mL\n🔺 _Feed changed today_/);
    expect(a.whatsappText).toMatch(/\*Moss\*  ·  2 weeks 3 days\n33 mL a day/);
    expect(a.whatsappText).toMatch(/64 mL goat's milk · 2\.2 g Glucodin/);
    expect(a.whatsappText).toMatch(/⏰ 7am · 11am · 3pm · 7pm · 11pm/);
    expect(a.whatsappUrl.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(a.whatsappUrl.slice('https://wa.me/?text='.length))).toBe(a.whatsappText);
    // The email links to the copy page (emoji survive paste, not wa.me on Desktop).
    expect(a.shareUrl.startsWith('https://wild-track360.vercel.app/api/internal/feed-share?t=')).toBe(true);
    expect(decodeURIComponent(a.shareUrl.split('?t=')[1])).toBe(a.whatsappText);
    expect(a.html).toContain(`href="${a.shareUrl}"`);
    expect(a.html).toContain('Copy for WhatsApp group');
    expect(a.text).toContain(a.shareUrl);
  });

  it('flags the 2-week chart note', () => {
    const a = buildFeedAlert([pip], now, 'goats-milk');
    expect(a.text).toMatch(/Chart note: Start the transition to feeding for age/);
  });

  it("scales the goat's milk recipe to the day's total", () => {
    const a = buildFeedAlert([pip, moss], now, 'goats-milk');
    // 31 + 33 = 64 mL: 3.5 g Glucodin and 1 mL calcium syrup per 100 mL.
    expect(a.text).toMatch(/64 mL goat's milk \+ 2\.2 g Glucodin \+ 0\.6 mL Troy\/Vetsense calcium syrup/);
  });

  it("starts fruit on Pinson's day 49, with the shelter's soft-cooked apple instructions", () => {
    for (const formula of ['goats-milk', 'biolac'] as const) {
      expect(feedPlanForAge(49, formula).milestone).toMatch(/^Introduce fruit.*apple.*steamed or microwaved until soft.*cool/);
      for (let day = 29; day <= 69; day++) {
        if (day !== 49) expect(feedPlanForAge(day, formula).milestone ?? '').not.toMatch(/apple|fruit/i);
      }
    }
    // Intake 86 mm on 8 Nov = day 25, so day 49 falls on 2 Dec.
    const fern = {
      name: 'Fern',
      orgAnimalId: 'TEST-0003',
      dateOfBirth: null,
      measurements: [{ date: new Date('2026-11-08T03:45:00.000Z'), armLengthMm: 86 }],
    };
    const on = buildFeedAlert([fern], new Date('2026-12-01T20:00:00.000Z'), 'goats-milk');
    expect(on.lines[0].today?.ageDays).toBe(49);
    expect(on.lines[0].changed).toBe(true); // the note alone triggers the email
    expect(on.text).toMatch(/Chart note: Introduce fruit, starting with apple\. Offer it steamed or microwaved/);
    expect(on.html).toMatch(/steamed or microwaved until soft/);
    const dayBefore = buildFeedAlert([fern], new Date('2026-11-30T20:00:00.000Z'), 'goats-milk');
    expect(dayBefore.text).not.toMatch(/apple/);
  });

  it('copes with a pup with no forearm or date of birth', () => {
    const a = buildFeedAlert([{ name: 'X', orgAnimalId: null, dateOfBirth: null }], now, 'goats-milk');
    expect(a.lines[0].today).toBeNull();
    expect(a.text).toMatch(/no forearm or date of birth/);
  });
});

describe('salted water note (Flying-fox Manual v4 s3.029: never under 11 weeks)', () => {
  const at = (iso: string) => new Date(`${iso}T06:00:00+11:00`);
  const pup = (name: string, ...m: [string, number][]) => ({
    name,
    orgAnimalId: null,
    dateOfBirth: null,
    measurements: m.map(([d, fa]) => ({ date: new Date(`${d}T12:00:00+11:00`), armLengthMm: fa })),
  });
  // Made-up pups. The youngest two are day 42 on 1 Dec, so day 77 on 5 Jan.
  const pups = [
    pup('Pip', ['2026-10-15', 65], ['2026-12-08', 115]),
    pup('Fern', ['2026-11-08', 86], ['2026-12-08', 113]),
    pup('Wren', ['2026-12-02', 116], ['2026-12-08', 117]),
    pup('Clover', ['2026-12-01', 102]),
    pup('Dune', ['2026-12-01', 102]),
    pup('Olive', ['2026-12-13', 120]),
  ];
  const build = (a: typeof pups, iso: string) => buildFeedAlert(a, at(iso), 'goats-milk');

  it('stays out while the youngest is under 11 weeks, even if others are older', () => {
    for (const d of ['2026-12-16', '2026-12-28', '2027-01-04']) {
      const a = build(pups, d);
      expect(a.saltedWater).toBe(false);
      expect(a.text + a.html + a.whatsappText).not.toMatch(/salt/i);
    }
  });

  it('appears the day the youngest reaches day 77, with the recipe, in all three versions', () => {
    const a = build(pups, '2027-01-05');
    expect(a.anyChanged).toBe(true);
    expect(a.subject).toContain('salted water now OK');
    for (const v of [a.text, a.html, a.whatsappText]) {
      expect(v).toContain('Now OK to make lightly salted water available in drippers');
      expect(v).toContain('1 level teaspoon of iodised table salt into 2 litres of water');
      expect(v).toContain('always keep plain water available');
    }
  });

  it('stays in later emails but is only announced once', () => {
    const a = build(pups, '2027-01-06');
    expect(a.saltedWater).toBe(true);
    expect(a.subject).not.toContain('salted water');
  });

  it('waits if the latest forearm says a pup is younger than its intake age', () => {
    const slow = [pup('Slow', ['2026-12-01', 102], ['2026-12-20', 112])];
    expect(build(slow, '2027-01-05').saltedWater).toBe(false);
    expect(build(slow, '2027-01-11').saltedWater).toBe(false);
    expect(build(slow, '2027-01-12').subject).toContain('salted water now OK');
  });

  it('still emails if a re-measure tips the youngest over', () => {
    const remeasured = [pup('Slow', ['2026-12-01', 102], ['2026-12-20', 112], ['2027-01-07', 131])];
    const a = build(remeasured, '2027-01-08');
    expect(a.anyChanged).toBe(true);
    expect(a.subject).toContain('salted water now OK');
    expect(build(remeasured, '2027-01-09').subject).not.toContain('salted water');
  });

  it('is held back by a new young arrival, or a pup with no known age', () => {
    expect(build([...pups, pup('New', ['2027-01-09', 90])], '2027-01-10').saltedWater).toBe(false);
    expect(build([...pups, pup('Unknown')], '2027-01-10').saltedWater).toBe(false);
    expect(build([], '2027-01-10').saltedWater).toBe(false);
  });
});

describe('latest weight decides new-arrival milk and weaning (26 Dec 2026)', () => {
  // Made-up pups. [date, forearm, weight]. Day 1 on the chart = 57.5 mm.
  type M = [string, number | null, number | null];
  const pup = (name: string, ...m: M[]) => ({
    name,
    orgAnimalId: null,
    dateOfBirth: null,
    measurements: m.map(([d, armLengthMm, weightGrams]) => ({ date: new Date(`${d}T12:00:00+11:00`), armLengthMm, weightGrams })),
  });
  const TODAY = '2026-12-26';
  const at = (iso: string) => new Date(`${iso}T06:05:00+11:00`);
  // 57.5 mm on 6 Oct = day 1, so day 82 on 26 Dec. 9 Oct -> 79, 15 Oct -> 73, 25 Oct -> 63.
  const assess = (p: ReturnType<typeof pup>, d = TODAY) => assessFeed(p, d, 'goats-milk')!;

  it('holds a stalled pup that the chart calls weaned', () => {
    const x = assess(pup('Stalled', ['2026-10-06', 57.5, 70], ['2026-12-10', 116, 205], ['2026-12-23', 121, 203]));
    expect(x.basis.ageDays).toBe(82);
    expect(x.agePlan.weaned).toBe(true);
    expect(x).toMatchObject({ status: 'hold', slowGain: true, weighDue: false });
    expect(x.plan).toMatchObject({ weaned: false, dailyMl: 54 }); // 202 g row, day 52
    expect(x.weight).toMatchObject({ grams: 203, chartGrams: 307, gainPerDay: -0.2 });
  });

  it('lets a pup that is gaining well wean on the chart', () => {
    const p = pup('Thriving', ['2026-10-06', 57.5, 70], ['2026-12-10', 118, 215], ['2026-12-23', 124, 270]);
    expect(assess(p)).toMatchObject({ status: 'chart', slowGain: false });
    expect(assess(p).plan.weaned).toBe(true);
    // A late weigh-in is flagged, but doesn't put a weaned pup back on milk.
    expect(assess(p, '2027-01-05')).toMatchObject({ status: 'chart', weighDue: true });
  });

  it('will not cut milk mid-weaning on an old weight, no weight, or a single weight', () => {
    const old = pup('Old', ['2026-10-15', 57.5, 70], ['2026-12-05', 110, 190], ['2026-12-15', 116, 230]);
    expect(assess(old)).toMatchObject({ status: 'hold', weighDue: true, slowGain: false });
    const none = assess(pup('None', ['2026-10-15', 57.5, null]));
    expect(none).toMatchObject({ status: 'hold', weighDue: true, weight: null });
    const once = assess(pup('Once', ['2026-12-23', 124, 220]));
    expect(once).toMatchObject({ status: 'hold', newArrival: true });
    expect(once.plan.dailyMl).toBe(56);
  });

  it('counts 2.6 g a day as enough, and 2.5 as too slow', () => {
    const g = (w: number) => assess(pup('Edge', ['2026-10-15', 57.5, 70], ['2026-12-13', 118, 200], ['2026-12-23', 121, w]));
    expect(g(226).status).toBe('chart');
    expect(g(225).status).toBe('hold');
  });

  it('a hold never gives less than the chart amount for age', () => {
    // 295 g is day 76 on the chart (15 mL); the pup is day 73 (30 mL).
    const x = assess(pup('Heavy', ['2026-10-15', 57.5, 70], ['2026-12-13', 122, 290], ['2026-12-23', 125, 295]));
    expect(x.status).toBe('hold');
    expect(x.plan.dailyMl).toBe(30);
  });

  it('never cuts milk for a settled pup under 70 days because it is small', () => {
    const x = assess(pup('Small', ['2026-10-25', 57.5, 60], ['2026-12-10', 105, 150], ['2026-12-23', 112, 180]));
    expect(x.basis.ageDays).toBe(63);
    expect(x.status).toBe('chart');
    expect(x.plan.dailyMl).toBe(58);
  });

  it('feeds a light new arrival for weight, then for age from day 14 in care', () => {
    const p = pup('New', ['2026-12-20', 77, 76]); // the Manual's own example, 3.027 p.423
    const x = assess(p, '2026-12-20');
    expect(x.basis.ageDays).toBe(17);
    expect(x).toMatchObject({ status: 'arrival', newArrival: true });
    expect(x.plan.dailyMl).toBe(26); // day 6 row
    expect(x.agePlan.dailyMl).toBe(33);
    expect(assessFeed(p, '2026-12-20', 'biolac')!.plan.dailyMl).toBe(19); // as printed in the Manual
    expect(assess(p, '2027-01-02').status).toBe('arrival');
    expect(assess(p, '2027-01-03').status).toBe('chart');
  });

  it('stops holding after 15 weeks', () => {
    const p = pup('Older', ['2026-10-06', 57.5, 70], ['2027-01-08', 128, 260], ['2027-01-16', 128, 262]);
    expect(assess(p, '2027-01-18')).toMatchObject({ status: 'hold' }); // day 105
    expect(assess(p, '2027-01-19')).toMatchObject({ status: 'chart', slowGain: true }); // day 106
  });

  it('rounds weight down to a chart row, never up', () => {
    expect(chartDayForWeight(194)).toBe(49);
    expect(chartDayForWeight(195)).toBe(50);
    expect(chartDayForWeight(50)).toBe(1);
  });

  it('says so in the subject, email and WhatsApp, without "weaned"', () => {
    const stalled = pup('Stalled', ['2026-10-06', 57.5, 70], ['2026-12-10', 116, 205], ['2026-12-23', 121, 203]);
    const a = buildFeedAlert([stalled], at('2026-12-23'), 'goats-milk'); // day 79: chart's "now weaned" note
    expect(a.text).not.toMatch(/All orphans should now be weaned/);
    const b = buildFeedAlert([stalled, pip], at(TODAY), 'goats-milk');
    expect(b.subject).toMatch(/hold milk for Stalled/);
    expect(b.text).toMatch(/day 82: HOLD, don't cut milk\. Chart milk for 203 g: 54 mL\/day/);
    expect(b.text).toMatch(/Weight 203 g on 23\/12\/2026, 104 g under the chart \(307 g\)/);
    expect(b.text).toMatch(/don't jump to that amount/);
    expect(b.whatsappText).toMatch(/Hold: don't cut milk/);
    expect(b.html).toMatch(/HOLD, don't cut milk/);
  });

  it('emails when a new weight changes the advice', () => {
    const p = pup('Turns', ['2026-10-06', 57.5, 70], ['2026-12-10', 116, 205], ['2026-12-18', 121, 206]);
    expect(buildFeedAlert([p], at('2026-12-24'), 'goats-milk').lines[0].changed).toBe(false);
    const better = { ...p, measurements: [...p.measurements, { date: new Date('2026-12-25T12:00:00+11:00'), armLengthMm: null, weightGrams: 230 }] };
    const a = buildFeedAlert([better], at(TODAY), 'goats-milk');
    expect(a.lines[0]).toMatchObject({ changed: true, assessment: { status: 'chart' } });
  });
});

describe('Sydney time helpers', () => {
  it('handles daylight saving: 19:00 UTC is 6am in October (AEDT)', () => {
    expect(sydneyHour(new Date('2026-10-20T19:10:00.000Z'))).toBe(6);
    expect(sydneyDate(new Date('2026-10-20T19:10:00.000Z'))).toBe('2026-10-21');
  });
  it('and 20:00 UTC is 6am in June (AEST)', () => {
    expect(sydneyHour(new Date('2027-06-10T20:10:00.000Z'))).toBe(6);
  });
});

describe('nailColour', () => {
  it('maps nail-paint names to a colour marker', () => {
    expect(nailColour('Glitter Green').emoji).toBe('💚✨');
    expect(nailColour('Green').emoji).toBe('💚');
    expect(nailColour('Light Blue').emoji).toBe('🩵');
    expect(nailColour('Pink').emoji).toBe('🩷');
    expect(nailColour('Orange').emoji).toBe('🧡');
    expect(nailColour('Grey').emoji).toBe('🩶');
    expect(nailColour('Moss')).toEqual({ emoji: '🦇', css: null });
  });
});

describe('ageWords', () => {
  it('writes chart ages in weeks and days', () => {
    expect(ageWords(66)).toBe('9 weeks 3 days');
    expect(ageWords(7)).toBe('1 week');
    expect(ageWords(8)).toBe('1 week 1 day');
    expect(ageWords(5)).toBe('5 days');
  });
});
