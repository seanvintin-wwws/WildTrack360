import { describe, expect, it } from 'vitest';
import { normalizeJurisdiction } from './jurisdiction';

describe('normalizeJurisdiction', () => {
  it('trims and upper-cases, and treats blanks as missing', () => {
    expect(normalizeJurisdiction(' vic ')).toBe('VIC');
    expect(normalizeJurisdiction('nsw')).toBe('NSW');
    expect(normalizeJurisdiction('')).toBeUndefined();
    expect(normalizeJurisdiction(undefined)).toBeUndefined();
  });
});
