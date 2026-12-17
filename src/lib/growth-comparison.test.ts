import { describe, expect, it } from 'vitest';
import { growthReferenceData } from '../../prisma/growth-reference-seed-data';
import {
  type ComparisonAnimal,
  type ReferenceRow,
  buildExpectedCurve,
  buildSeries,
  calculateGPD,
  referenceForSex,
  resolveBirthDate,
  sexCurvesIdentical,
  summariseAnimal,
} from './growth-comparison';

const ghffRows = growthReferenceData.filter(
  (r) => r.speciesName === 'Grey-headed Flying Fox'
) as unknown as ReferenceRow[];
const ghff = referenceForSex(ghffRows, 'Male');

// Made-up pups. Measurements are stored at local (AEDT) midnight, i.e. 13:00 UTC the day before.
const pip: ComparisonAnimal = {
  id: 'pip',
  name: 'Pip',
  orgAnimalId: 'TEST-0001',
  sex: 'Male',
  status: 'IN_CARE',
  dateOfBirth: null,
  measurements: [
    { date: '2026-11-08T13:00:00.000Z', weightGrams: 87, armLengthMm: 62 },
    { date: '2026-11-15T13:00:00.000Z', weightGrams: 95, armLengthMm: 68 },
  ],
};

const moss: ComparisonAnimal = {
  id: 'moss',
  name: 'Moss',
  orgAnimalId: 'TEST-0002',
  sex: 'Female',
  status: 'IN_CARE',
  dateOfBirth: null,
  measurements: [{ date: '2026-11-15T13:00:00.000Z', weightGrams: 110, armLengthMm: 73 }],
};

describe('reference handling', () => {
  it('treats the DEECA grey-headed curve as one curve for both sexes', () => {
    expect(sexCurvesIdentical(ghffRows)).toBe(true);
  });

  it('falls back to an available sex when the animal sex is unknown', () => {
    expect(referenceForSex(ghffRows, null).length).toBeGreaterThan(0);
  });
});

describe('resolveBirthDate', () => {
  it('uses a recorded date of birth when there is one', () => {
    const r = resolveBirthDate({ ...pip, dateOfBirth: '2026-10-01T13:00:00.000Z' }, ghff);
    expect(r?.estimated).toBe(false);
    expect(r?.date.toISOString()).toBe('2026-10-01T13:00:00.000Z');
  });

  it('ages from the earliest forearm, not weight', () => {
    // 62 mm is 5/12 of the way from DEECA's 57 mm (day 0) to 69 mm (day 7): day 3 after rounding.
    const r = resolveBirthDate(pip, ghff)!;
    expect(r.estimated).toBe(true);
    expect(r.basis).toContain('forearm 62 mm');
    expect(r.date.toISOString()).toBe('2026-11-05T13:00:00.000Z');
    expect(r.outsideReference).toBe(false);
  });

  it('falls back to weight when no forearm was recorded', () => {
    const r = resolveBirthDate(
      { ...pip, measurements: [{ date: '2026-11-08T13:00:00.000Z', weightGrams: 87, armLengthMm: null }] },
      ghff
    )!;
    // 87 g is 2/14 of the way from DEECA's 85 g (day 0) to 99 g (day 7): day 1.
    expect(r.basis).toContain('weight 87 g');
    expect(r.date.toISOString()).toBe('2026-11-07T13:00:00.000Z');
  });

  it('returns null when there is nothing to age from', () => {
    expect(resolveBirthDate({ ...pip, measurements: [] }, ghff)).toBeNull();
  });

  it('flags a measurement outside the reference range', () => {
    const r = resolveBirthDate(
      { ...pip, measurements: [{ date: '2026-10-12T13:00:00.000Z', weightGrams: null, armLengthMm: 50 }] },
      ghff
    )!;
    expect(r.outsideReference).toBe(true);
  });
});

