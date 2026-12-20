import AnimalsClient from './animals-client';
import { Suspense } from 'react';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/clerk-server';
import { redirect } from 'next/navigation';
import { getEnrichedCarers } from '@/lib/carer-helpers';
import { getUserRole, hasPermission } from '@/lib/rbac';
import { recordableAnimalWhere } from '@/lib/weigh-in-server';

export default async function AnimalsPage() {
  const { userId, orgId } = await auth();
  if (!userId) redirect('/sign-in');
  if (!orgId) redirect('/');

  // The list used to be "animals this person created", so a carer saw none of
  // theirs and an admin only the ones they had typed in themselves until the
  // client refetched. Same visibility as /api/animals now.
  const role = await getUserRole(userId, orgId);
  const canCreate = hasPermission(role, 'animal:create');
  const visible =
    role === 'CARER_ALL' ? { clerkOrganizationId: orgId } : await recordableAnimalWhere({ userId, orgId, role });

  try {
    const [animals, speciesRows, enrichedCarers] = await Promise.all([
      prisma.animal.findMany({
        where: visible,
        orderBy: { dateFound: 'desc' },
      }),
      prisma.species.findMany({
        where: { clerkOrganizationId: orgId },
        orderBy: { name: 'asc' },
      }),
      getEnrichedCarers(orgId),
    ]);

    const species = speciesRows.map(s => s.name);
    const carers = enrichedCarers.map(c => ({ value: c.id, label: c.name }));

    return (
      <Suspense fallback={<div>Loading...</div>}>
        <AnimalsClient initialAnimals={animals} species={species} carers={carers} canCreate={canCreate} />
      </Suspense>
    );
  } catch (error) {
    console.error('Error loading animals page:', error);
    throw new Error('Unable to load animals. Please try again later.');
  }
}
