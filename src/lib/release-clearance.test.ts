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