describe('buildSeries', () => {
  it('places each measurement at its age in days', () => {
    const birth = resolveBirthDate(pip, ghff)!.date;
    expect(buildSeries(pip, birth, 'weightGrams').map((p) => [p.ageDays, p.value])).toEqual([
      [3, 87],
      [10, 95],
    ]);
    expect(buildSeries(pip, birth, 'armLengthMm').map((p) => [p.ageDays, p.value])).toEqual([
      [3, 62],
      [10, 68],
    ]);
  });
});

describe('buildExpectedCurve', () => {
  it('starts at DEECA birth values and runs past the oldest animal', () => {
    const curve = buildExpectedCurve(ghff, 'weightGrams', 10);
    expect(curve[0]).toEqual({ ageDays: 0, value: 85 });
    expect(curve[curve.length - 1].ageDays).toBe(28);
  });
});

describe('summariseAnimal', () => {
  const today = new Date('2026-11-16T08:00:00.000Z');

  it('flags Pip as behind on weight at day 10', () => {
    const s = summariseAnimal(pip, ghff, today);
    expect(s.latestAgeDays).toBe(10);
    // Latest weigh-in and "today" fall on the same Sydney calendar day (16/11),
    // so the age is the same; days are counted on calendar dates, not rounded hours.
    expect(s.ageTodayDays).toBe(10);
    // DEECA day 10 = 99 + (117-99) * 3/7 = 106.7 g
    expect(s.weight?.expected).toBe(106.7);
    expect(s.weight?.difference).toBe(-11.7);
    expect(s.weight?.percent).toBe(-11);
    expect(s.status).toBe('warning');
    // DEECA day 10 forearm = 69 + (79-69) * 3/7 = 73.3 mm
    expect(s.forearm?.expected).toBe(73.3);
  });

  it('shows Moss on track at intake', () => {
    const s = summariseAnimal(moss, ghff, today);
    // 73 mm -> day 9.8, rounds to 10. DEECA day 10 weight = 106.7 g.
    expect(s.latestAgeDays).toBe(10);
    expect(s.weight?.expected).toBe(106.7);
    expect(s.status).toBe('normal');
  });

  it('reports unknown when an animal cannot be aged', () => {
    expect(summariseAnimal({ ...moss, measurements: [] }, ghff, today).status).toBe('unknown');
  });
});

describe('WFA and GPD', () => {
  const today = new Date('2026-11-16T08:00:00.000Z');

  it('gives WFA as actual minus expected, in whole grams', () => {
    // 95 - 106.7 = -11.7 -> -12 g; 110 - 106.7 = 3.3 -> 3 g
    expect(summariseAnimal(pip, ghff, today).wfaGrams).toBe(-12);
    expect(summariseAnimal(moss, ghff, today).wfaGrams).toBe(3);
  });

  it('gives GPD as weight gained divided by days', () => {
    // 87 g -> 95 g over 7 days = 1.1 g/day. DEECA day 3 -> day 10: 91 -> 106.7 g = 2.2 g/day.
    const gpd = summariseAnimal(pip, ghff, today).gpd!;
    expect(gpd.days).toBe(7);
    expect(gpd.actual).toBe(1.1);
    expect(gpd.expected).toBe(2.2);
  });

  it('needs at least two weights', () => {
    expect(summariseAnimal(moss, ghff, today).gpd).toBeNull();
  });

  it('uses the past week where there is one, not the whole history', () => {
    const m = [
      { date: '2026-10-01T13:00:00.000Z', weightGrams: 80, armLengthMm: null },
      { date: '2026-10-12T13:00:00.000Z', weightGrams: 100, armLengthMm: null },
      { date: '2026-10-19T13:00:00.000Z', weightGrams: 114, armLengthMm: null },
    ];
    const gpd = calculateGPD(m, null, ghff)!;
    expect(gpd.days).toBe(7);
    expect(gpd.actual).toBe(2);
    expect(gpd.expected).toBeNull();
  });
});
