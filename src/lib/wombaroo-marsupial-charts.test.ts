import { describe, expect, it } from 'vitest';
import {
  COMMON_BRUSHTAIL_POSSUM,
  COMMON_RINGTAIL_POSSUM,
  COMMON_WOMBAT,
  EASTERN_GREY_KANGAROO,
  RED_NECKED_WALLABY,
  SOUTHERN_KOALA,
  SUGAR_GLIDER,
  SWAMP_WALLABY,
  WOMBAROO_MARSUPIAL_CHARTS,
  type WombarooSpeciesChart,
  wombarooMarsupialChartFor,
  wombarooMarsupialReference,
  wombarooRowForWeight,
  wombarooRowForAge,
  estimateAgeFromMeasurement,
  ageMeasurementsFor,
  typicalWeightForAge,
} from './wombaroo-marsupial-charts';
import { wombarooChartFor } from './wombaroo-charts';
import { WOMBAROO_CHART_SOURCE } from './wombaroo-ghff-chart';
import { GOULDS_WOMBAROO_SOURCE } from './goulds-wattled-bat-chart';

// Every printed row, [age, tail, foot, head, leg, weight, feed], as published in
// Wombaroo's 2026 Growth & Feeding Charts. Read from the rendered PDFs and
// machine-checked against each PDF's text on 18 Dec 2026. If Wombaroo revise a
// chart, update both the chart and this table from the new PDF.
const PRINTED: [WombarooSpeciesChart, (number | null)[][]][] = [
  [EASTERN_GREY_KANGAROO, [
    [60, 47, 28, 36, null, 45, 13],
    [70, 58, 34, 40, null, 65, 17],
    [80, 69, 41, 45, null, 90, 22],
    [90, 80, 49, 50, null, 115, 26],
    [100, 94, 57, 55, null, 145, 31],
    [110, 108, 65, 59, null, 195, 38],
    [120, 123, 74, 64, null, 260, 48],
    [122, 126, 76, 65, null, 274, 48],
    [125, 131, 79, 67, null, 296, 48],
    [128, 136, 81, 68, null, 319, 48],
    [130, 139, 83, 69, null, 335, 48],
    [140, 156, 93, 73, null, 420, 57],
    [150, 172, 103, 77, null, 525, 65],
    [160, 191, 113, 81, null, 640, 75],
    [170, 209, 123, 85, null, 780, 90],
    [180, 228, 133, 88, null, 950, 100],
    [182, 232, 135, 89, null, 990, 100],
    [185, 238, 138, 90, null, 1050, 100],
    [188, 244, 141, 91, null, 1110, 100],
    [190, 248, 143, 92, null, 1150, 100],
    [200, 268, 153, 96, null, 1350, 110],
    [210, 288, 163, 99, null, 1550, 120],
    [212, 292, 165, 100, null, 1600, 120],
    [215, 298, 168, 101, null, 1675, 120],
    [218, 305, 171, 102, null, 1750, 120],
    [220, 309, 173, 103, null, 1800, 120],
    [230, 329, 183, 106, null, 2070, 135],
    [240, 350, 194, 109, null, 2350, 145],
    [250, 371, 204, 112, null, 2700, 155],
    [260, 392, 214, 115, null, 3150, 165],
    [270, 414, 224, 118, null, 3600, 185],
    [280, 436, 234, 121, null, 4100, 200],
    [290, 458, 244, 123, null, 4600, 220],
    [300, 480, 254, 126, null, 5100, 240],
    [310, 495, 259, 128, null, 5600, 250],
    [320, 510, 264, 130, null, 6100, 260],
    [330, null, null, null, null, null, 240],
    [360, null, null, null, null, null, 180],
    [390, null, null, null, null, null, 120],
    [420, null, null, null, null, null, 60],
    [450, null, null, null, null, null, 0]
  ]],
  [SWAMP_WALLABY, [
    [60, null, 23, 32, null, 40, 12],
    [70, null, 27, 36, null, 50, 14],
    [80, null, 32, 40, null, 65, 17],
    [90, null, 37, 44, null, 90, 22],
    [100, null, 42, 48, null, 115, 24],
    [102, null, 43, 49, null, 119, 24],
    [105, null, 45, 50, null, 126, 24],
    [108, null, 47, 51, null, 136, 24],
    [110, null, 48, 52, null, 145, 24],
    [120, null, 56, 56, null, 190, 31],
    [130, null, 65, 60, null, 240, 36],
    [140, null, 74, 64, null, 300, 45],
    [150, null, 82, 68, null, 370, 50],
    [152, null, 84, 69, null, 380, 50],
    [155, null, 86, 70, null, 405, 50],
    [158, null, 88, 71, null, 430, 50],
    [160, null, 90, 72, null, 450, 50],
    [170, null, 99, 76, null, 550, 60],
    [180, null, 106, 79, null, 670, 65],
    [182, null, 107, 80, null, 695, 65],
    [185, null, 109, 81, null, 735, 65],
    [188, null, 111, 81, null, 785, 65],
    [190, null, 112, 82, null, 820, 65],
    [200, null, 119, 84, null, 1000, 75],
    [210, null, 125, 86, null, 1180, 85],
    [220, null, 131, 88, null, 1370, 100],
    [230, null, 137, 90, null, 1580, 110],
    [240, null, 142, 92, null, 1830, 120],
    [250, null, 145, 94, null, 2100, 135],
    [260, null, 148, 96, null, 2350, 145],
    [270, null, null, null, null, null, 125],
    [280, null, null, null, null, null, 100],
    [300, null, null, null, null, null, 60],
    [320, null, null, null, null, null, 30],
    [340, null, null, null, null, null, 0]
  ]],
  [RED_NECKED_WALLABY, [
    [60, 48, 23, null, null, 50, 14],
    [70, 59, 28, null, null, 65, 17],
    [80, 69, 33, null, null, 85, 21],
    [90, 80, 38, null, null, 105, 24],
    [100, 90, 44, null, null, 130, 28],
    [110, 101, 51, null, null, 160, 32],
    [112, 104, 53, null, null, 170, 32],
    [115, 108, 55, null, null, 185, 32],
    [118, 112, 57, null, null, 200, 32],
    [120, 115, 59, null, null, 210, 32],
    [130, 128, 67, null, null, 260, 38],
    [140, 142, 75, null, null, 320, 47],
    [150, 158, 83, null, null, 390, 55],
    [160, 177, 92, null, null, 470, 60],
    [162, 181, 93, null, null, 488, 60],
    [165, 187, 96, null, null, 515, 60],
    [168, 192, 98, null, null, 542, 60],
    [170, 196, 100, null, null, 560, 60],
    [180, 217, 110, null, null, 660, 65],
    [190, 239, 120, null, null, 780, 72],
    [192, 243, 122, null, null, 808, 72],
    [195, 250, 125, null, null, 853, 72],
    [198, 258, 128, null, null, 898, 72],
    [200, 263, 130, null, null, 930, 72],
    [210, 289, 140, null, null, 1100, 80],
    [220, 319, 148, null, null, 1310, 95],
    [230, 350, 156, null, null, 1540, 105],
    [240, 378, 163, null, null, 1770, 120],
    [250, 403, 168, null, null, 2000, 130],
    [260, 415, 174, null, null, 2250, 140],
    [270, 428, 179, null, null, 2500, 150],
    [280, 440, 183, null, null, 2750, 155],
    [290, null, null, null, null, null, 140],
    [310, null, null, null, null, null, 100],
    [330, null, null, null, null, null, 60],
    [350, null, null, null, null, null, 30],
    [370, null, null, null, null, null, 0]
  ]],
  [COMMON_WOMBAT, [
    [80, null, 21, 46, null, 85, 21],
    [90, null, 23, 51, null, 120, 27],
    [100, null, 25, 56, null, 180, 36],
    [110, null, 27, 61, null, 270, 50],
    [112, null, 27, 62, null, 290, 50],
    [115, null, 28, 64, null, 320, 50],
    [118, null, 29, 65, null, 355, 50],
    [120, null, 29, 66, null, 380, 50],
    [130, null, 31, 71, null, 510, 60],
    [140, null, 33, 76, null, 650, 70],
    [150, null, 35, 81, null, 800, 85],
    [160, null, 37, 86, null, 960, 100],
    [165, null, 38, 89, null, 1050, 100],
    [170, null, 39, 91, null, 1140, 100],
    [175, null, 40, 94, null, 1240, 100],
    [180, null, 41, 96, null, 1340, 100],
    [190, null, 43, 100, null, 1580, 110],
    [200, null, 45, 105, null, 1880, 120],
    [210, null, 47, 110, null, 2200, 135],
    [220, null, 49, 115, null, 2520, 150],
    [230, null, 51, 120, null, 2880, 155],
    [240, null, 53, 124, null, 3260, 175],
    [250, null, 55, 128, null, 3660, 190],
    [260, null, 57, 132, null, 4060, 200],
    [270, null, 59, 136, null, 4500, 220],
    [280, null, 61, 140, null, 4950, 240],
    [290, null, 63, 144, null, 5400, 250],
    [300, null, null, null, null, null, 240],
    [320, null, null, null, null, null, 180],
    [340, null, null, null, null, null, 120],
    [360, null, null, null, null, null, 60],
    [380, null, null, null, null, null, 0]
  ]],
  [SOUTHERN_KOALA, [
    [60, null, null, 28, null, 45, 6],
    [70, null, null, 31, null, 50, 7],
    [80, null, null, 35, null, 60, 8],
    [90, null, null, 37, null, 70, 9],
    [100, null, null, 40, null, 100, 12],
    [110, null, null, 43, null, 130, 14],
    [120, null, null, 46, null, 160, 17],
    [130, null, null, 48, null, 190, 19],
    [140, null, null, 51, null, 220, 21],
    [150, null, null, 54, null, 250, 23],
    [160, null, null, 56, null, 310, 27],
    [165, null, null, 58, null, 345, 28],
    [170, null, null, 59, null, 380, 28],
    [175, null, null, 60, null, 415, 28],
    [180, null, null, 61, null, 450, 28],
    [190, null, null, 64, null, 520, 31],
    [200, null, null, 67, null, 600, 35],
    [210, null, null, 70, null, 700, 40],
    [220, null, null, 73, null, 820, 44],
    [230, null, null, 76, null, 950, 49],
    [240, null, null, 78, null, 1100, 55],
    [250, null, null, 80, null, 1230, 60],
    [260, null, null, 82, null, 1360, 64],
    [270, null, null, 84, null, 1500, 70],
    [290, null, null, 88, null, 1900, 83],
    [310, null, null, 93, null, 2250, 95],
    [330, null, null, 97, null, 2600, 60],
    [350, null, null, 101, null, 2900, 30],
    [370, null, null, 104, null, 3200, 0]
  ]],
  [COMMON_BRUSHTAIL_POSSUM, [
    [80, 67, 21, 36, null, 42, 10],
    [90, 82, 26, 41, null, 58, 13],
    [100, 98, 30, 45, null, 80, 17],
    [110, 116, 35, 49, null, 105, 20],
    [112, 120, 36, 50, null, 112, 20],
    [115, 125, 38, 51, null, 125, 20],
    [118, 131, 40, 53, null, 140, 20],
    [120, 135, 41, 54, null, 150, 20],
    [130, 155, 47, 58, null, 210, 26],
    [140, 168, 52, 61, null, 290, 32],
    [150, 181, 56, 64, null, 390, 40],
    [160, null, null, null, null, null, 40],
    [180, null, null, null, null, null, 20],
    [200, null, null, null, null, null, 0],
    [250, null, null, null, null, null, null]
  ]],
  [COMMON_RINGTAIL_POSSUM, [
    [60, 75, null, 25, null, 35, 9],
    [70, 90, null, 28, null, 38, 10],
    [80, 105, null, 32, null, 42, 10],
    [90, 120, null, 35, null, 52, 12],
    [92, 123, null, 35, null, 54, 12],
    [95, 128, null, 36, null, 57, 12],
    [98, 132, null, 37, null, 60, 12],
    [100, 135, null, 38, null, 62, 12],
    [110, 150, null, 41, null, 74, 12],
    [120, 165, null, 45, null, 90, 14],
    [130, 180, null, 48, null, 110, 16],
    [140, 195, null, 51, null, 135, 18],
    [160, null, null, null, null, null, 12],
    [180, null, null, null, null, null, 0],
    [210, null, null, null, null, null, null]
  ]],
  [SUGAR_GLIDER, [
    [40, null, null, 17, 12, 3, 1.4],
    [50, null, null, 21, 15, 6, 2.4],
    [52, null, null, 21, 16, 7, 3],
    [55, null, null, 22, 18, 9, 3],
    [58, null, null, 23, 19, 10, 3],
    [60, null, null, 23, 20, 12, 3],
    [70, null, null, 26, 25, 22, 5],
    [80, null, null, 29, 30, 33, 7],
    [90, null, null, 32, 35, 44, 8],
    [100, null, null, 35, 39, 54, 9],
    [120, null, null, null, null, null, 0]
  ]],
];

