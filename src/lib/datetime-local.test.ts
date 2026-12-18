import { describe, expect, it } from 'vitest';
import { currentLocalTime, isoToLocalInput, localDateAndTimeToIso, localInputToIso } from './datetime-local';

// Run under TZ=Australia/Melbourne (see npm test command in the PR notes) and UTC.
// Expectations are derived from the local offset so the suite passes in any zone,
// plus explicit Melbourne checks when that zone is active.
const isMelbourne = Intl.DateTimeFormat().resolvedOptions().timeZone === 'Australia/Melbourne';

describe('datetime-local helpers', () => {
  it('converts a local date + time to the matching UTC instant', () => {
    const iso = localDateAndTimeToIso('2026-12-18', '17:28');
    expect(iso).not.toBeNull();
    const back = new Date(iso!);
    expect(back.getFullYear()).toBe(2026);
    expect(back.getMonth()).toBe(11);
    expect(back.getDate()).toBe(18);
    expect(back.getHours()).toBe(17);
    expect(back.getMinutes()).toBe(28);
    if (isMelbourne) expect(iso).toBe('2026-12-18T06:28:00.000Z'); // AEDT is UTC+11
  });

  it('handles winter (AEST, UTC+10) correctly', () => {
    const iso = localDateAndTimeToIso('2026-07-01', '08:00');
    if (isMelbourne) expect(iso).toBe('2026-06-30T22:00:00.000Z');
    expect(new Date(iso!).getHours()).toBe(8);
  });

  it('round-trips datetime-local values without drift', () => {
    const iso = localInputToIso('2026-12-18T17:28');
    expect(isoToLocalInput(iso)).toBe('2026-12-18T17:28');
    if (isMelbourne) expect(iso).toBe('2026-12-18T06:28:00.000Z');
  });

  it('shows a stored UTC timestamp in local time', () => {
    if (isMelbourne) expect(isoToLocalInput('2026-12-18T06:28:00.000Z')).toBe('2026-12-18T17:28');
    expect(isoToLocalInput(new Date(2026, 11, 18, 9, 5))).toBe('2026-12-18T09:05');
  });

  it('leaves an already-local value alone and rejects junk', () => {
    expect(isoToLocalInput('2026-12-18T17:28')).toBe('2026-12-18T17:28');
    expect(isoToLocalInput('not a date')).toBe('');
    expect(isoToLocalInput(null)).toBe('');
    expect(localInputToIso('')).toBeNull();
    expect(localInputToIso('garbage')).toBeNull();
    expect(localDateAndTimeToIso('', '10:00')).toBeNull();
  });

  it('formats midnight as 00:xx, never 24:xx', () => {
    expect(currentLocalTime(new Date(2026, 11, 18, 0, 7))).toBe('00:07');
  });
});
