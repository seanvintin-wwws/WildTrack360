import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { commitAnimalId, peekAnimalId } from './generate';

/**
 * The shelter chose to keep numbering going across years rather than restart
 * at 0001 each January, so the number alone identifies an animal. Counting only
 * the new year's IDs would look like a tidy-up, but it would break that.
 */
describe('Animal ID numbering carries on across years', () => {
  const prisma = new PrismaClient();
  const org = `test-org-carryon-${Date.now()}`;

  const intake = async (date: Date) => {
    const preview = await peekAnimalId(org, date);
    const id = await prisma.$transaction(async (tx) => {
      const orgAnimalId = await commitAnimalId(tx, org, date);
      await tx.animal.create({
        data: { name: 'Test', species: 'Test species', status: 'IN_CARE', dateFound: date, orgAnimalId, clerkUserId: 'test', clerkOrganizationId: org },
      });
      return orgAnimalId;
    });
    expect(preview).toBe(id);
    return id;
  };

  afterAll(async () => {
    await prisma.animal.deleteMany({ where: { clerkOrganizationId: org } });
    await prisma.animalIdSequence.deleteMany({ where: { clerkOrganisationId: org } });
    await prisma.$disconnect();
  });

  it('continues from the last number of the old year', async () => {
    await prisma.animalIdSequence.create({ data: { clerkOrganisationId: org, year: 2026, nextValue: 41 } });
    expect(await intake(new Date('2026-12-31T00:00:00+11:00'))).toBe('ORG-2026-0041');
    expect(await intake(new Date('2027-01-01T00:00:00+11:00'))).toBe('ORG-2027-0042');
    expect(await intake(new Date('2027-01-02T00:00:00+11:00'))).toBe('ORG-2027-0043');
    // Entered late: last year's date, but still the next free number.
    expect(await intake(new Date('2026-12-30T00:00:00+11:00'))).toBe('ORG-2026-0044');
  });
});
