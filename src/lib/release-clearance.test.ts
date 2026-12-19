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
