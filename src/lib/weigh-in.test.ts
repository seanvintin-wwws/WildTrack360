import { describe, expect, it } from 'vitest';
import {
  agoWords,
  checkWeighIn,
  parseMeasurement,
  parseSpokenWeighIns,
  readBackText,
  sortByDue,
  type SpokenMode,
  type WeighInPoint,
} from './weigh-in';

const at = '2026-12-15T09:00:00Z'; // 8pm in Sydney
const p = (date: string, weightGrams: number | null, armLengthMm: number | null): WeighInPoint => ({
  date,
  weightGrams,
  armLengthMm,
});

describe('checkWeighIn', () => {
  const history = [p('2026-12-03T01:00:00Z', 172, 108), p('2026-12-09T09:00:00Z', 205, 114)];

  it('is quiet for ordinary growth and normal forearm measuring error', () => {
    expect(checkWeighIn({ weightGrams: 226, armLengthMm: 118 }, history, at)).toEqual([]);
    expect(checkWeighIn({ weightGrams: 203, armLengthMm: 113 }, history, at)).toEqual([]);
  });

  it('asks about a second, different entry for the same day', () => {
    // As when one pup's numbers are put on another that is already done.
    const w = checkWeighIn({ weightGrams: 162, armLengthMm: 112 }, history, '2026-12-09T10:00:00Z');
    expect(w[0]).toBe('Already recorded for this day: 205 g, 114 mm');
    expect(w.some((x) => x.startsWith('Weight is down 43 g (21%)'))).toBe(true);
    expect(w.some((x) => x.startsWith('Forearm is 2 mm shorter'))).toBe(true);
  });

  it('asks about drops, unlikely jumps and an extra digit', () => {
    expect(checkWeighIn({ weightGrams: 191, armLengthMm: null }, history, at)[0]).toContain('down 14 g (7%)');
    expect(checkWeighIn({ weightGrams: 2050, armLengthMm: null }, history, at)[0]).toContain('up 1845 g');
    expect(checkWeighIn({ weightGrams: null, armLengthMm: 168 }, history, at)[0]).toContain('54 mm longer');
  });

  it('allows more change after a longer gap', () => {
    const old = [p('2026-10-27T01:00:00Z', 110, null)];
    expect(checkWeighIn({ weightGrams: 172, armLengthMm: null }, old, '2026-12-03T01:00:00Z')).toEqual([]);
  });

  it('compares a backdated entry with what came before it, not after', () => {
    expect(checkWeighIn({ weightGrams: 190, armLengthMm: null }, history, '2026-12-05T02:00:00Z')).toEqual([]);
  });

  it('counts days in Sydney, not UTC', () => {
    // 9 Dec 23:30 UTC is already 10 Dec in Sydney.
    expect(checkWeighIn({ weightGrams: 207, armLengthMm: null }, history, '2026-12-09T23:30:00Z')).toEqual([]);
  });

  it('has nothing to compare for a first weigh-in', () => {
    expect(checkWeighIn({ weightGrams: 90, armLengthMm: 60 }, [], at)).toEqual([]);
  });
});

describe('parseMeasurement', () => {
  it('reads plain numbers and units, and rejects everything else', () => {
    expect(parseMeasurement('190', 20000)).toBe(190);
    expect(parseMeasurement(' 190.5 g', 20000)).toBe(190.5);
    expect(parseMeasurement('112mm', 1000)).toBe(112);
    for (const bad of ['', '0', '-5', '1e3', '190 112', 'abc', '99999']) {
      expect(parseMeasurement(bad, 20000), bad).toBeNull();
    }
  });
});

describe('sortByDue', () => {
  it('puts never weighed first, then longest ago', () => {
    const a = (name: string, history: WeighInPoint[]) => ({ name, history });
    const sorted = sortByDue([
      a('Recent', [p('2026-12-14T01:00:00Z', 100, null)]),
      a('Old', [p('2026-12-01T01:00:00Z', 100, null)]),
      a('Never', [p('2026-12-14T01:00:00Z', null, 80)]),
    ]);
    expect(sorted.map((x) => x.name)).toEqual(['Never', 'Old', 'Recent']);
  });
});

