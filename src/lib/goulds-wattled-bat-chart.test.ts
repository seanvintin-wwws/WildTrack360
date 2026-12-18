import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { growthReferenceData } from '../../prisma/growth-reference-seed-data';
import {
  GOULDS_WATTLED_BAT, GOULDS_WATTLED_BAT_STAGES, ageingMeasurements, gouldsWattledBatReference, isGouldsWattledBat, stageForAge,
} from './goulds-wattled-bat-chart';
import { referenceForSex, summariseAnimal, type ReferenceRow } from './growth-comparison';
import { calculateWFA, estimateBirthDate, gramsPerDaySincePrevious } from './growth-utils';
import { wombarooChartFor } from './wombaroo-charts';

// Every row as printed in DEECA Table 7.9 and on Wombaroo's 2026 chart:
// [age days, forearm mm, weight g, milk mL/day]
const PRINTED = [
  [1, 21.0, 3.0, 1.0], [3, 24.0, 3.5, 1.1], [5, 26.0, 4.0, 1.2], [7, 28.0, 4.5, 1.3], [9, 29.5, 5.2, 1.4],
  [11, 31.0, 5.9, 1.6], [14, 33.0, 7.0, 1.8], [17, 35.0, 8.5, 2.1], [20, 37.0, 10.0, 2.4], [24, 39.5, 11.7, 2.7],
  [28, 41.5, 13.1, 2.8], [32, 43.5, 14.1, 2.4], [36, 45.5, 14.5, 1.6], [42, 47.0, 15.0, 0.0],
];

describe("Gould's wattled bat chart", () => {
  it('matches every printed row, in the table, the seed and the live migration', () => {
    expect(GOULDS_WATTLED_BAT_STAGES.map((s) => [s.ageDays, s.armLengthMm, s.weightGrams, s.milkMlPerDay])).toEqual(PRINTED);
    const sql = readFileSync('prisma/migrations/20261216000000_add_goulds_wattled_bat_growth_reference/migration.sql', 'utf8');
    for (const sex of ['Female', 'Male']) {
      const seeded = growthReferenceData.filter((r) => r.speciesName === GOULDS_WATTLED_BAT && r.sex === sex);
      expect(seeded.map((r) => [r.ageDays, r.armLengthMm, r.weightGrams])).toEqual(PRINTED.map((r) => r.slice(0, 3)));
      const migrated = [...sql.matchAll(new RegExp(`'${sex}', ([\\d.]+), ([\\d.]+), ([\\d.]+)`, 'g'))];
      expect(migrated.map((m) => [+m[1], +m[3], +m[2]])).toEqual(PRINTED.map((r) => r.slice(0, 3)));
    }
  });

  it('applies to this species only, however the apostrophe is typed', () => {
    expect(isGouldsWattledBat("Gould's Wattled Bat")).toBe(true);
    expect(isGouldsWattledBat('Gould’s wattled bat')).toBe(true);
    expect(isGouldsWattledBat("Gould's Long-eared Bat")).toBe(false);
    expect(isGouldsWattledBat('Chocolate Wattled Bat')).toBe(false);
    expect(wombarooChartFor("Gould's Wattled Bat")?.source).toMatch(/Gould/);
    expect(wombarooChartFor('Grey-headed Flying Fox')?.reference[0].weightGrams).toBe(75);
    expect(wombarooChartFor('Tammar wallaby')).toBeNull(); // a species with no Wombaroo chart (possums now have one)
  });

  it('finds the stage reached, and none outside the chart', () => {
    expect(stageForAge(16)?.ageDays).toBe(14);
    expect(stageForAge(42)?.ageDays).toBe(42);
    expect(stageForAge(0)).toBeNull();
    expect(stageForAge(43)).toBeNull();
    expect(stageForAge(null)).toBeNull();
  });

  it('ages from the forearm, so an underweight pup is not made younger', () => {
    const age = (m: object) => estimateBirthDate(
      gouldsWattledBatReference(), ageingMeasurements(GOULDS_WATTLED_BAT, m), new Date('2026-12-16')
    ).medianEstimatedAgeDays;
    expect(age({ armLengthMm: 33, weightGrams: 4.5 })).toBe(14);
    expect(age({ weightGrams: 4.5 })).toBe(7);
  });

  it('keeps tenths of a gram for an animal this small, and flags an underweight pup', () => {
    expect(calculateWFA(gouldsWattledBatReference(), 7, 4.1)).toBe(-0.4);
    expect(calculateWFA(gouldsWattledBatReference(), 7, 4.5)).toBe(0);
    const rows = [{ id: 'a', date: '2026-12-01', weightGrams: 3 }, { id: 'b', date: '2026-12-03', weightGrams: 3.5 }];
    expect(gramsPerDaySincePrevious(rows).get('b')).toBe(0.25);
    const ref = referenceForSex(growthReferenceData.filter((r) => r.speciesName === GOULDS_WATTLED_BAT) as ReferenceRow[], 'Unknown');
    expect(ref).toHaveLength(14);
    const pup = summariseAnimal({
      id: 'x', name: 'Pup', orgAnimalId: null, sex: 'Unknown', status: 'IN_CARE', dateOfBirth: '2026-12-01T00:00:00Z',
      measurements: [{ date: '2026-12-08T00:00:00Z', weightGrams: 3.9, armLengthMm: 28 }],
    }, ref, new Date('2026-12-08T00:00:00Z'));
    expect(pup.wfaGrams).toBe(-0.6);
    expect(pup.status).toBe('warning');
  });
});
