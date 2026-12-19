import { describe, expect, it } from 'vitest';
import { getJurisdictionComplianceConfig } from './compliance-rules';

describe('VIC release checklist: health clearance, not vet-only sign-off', () => {
  const vic = getJurisdictionComplianceConfig('VIC');

  it('does not claim a vet sign-off is required (DEECA has no such requirement)', () => {
    expect(vic.requireVetSignOff).toBe(false);
  });

  it('requires a health clearance with DEECA\'s three roles, experienced rehabilitator first (the default)', () => {
    expect(vic.vetRequirements.signOffRequired).toBe(true);
    expect(vic.vetRequirements.clearance?.roles).toEqual([
      'Experienced rehabilitator',
      'Registered veterinary practitioner',
      'Conservation Regulator Authorised Officer',
    ]);
    expect(vic.vetRequirements.clearance?.description).toContain('veterinarian/person experienced in the species');
  });

  it('leaves other jurisdictions unchanged', () => {
    expect(getJurisdictionComplianceConfig('ACT').vetRequirements.clearance).toBeUndefined();
    expect(getJurisdictionComplianceConfig('ACT').vetRequirements.signOffRequired).toBe(true);
    expect(getJurisdictionComplianceConfig('NSW').vetRequirements.signOffRequired).toBe(false);
  });
});

describe('VIC fitness-for-release criteria', () => {
  it("uses DEECA's list from the authorisation guide, without repeating the health clearance item", () => {
    const f = getJurisdictionComplianceConfig('VIC').fitnessCriteria;
    expect(f?.items).toHaveLength(11);
    expect(f?.items[0]).toBe('Exhibits full recovery from the original injury or illness');
    expect(f?.items.at(-1)).toBe('Is of correct weight for that sex, species, age and season');
    expect(f?.items.some((i) => /veterinarian/i.test(i))).toBe(false);
  });
  it('other jurisdictions keep their existing list', () => {
    expect(getJurisdictionComplianceConfig('ACT').fitnessCriteria).toBeUndefined();
  });
});

import { createReleaseChecklistContract } from '@/app/api/release-checklists/openapi';
import { CLEARANCE_ROLES } from './release-clearance';

describe('release checklist API: sign-off values', () => {
  const body = createReleaseChecklistContract.request!.body!;
  const base = { releaseDate: '2026-12-18', animalId: 'a1', releaseLocation: 'Mount Macedon', releaseType: 'HARD' };
  const ok = (vetSignOff: unknown) => body.safeParse({ ...base, vetSignOff }).success;

  it('accepts a VIC health clearance with a DEECA role, name and date', () => {
    for (const role of CLEARANCE_ROLES) expect(ok({ clearedBy: role, name: 'Sean Vintin', date: '2026-12-18' })).toBe(true);
  });
  it('accepts an older vet sign-off, a legacy true/false, and no sign-off', () => {
    expect(ok({ name: 'Dr Vet', signature: 'DV', date: '2026-12-18' })).toBe(true);
    expect(ok(true)).toBe(true);
    expect(ok(false)).toBe(true);
    expect(ok(null)).toBe(true);
    expect(body.safeParse(base).success).toBe(true);
  });
  it('rejects a clearance with an unknown role, or without a name or date', () => {
    expect(ok({ clearedBy: 'My neighbour', name: 'X', date: '2026-12-18' })).toBe(false);
    expect(ok({ clearedBy: 'Experienced rehabilitator', name: ' ', date: '2026-12-18' })).toBe(false);
    expect(ok({ clearedBy: 'Experienced rehabilitator', name: 'Sean Vintin' })).toBe(false);
  });
  it('rejects non-text values that could break the checklist pages', () => {
    expect(ok({ clearedBy: { role: 'Experienced rehabilitator' }, name: 'X', date: 'Y' })).toBe(false);
    expect(ok({ name: ['a'] })).toBe(false);
    expect(ok({ name: 'X', somethingElse: 1 })).toBe(false);
  });
  it('the checklist offers exactly the roles the API accepts', () => {
    expect(getJurisdictionComplianceConfig('VIC').vetRequirements.clearance?.roles).toEqual([...CLEARANCE_ROLES]);
  });
});

describe('distanceMetres', () => {
  it('is zero for the same spot and about 111 m for 0.001 degrees of latitude', async () => {
    const { distanceMetres } = await import('./release-clearance');
    const a = { lat: -37.2486, lng: 144.4681 };
    expect(distanceMetres(a, a)).toBe(0);
    const d = distanceMetres(a, { lat: -37.2496, lng: 144.4681 });
    expect(d).toBeGreaterThan(105);
    expect(d).toBeLessThan(117);
  });
});