describe('parseSpokenWeighIns', () => {
  const animals = ['Glitter Green', 'Green', 'Light Blue', 'Pink', 'Grey', 'Red', 'Wood Duck 40'].map(
    (name, i) => ({ id: `a${i}`, name })
  );
  const parse = (t: string, mode?: SpokenMode) => {
    const r = parseSpokenWeighIns(t, animals, mode);
    return {
      problems: r.problems,
      entries: Object.fromEntries(
        r.entries.map((e) => [animals.find((a) => a.id === e.id)!.name, [e.weightGrams, e.armLengthMm]])
      ),
    };
  };

  it('reads a round of weigh-ins', () => {
    expect(parse('Pink 190 forearm 112, Grey 198 119. Glitter Green 221 grams 116 millimetres')).toEqual({
      problems: [],
      entries: { Pink: [190, 112], Grey: [198, 119], 'Glitter Green': [221, 116] },
    });
  });

  it('keeps Green and Glitter Green apart', () => {
    expect(parse('green 171 glitter green 221').entries).toEqual({
      Green: [171, null],
      'Glitter Green': [221, null],
    });
  });

  it('copes with how phones hear colours and decimals', () => {
    expect(parse('gray 198.5, read 183 arm 108 point 5').entries).toEqual({
      Grey: [198.5, null],
      Red: [183, 108.5],
    });
  });

  it('takes forearm first when it is named', () => {
    expect(parse('pink forearm 112 weight 190').entries).toEqual({ Pink: [190, 112] });
  });

  it('uses the corrected number', () => {
    expect(parse('pink 190 sorry 195 forearm 112').entries).toEqual({ Pink: [195, 112] });
  });

  it('does not confuse a number in a name with a weight', () => {
    expect(parse('wood duck 40 220 grams').entries).toEqual({ 'Wood Duck 40': [220, null] });
  });

  it('converts kilograms and centimetres', () => {
    expect(parse('pink 1.2 kilos, 11.2 cm').entries).toEqual({ Pink: [1200, 112] });
  });

  it('reports what it could not use instead of guessing', () => {
    expect(parse('190 forearm 112').problems).toHaveLength(1);
    expect(parse('50 pink 190').problems[0]).toContain('Not sure which animal');
    expect(parse('pink 190112')).toMatchObject({ entries: {} });
    expect(parse('pink 190 112 60').problems[0]).toContain('more than two numbers');
  });

  it('puts every bare number in the forearm for a forearm-only round', () => {
    const round = 'glitter green 116 green 107 gray 123 light blue 104 pink 111 point 5';
    const want = {
      problems: [],
      entries: {
        'Glitter Green': [null, 116],
        Green: [null, 107],
        Grey: [null, 123],
        'Light Blue': [null, 104],
        Pink: [null, 111.5],
      },
    };
    expect(parse(round, 'arm')).toEqual(want);
    expect(parse(`forearms ${round}`)).toEqual(want);
    expect(parse(`for arms only ${round}`)).toEqual(want);
  });

  it('asks instead of choosing when it hears two forearms for one animal', () => {
    const r = parse('light blue 104 109 pink 111', 'arm');
    expect(r.entries).toEqual({ Pink: [null, 111] });
    expect(r.problems).toEqual([
      'Light Blue: heard both 104 and 109 for the forearm. Please type the right one',
    ]);
    expect(parse('light blue 104 sorry 109', 'arm').entries).toEqual({ 'Light Blue': [null, 109] });
    expect(parse('light blue forearm 104', 'arm').entries).toEqual({ 'Light Blue': [null, 104] });
  });

  it('still believes a spoken unit or word over the chosen round', () => {
    expect(parse('pink 190 grams 114', 'arm').entries).toEqual({ Pink: [190, 114] });
    expect(parse('pink 190 grey forearm 118', 'weight').entries).toEqual({
      Pink: [190, null],
      Grey: [null, 118],
    });
  });

  it('will not choose between two animals with the same name', () => {
    const r = parseSpokenWeighIns('pink 190', [
      { id: '1', name: 'Pink' },
      { id: '2', name: 'pink' },
    ]);
    expect(r.entries).toEqual([]);
    expect(r.problems[0]).toContain('more than one');
  });
});

it('reads entries back in words', () => {
  expect(
    readBackText([
      { name: 'Pink', weightGrams: 190, armLengthMm: 112 },
      { name: 'Grey', weightGrams: 198.5, armLengthMm: null },
    ])
  ).toBe('Pink, 190 grams, forearm 112 millimetres. Grey, 198.5 grams');
  expect([agoWords(0), agoWords(1), agoWords(6)]).toEqual(['today', 'yesterday', '6 days ago']);
});
