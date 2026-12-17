import { describe, expect, it } from 'vitest';
import { forearmCorrection, forearmInUse, forearmSidesLabel, isBatSpecies } from './forearm';

describe('forearmInUse', () => {
  it('uses the right when both are measured', () => {
    expect(forearmInUse({ leftForearmMm: 71, rightForearmMm: 70 })).toBe(70);
  });
  it('needs only one side', () => {
    expect(forearmInUse({ leftForearmMm: 71 })).toBe(71);
    expect(forearmInUse({ rightForearmMm: 70 })).toBe(70);
    expect(forearmInUse({})).toBeNull();
  });
});

it('labels only the sides that were measured', () => {
  expect(forearmSidesLabel({ leftForearmMm: 71, rightForearmMm: 70 })).toBe('L 71 · R 70');
  expect(forearmSidesLabel({ leftForearmMm: 71, rightForearmMm: null })).toBe('L 71');
  expect(forearmSidesLabel({ leftForearmMm: null, rightForearmMm: null })).toBeNull();
});

describe('forearmCorrection', () => {
  const both = { leftForearmMm: 71, rightForearmMm: 70 };
  it('keeps the forearm in use in step with the sides', () => {
    expect(forearmCorrection(both, { rightForearmMm: 72 })).toEqual({ leftForearmMm: 71, rightForearmMm: 72, armLengthMm: 72 });
    expect(forearmCorrection(both, { rightForearmMm: null })).toEqual({ leftForearmMm: 71, rightForearmMm: null, armLengthMm: 71 });
  });
  it('updates the side a single forearm came from', () => {
    expect(forearmCorrection(both, { armLengthMm: 72 })).toEqual({ armLengthMm: 72, rightForearmMm: 72 });
    expect(forearmCorrection({ leftForearmMm: 71 }, { armLengthMm: 72 })).toEqual({ armLengthMm: 72, leftForearmMm: 72 });
  });
  it('leaves older single-forearm records without a side', () => {
    expect(forearmCorrection({}, { armLengthMm: 72 })).toEqual({ armLengthMm: 72 });
    expect(forearmCorrection(both, {})).toEqual({});
  });
});

it('recognises bats and not wombats', () => {
  for (const n of ['Grey-headed Flying-fox', 'GREY  HEADED FLYING FOX', "Gould's Wattled Bat", 'Common Blossom-bat', 'Southern Myotis', 'Eastern False Pipistrelle']) {
    expect(isBatSpecies(n), n).toBe(true);
  }
  for (const n of ['Common Wombat', 'Numbat', 'Red Fox', 'Australian Wood Duck', '', null]) {
    expect(isBatSpecies(n), String(n)).toBe(false);
  }
});
