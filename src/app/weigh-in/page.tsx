import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/clerk-server';
import { getUserRole } from '@/lib/rbac';
import { getWeighInAnimals, recordableAnimalWhere } from '@/lib/weigh-in-server';
import { sortByDue } from '@/lib/weigh-in';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import WeighInClient from './weigh-in-client';

export const metadata = { title: 'Weigh-in - WildTrack360' };
export const dynamic = 'force-dynamic';

export default async function WeighInPage({
  searchParams,
}: {
  searchParams: Promise<{ animal?: string }>;
}) {
  const { userId, orgId } = await auth();
  if (!userId) redirect('/sign-in');
  if (!orgId) redirect('/landing');
  const { animal: onlyId } = await searchParams;

  const role = await getUserRole(userId, orgId);
  const all = await getWeighInAnimals(await recordableAnimalWhere({ userId, orgId, role }));
  const one = onlyId ? all.filter((a) => a.id === onlyId) : [];
  const animals = sortByDue(one.length > 0 ? one : all);

  return (
    <div
      className={cn(
        'container mx-auto max-w-2xl p-4 sm:p-6',
        animals.length > 1 && 'lg:max-w-7xl min-[1700px]:max-w-[1700px]'
      )}
    >
      <h1 className="text-3xl font-bold">Weigh-in</h1>
      {animals.length === 0 ? (
        <p className="mt-4 text-lg text-muted-foreground">
          There are no animals in care for you to weigh.
        </p>
      ) : (
        <>
          <p className="mt-1 text-lg text-muted-foreground">
            {one.length > 0
              ? 'Fill in the weight, the forearm, or both.'
              : 'Longest since the last weigh-in is at the top. Skip any you are not weighing.'}
          </p>
          {one.length > 0 && all.length > 1 && (
            <Button asChild variant="link" className="h-auto p-0 text-lg">
              <Link href="/weigh-in">Weigh all {all.length} instead</Link>
            </Button>
          )}
          <WeighInClient
            key={one.length > 0 ? onlyId : 'all'}
            animals={animals}
            draftKey={`weigh-in:${orgId}:${userId}`}
          />
        </>
      )}
    </div>
  );
}