describe('Wombaroo marsupial charts match the printed tables exactly', () => {
  it.each(PRINTED.map(([c, rows]) => [c.name, c, rows] as const))('%s', (_name, chart, rows) => {
    expect(chart.rows.map((r) => [r.ageDays, r.tailMm, r.footMm, r.headMm, r.legMm, r.weightGrams, r.feedMlPerDay])).toEqual(rows);
  });

  it('covers the 8 agreed species and nothing else', () => {
    expect(WOMBAROO_MARSUPIAL_CHARTS.map((c) => c.id).sort()).toEqual(
      ['common-brushtail-possum', 'common-ringtail-possum', 'common-wombat', 'eastern-grey-kangaroo', 'red-necked-wallaby', 'southern-koala', 'sugar-glider', 'swamp-wallaby'].sort()
    );
  });

  it('ages always increase and every chart links to its Wombaroo PDF', () => {
    for (const c of WOMBAROO_MARSUPIAL_CHARTS) {
      for (let i = 1; i < c.rows.length; i++) expect(c.rows[i].ageDays).toBeGreaterThan(c.rows[i - 1].ageDays);
      expect(c.sourceUrl).toMatch(/^https:\/\/wombaroo\.com\.au\/wp-content\/uploads\/.+growth-feeding-chart\.pdf$/);
    }
  });

  it('transition notes add up to the printed daily total', () => {
    for (const c of WOMBAROO_MARSUPIAL_CHARTS) {
      for (const r of c.rows.filter((x) => x.stage === 'transition')) {
        const parts = [...r.note!.matchAll(/([\d.]+) mL/g)].map((m) => Number(m[1]));
        expect(parts).toHaveLength(2);
        expect(parts[0] + parts[1]).toBeCloseTo(r.feedMlPerDay!);
      }
    }
  });
});

