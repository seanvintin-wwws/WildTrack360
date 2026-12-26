import { redirect } from 'next/navigation';
import { auth } from '@/lib/clerk-server';
import { prisma } from '@/lib/prisma';
import { currentFeed } from '@/lib/current-feed';
import { getPhotoUrl } from '@/lib/photo-url';
import { isStorageConfigured } from '@/lib/s3';
import { CURRENT_STATUSES } from '@/lib/weigh-in-server';
import MyAnimalsClient, { type MyAnimal } from './my-animals-client';

export const metadata = { title: 'My animals - WildTrack360' };
export const dynamic = 'force-dynamic';

/** The simple screen: only this person's animals, whatever their role. */
export default async function MyAnimalsPage() {
  const { userId, orgId } = await auth();
  if (!userId) redirect('/sign-in');
  if (!orgId) redirect('/landing');

  const now = new Date();
  const animals = await prisma.animal.findMany({
    where: { clerkOrganizationId: orgId, carerId: userId, status: { in: [...CURRENT_STATUSES] } },
    select: {
      id: true,
      name: true,
      orgAnimalId: true,
      species: true,
      photo: true,
      dateOfBirth: true,
      dateAdmitted: true,
      photos: { select: { url: true }, orderBy: { date: 'desc' }, take: 1 },
      growthMeasurements: {
        select: { date: true, weightGrams: true, armLengthMm: true },
        orderBy: { date: 'asc' },
      },
      reminders: {
        where: { isActive: true, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
        select: { id: true, message: true },
        orderBy: { createdAt: 'desc' },
      },
    },
    orderBy: [{ species: 'asc' }, { name: 'asc' }],
  });

  const list: MyAnimal[] = animals.map((a) => {
    const weighed = a.growthMeasurements.filter((m) => m.weightGrams != null).at(-1);
    const feed = currentFeed({ ...a, measurements: a.growthMeasurements }, orgId, now);
    return {
      id: a.id,
      name: a.name,
      species: a.species,
      photoUrl: getPhotoUrl(a.photos[0]?.url ?? a.photo),
      lastWeight: weighed
        ? { grams: weighed.weightGrams as number, date: weighed.date.toISOString() }
        : null,
      feed: feed && !feed.weaned ? feed.plan : null,
      reminders: a.reminders,
    };
  });

  return (
    <div className="container mx-auto max-w-2xl p-4 sm:p-6 lg:max-w-7xl min-[1700px]:max-w-[1700px]">
      <h1 className="text-3xl font-bold">My animals</h1>
      <MyAnimalsClient
        animals={list}
        now={now.toISOString()}
        photosEnabled={isStorageConfigured()}
      />
    </div>
  );
}
