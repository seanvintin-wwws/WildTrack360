import { describe, expect, it } from 'vitest';
import { speciesSeedData } from '../../prisma/species-seed-data';
import { FFG_THREATENED, threatenedInVictoria } from './vic-threatened-species';

const seed = (name: string) =>
  threatenedInVictoria(name, speciesSeedData.find((s) => s.name === name)?.scientificName);

it('holds all 220 land and air vertebrates counted in the July 2026 list', () => {
  expect(FFG_THREATENED).toHaveLength(52 + 112 + 41 + 15);
  for (const [, , status] of FFG_THREATENED) {
    expect(['Vulnerable', 'Endangered', 'Critically Endangered', 'Extinct', 'Threatened']).toContain(status);
  }
});

describe('threatenedInVictoria', () => {
  it.each([
    ['Grey-headed Flying Fox', 'Vulnerable'],
    ['Eastern Horseshoe Bat', 'Endangered'],
    ['Yellow-bellied Sheathtail Bat', 'Vulnerable'],
    ['Common Bent-wing Bat (eastern ssp.)', 'Critically Endangered'],
    ['Common Bent-wing Bat (southern ssp.)', 'Critically Endangered'],
    ['Greater Long-eared Bat', 'Endangered'],
    ['Southern bell frog', 'Vulnerable'],
    ['Lace Monitor', 'Endangered'],
    ['Powerful Owl', 'Vulnerable'],
  ])('flags %s as %s', (name, status) => {
    const m = seed(name)!;
    expect(m.certain).toBe(true);
    expect(m.taxa[0].status).toBe(status);
  });

  it('says "could be" when only one form is listed', () => {
    expect(seed('Southern water skink')?.certain).toBe(false);
    expect(seed('Yellow-tufted Honeyeater')?.taxa[0].name).toBe('Helmeted Honeyeater');
  });

  it.each([
    'Common brushtail possum', 'Maned duck (Australian wood duck)', "Gould's Wattled Bat", 'Little Red Flying-fox',
    'Regent parrot (WA subspecies)', 'Brush-tailed bettong (Woylie)', 'Dog', 'Sugar glider', 'Common wombat',
  ])('leaves %s alone', (name) => expect(seed(name)).toBeNull());

  it('gives the same answer from the common name alone, for every default species', () => {
    const flagged = speciesSeedData.filter((s) => {
      const full = threatenedInVictoria(s.name, s.scientificName);
      expect(threatenedInVictoria(s.name), s.name).toEqual(full);
      return full;
    });
    expect(flagged.length).toBeGreaterThan(80);
  });

  it('catches names typed in by hand, however they are punctuated', () => {
    expect(threatenedInVictoria('white bellied sea eagle')?.certain).toBe(true);
    expect(threatenedInVictoria('Brush-tailed Phascogale')?.taxa[0].status).toBe('Vulnerable');
    expect(threatenedInVictoria('')).toBeNull();
    expect(threatenedInVictoria('bat')).toBeNull();
  });
});