describe('species matching', () => {
  it.each([
    ['Eastern Grey Kangaroo', 'eastern-grey-kangaroo'],
    ['Swamp wallaby', 'swamp-wallaby'],
    ['Red-necked wallaby', 'red-necked-wallaby'],
    ['Common wombat', 'common-wombat'],
    ['Bare-nosed Wombat', 'common-wombat'],
    ['Koala', 'southern-koala'],
    ['Common brushtail possum', 'common-brushtail-possum'],
    ['Common Ringtail Possum', 'common-ringtail-possum'],
    ['Sugar glider', 'sugar-glider'],
  ])('%s -> %s', (name, id) => {
    expect(wombarooMarsupialChartFor(name)?.id).toBe(id);
  });

  it('does not match species without a chart', () => {
    for (const s of ['Tammar wallaby', 'Southern hairy-nosed wombat', 'Grey-headed Flying Fox', '', null]) {
      expect(wombarooMarsupialChartFor(s)).toBeNull();
    }
  });
});

describe('bat charts are unchanged', () => {
  it('Grey-headed flying-fox still uses the flying-fox chart', () => {
    expect(wombarooChartFor('Grey-headed Flying Fox')?.source).toBe(WOMBAROO_CHART_SOURCE);
  });
  it("Gould's wattled bat still uses its own chart", () => {
    expect(wombarooChartFor("Gould's Wattled Bat")?.source).toBe(GOULDS_WOMBAROO_SOURCE);
  });
  it('marsupials now get their Wombaroo chart', () => {
    expect(wombarooChartFor('Common brushtail possum')?.source).toBe(COMMON_BRUSHTAIL_POSSUM.source);
  });
});

