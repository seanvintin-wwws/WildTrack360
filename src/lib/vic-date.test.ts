import { describe, it, expect } from 'vitest';
import { formatVicDate, formatVicDateTime, vicIsoDate } from './vic-date';

describe('Victorian dates', () => {
  it('shows day first', () => {
    expect(formatVicDate('2026-12-17T02:00:00Z')).toBe('17/12/2026');
  });
  it('uses Melbourne time, not UTC (early morning in Victoria is still the previous day in UTC)', () => {
    // 7am 18 Dec in Melbourne (AEDT) = 8pm 17 Dec UTC
    expect(formatVicDate('2026-12-17T20:00:00Z')).toBe('18/12/2026');
    expect(vicIsoDate('2026-12-17T20:00:00Z')).toBe('2026-12-18');
  });
  it('handles winter time (AEST)', () => {
    expect(vicIsoDate('2026-06-30T15:00:00Z')).toBe('2026-07-01');
  });
  it('shows time in Melbourne', () => {
    expect(formatVicDateTime('2026-12-17T22:05:00Z')).toMatch(/^18\/12\/2026, 9:05\s?am$/i);
  });
  it('is blank for missing or invalid dates', () => {
    expect(formatVicDate(null)).toBe('');
    expect(vicIsoDate('not a date')).toBe('');
  });
});
