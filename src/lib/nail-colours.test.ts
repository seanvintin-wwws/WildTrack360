import { describe, expect, it } from 'vitest';
import { nailColour, seriesColours } from './nail-colours';

const bat = (id: string, name: string, status = 'IN_CARE') => ({ id, name, status });

describe('nailColour', () => {
  it('matches whole words only', () => {
    expect(nailColour('Red').css).toBe('#e02424');
    expect(nailColour('Gold').emoji).toBe('💛');
    expect(nailColour('Fred').css).toBeNull();
    expect(nailColour('Goldie').css).toBeNull();
  });
});

describe('seriesColours', () => {
  it('gives colour names their own colour and everyone a different one', () => {
    const names = ['Pip', 'Glitter Green', 'Pink', 'Orange', 'Grey', 'Green', 'Light Blue', 'Red', 'Gold'];
    const colours = seriesColours(names.map((n) => bat(n, n, n === 'Pip' ? 'DECEASED' : 'IN_CARE')));
    for (const n of names.slice(1)) expect(colours.get(n)).toBe(nailColour(n).css);
    expect(new Set(colours.values()).size).toBe(names.length);
  });

  it('keeps a shared colour with the animal in care', () => {
    const colours = seriesColours([bat('old', 'Pink', 'DECEASED'), bat('new', 'Pink')]);
    expect(colours.get('new')).toBe(nailColour('Pink').css);
    expect(colours.get('old')).not.toBe(colours.get('new'));
  });

  it('still colours everyone when the fallback hues run out', () => {
    const many = Array.from({ length: 20 }, (_, i) => bat(String(i), `Wood Duck ${i}`));
    const colours = seriesColours(many);
    expect(colours.size).toBe(20);
    expect(new Set(colours.values()).size).toBe(8);
  });
});