describe('growth reference', () => {
  it('uses measured rows only, mapped to the right fields', () => {
    const ref = wombarooMarsupialReference(SUGAR_GLIDER);
    expect(ref).toHaveLength(10);
    expect(ref[0]).toMatchObject({ ageDays: 40, weightGrams: 3, headLengthMm: 17, legLengthMm: 12, armLengthMm: null });
    const egk = wombarooMarsupialReference(EASTERN_GREY_KANGAROO);
    expect(egk.at(-1)).toMatchObject({ ageDays: 320, weightGrams: 6100, tailLengthMm: 510, footLengthMm: 264, headLengthMm: 130 });
  });
});

describe('feed lookup by weight (printed rows only, never estimated)', () => {
  it('returns the printed row at or below the weight', () => {
    const r = wombarooRowForWeight(COMMON_BRUSHTAIL_POSSUM, 100);
    expect(r).toMatchObject({ kind: 'row', row: { ageDays: 100, weightGrams: 80, feedMlPerDay: 17 }, nextRow: { ageDays: 110 } });
  });
  it('an exact weight returns that row', () => {
    const r = wombarooRowForWeight(SWAMP_WALLABY, 450);
    expect(r).toMatchObject({ kind: 'row', row: { ageDays: 160, feedMlPerDay: 50, milk: 'Wombaroo Kangaroo Milk Replacer 0.6' } });
  });
  it('a transition row carries the split', () => {
    const r = wombarooRowForWeight(COMMON_WOMBAT, 1050);
    expect(r).toMatchObject({ kind: 'row', row: { stage: 'transition', feedMlPerDay: 100, note: '75 mL 0.4 milk + 25 mL >0.6 milk' } });
  });
  it('below the first row gives no figure', () => {
    expect(wombarooRowForWeight(RED_NECKED_WALLABY, 30)).toMatchObject({ kind: 'below-chart', firstRow: { weightGrams: 50 } });
  });
  it('past the last measured row hands over to the weaning rows', () => {
    const r = wombarooRowForWeight(COMMON_RINGTAIL_POSSUM, 200);
    expect(r?.kind).toBe('past-measured');
    if (r?.kind === 'past-measured') expect(r.weaningRows.map((x) => x.ageDays)).toEqual([160, 180, 210]);
  });
  it('koala chart has no weaning rows, so heavy koalas get the last printed row', () => {
    expect(wombarooRowForWeight(SOUTHERN_KOALA, 5000)).toMatchObject({ kind: 'row', row: { ageDays: 370, feedMlPerDay: 0 } });
  });
  it('rejects nonsense weights', () => {
    expect(wombarooRowForWeight(SUGAR_GLIDER, 0)).toBeNull();
    expect(wombarooRowForWeight(SUGAR_GLIDER, Number.NaN)).toBeNull();
  });
});

