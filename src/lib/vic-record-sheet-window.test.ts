import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient, type AnimalStatus } from '@prisma/client';
import { recordSheetAnimals, recordSheetWindow } from './vic-record-sheet-window';

const NOW = new Date('2030-01-02T04:30:00Z'); // 3:30 pm on 2 January 2030 in Melbourne

describe('recordSheetWindow', () => {
  it('covers three whole years up to the end of today, in Melbourne time', () => {
    const w = recordSheetWindow(null, null, NOW)!;
    expect(w.startDate.toISOString()).toBe('2027-01-01T13:00:00.000Z');
    expect(w.endDate.toISOString()).toBe('2030-01-02T12:59:59.999Z');
  });

  it('uses the Victorian day when it is still yesterday in UTC', () => {
    const w = recordSheetWindow(null, null, new Date('2030-01-01T20:00:00Z'))!;
    expect(w.startDate.toISOString()).toBe('2027-01-01T13:00:00.000Z');
  });

  it('counts back from the end date asked for, not from today', () => {
    const w = recordSheetWindow(null, '2028-07-10', NOW)!;
    expect(w.startDate.toISOString()).toBe('2025-07-09T14:00:00.000Z');
    expect(w.endDate.toISOString()).toBe('2028-07-10T13:59:59.999Z');
  });

  it('handles the days daylight saving starts and ends', () => {
    const starts = recordSheetWindow('2026-10-04', '2026-10-04', NOW)!;
    expect(starts.startDate.toISOString()).toBe('2026-10-03T14:00:00.000Z');
    expect(starts.endDate.toISOString()).toBe('2026-10-04T12:59:59.999Z');
    const ends = recordSheetWindow('2026-04-05', '2026-04-05', NOW)!;
    expect(ends.startDate.toISOString()).toBe('2026-04-04T13:00:00.000Z');
    expect(ends.endDate.toISOString()).toBe('2026-04-05T13:59:59.999Z');
  });

  it('copes with 29 February', () => {
    expect(recordSheetWindow(null, '2028-02-29', NOW)!.startDate.toISOString()).toBe('2025-02-27T13:00:00.000Z');
  });

  it('rejects nonsense and back-to-front dates', () => {
    expect(recordSheetWindow('rubbish', null, NOW)).toBeNull();
    expect(recordSheetWindow(null, 'rubbish', NOW)).toBeNull();
    expect(recordSheetWindow('2026-02-30', null, NOW)).toBeNull();
    expect(recordSheetWindow('2027-02-01', '2027-01-01', NOW)).toBeNull();
  });
});

describe('recordSheetAnimals, against the database', () => {
  const prisma = new PrismaClient();
  const org = `test-org-recordsheet-${Date.now()}`;
  const window = recordSheetWindow(null, null, NOW)!; // 2 January 2027 to 2 January 2030

  // Melbourne midnight, as the date pickers store it (summer dates only).
  const day = (iso: string) => new Date(`${iso}T00:00:00+11:00`);
  const add = (
    name: string,
    status: AnimalStatus,
    dateFound: string,
    rest: { dateAdmitted?: Date; outcomeDate?: Date; dateReleased?: Date } = {},
    clerkOrganizationId = org
  ) =>
    prisma.animal.create({
      data: { name, species: 'Test species', status, dateFound: day(dateFound), clerkUserId: 'test', clerkOrganizationId, ...rest },
    });

  beforeAll(async () => {
    await add('old, still in care', 'IN_CARE', '2026-11-01');
    await add('old, released in period', 'RELEASED', '2026-11-01', { outcomeDate: day('2027-02-01') });
    await add('old, release date only', 'RELEASED', '2026-11-01', { dateReleased: day('2027-02-01') });
    await add('old, died on first day', 'DECEASED', '2026-11-01', { outcomeDate: day('2027-01-02') });
    await add('old, left with no date', 'TRANSFERRED', '2026-11-01');
    await add('arrived on first day', 'RELEASED', '2027-01-02', { outcomeDate: day('2027-01-03') });
    await add('found before, admitted in period', 'DECEASED', '2027-01-01', { dateAdmitted: day('2027-01-02'), outcomeDate: day('2027-01-02') });
    await add('arrived today', 'ADMITTED', '2030-01-02');
    // None of these belong on the sheet.
    await add('left the day before', 'RELEASED', '2026-11-01', { outcomeDate: day('2027-01-01') });
    await add('release date only, before', 'RELEASED', '2026-11-01', { dateReleased: day('2027-01-01') });
    await add('arrives tomorrow', 'ADMITTED', '2030-01-03');
    await add('another shelter', 'IN_CARE', '2026-11-01', {}, `${org}-other`);
  });

  afterAll(async () => {
    await prisma.animal.deleteMany({ where: { clerkOrganizationId: { startsWith: org } } });
    await prisma.$disconnect();
  });

  it('lists every animal in care during the period, and no others', async () => {
    const found = await prisma.animal.findMany({ where: recordSheetAnimals(org, window) });
    expect(found.map((a) => a.name).sort()).toEqual(
      [
        'arrived on first day',
        'arrived today',
        'found before, admitted in period',
        'old, died on first day',
        'old, left with no date',
        'old, release date only',
        'old, released in period',
        'old, still in care',
      ].sort()
    );
  });
});