describe('milk stage by age (Wombaroo: "Transition milk according to age of joey (not weight)")', () => {
  it('returns the printed row at or before the age', () => {
    expect(wombarooRowForAge(EASTERN_GREY_KANGAROO, 135)).toMatchObject({
      kind: 'row',
      row: { ageDays: 130, milk: 'Wombaroo Kangaroo Milk Replacer 0.4' },
      nextRow: { ageDays: 140 },
    });
  });
  it('lands on transition and weaning rows by age', () => {
    expect(wombarooRowForAge(EASTERN_GREY_KANGAROO, 213)).toMatchObject({
      kind: 'row',
      row: { stage: 'transition', note: '90 mL 0.6 milk + 30 mL >0.7 milk' },
    });
    expect(wombarooRowForAge(COMMON_WOMBAT, 330)).toMatchObject({ kind: 'row', row: { stage: 'weaning', ageDays: 320, feedMlPerDay: 180 } });
  });
  it('younger than the first printed row gives no stage', () => {
    expect(wombarooRowForAge(SWAMP_WALLABY, 50)).toMatchObject({ kind: 'below-chart', firstRow: { ageDays: 60 } });
  });
  it('rejects nonsense ages', () => {
    expect(wombarooRowForAge(SWAMP_WALLABY, -1)).toBeNull();
    expect(wombarooRowForAge(SWAMP_WALLABY, Number.NaN)).toBeNull();
  });

  it('an underweight joey keeps the milk for its AGE, and its amount follows its WEIGHT', () => {
    // Eastern grey, 230 days old (>0.7 milk) but weighing only 990 g.
    const stage = wombarooRowForAge(EASTERN_GREY_KANGAROO, 230);
    expect(stage).toMatchObject({ kind: 'row', row: { milk: 'Wombaroo Kangaroo Milk Replacer >0.7' } });
    // Wombaroo's own example: "a 1 kg Eastern Grey Kangaroo joey normally receiving 100 mL per day".
    expect(wombarooRowForWeight(EASTERN_GREY_KANGAROO, 1000)).toMatchObject({ kind: 'row', row: { weightGrams: 990, feedMlPerDay: 100 } });
    // Weight alone would have put it on a younger milk (the old mistake):
    const byWeight = wombarooRowForWeight(EASTERN_GREY_KANGAROO, 1000);
    expect(byWeight?.kind === 'row' && byWeight.row.stage).toBe('transition');
    expect(typicalWeightForAge(EASTERN_GREY_KANGAROO, 230)?.weightGrams).toBe(2070);
  });
});

describe('age from a measurement', () => {
  it('lists the measurements each chart prints, head first', () => {
    expect(ageMeasurementsFor(EASTERN_GREY_KANGAROO)).toEqual(['headMm', 'footMm', 'tailMm']);
    expect(ageMeasurementsFor(SWAMP_WALLABY)).toEqual(['headMm', 'footMm']);
    expect(ageMeasurementsFor(RED_NECKED_WALLABY)).toEqual(['footMm', 'tailMm']);
    expect(ageMeasurementsFor(SOUTHERN_KOALA)).toEqual(['headMm']);
    expect(ageMeasurementsFor(SUGAR_GLIDER)).toEqual(['headMm', 'legMm']);
  });
  it('an exact printed value returns that age', () => {
    expect(estimateAgeFromMeasurement(EASTERN_GREY_KANGAROO, 'headMm', 69)).toEqual({ kind: 'estimate', ageDays: 130, exact: true });
  });
  it('a value between rows is read off the straight line between them', () => {
    // EGK head 73 mm at day 140, 77 mm at day 150 -> 75 mm is day 145.
    expect(estimateAgeFromMeasurement(EASTERN_GREY_KANGAROO, 'headMm', 75)).toEqual({ kind: 'estimate', ageDays: 145, exact: false });
  });
  it('a repeated printed value gives the earliest age', () => {
    // Ringtail head is 35 mm at both day 90 and day 92.
    expect(estimateAgeFromMeasurement(COMMON_RINGTAIL_POSSUM, 'headMm', 35)).toEqual({ kind: 'estimate', ageDays: 90, exact: true });
  });
  it('never guesses outside the printed range', () => {
    expect(estimateAgeFromMeasurement(COMMON_BRUSHTAIL_POSSUM, 'headMm', 30)).toEqual({ kind: 'below-chart', firstMm: 36, firstAgeDays: 80 });
    expect(estimateAgeFromMeasurement(COMMON_BRUSHTAIL_POSSUM, 'headMm', 70)).toEqual({ kind: 'above-chart', lastMm: 64, lastAgeDays: 150 });
    expect(estimateAgeFromMeasurement(SOUTHERN_KOALA, 'footMm', 50)).toBeNull();
    expect(estimateAgeFromMeasurement(SOUTHERN_KOALA, 'headMm', 0)).toBeNull();
  });
});
