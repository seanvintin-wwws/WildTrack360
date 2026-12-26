import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import QRCode from 'qrcode';
import { ArrowLeft } from 'lucide-react';
import { auth } from '@/lib/clerk-server';
import { prisma } from '@/lib/prisma';
import { canAccessAnimal } from '@/lib/rbac';
import { getEnrichedCarer } from '@/lib/carer-helpers';
import { currentFeed } from '@/lib/current-feed';
import { ageWords } from '@/lib/feed-alerts';
import { getPhotoUrl } from '@/lib/photo-url';
import { tenantBaseUrl } from '@/lib/tenant-url';
import { Button } from '@/components/ui/button';
import { AnimalDot } from '@/components/animal-dot';
import { PrintButton } from '../print/print-button';
import { CopySummary } from './copy-summary';

export const metadata = { title: 'Handover - WildTrack360' };
export const dynamic = 'force-dynamic';

const day = (d: Date) =>
  d.toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Australia/Sydney',
  });

/**
 * One page for whoever takes the animal next. Everything comes from what is
 * already recorded, so there is nothing to fill in.
 */
export default async function HandoverPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId, orgId } = await auth();
  if (!userId) redirect('/sign-in');
  if (!orgId) redirect('/landing');

  const now = new Date();
  const animal = await prisma.animal.findFirst({
    where: { id, clerkOrganizationId: orgId },
    include: {
      growthMeasurements: { orderBy: { date: 'asc' } },
      records: { where: { deletedAt: null }, orderBy: { date: 'desc' }, take: 8 },
      reminders: {
        where: { isActive: true, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
        orderBy: { createdAt: 'desc' },
      },
      photos: { orderBy: { date: 'desc' }, take: 1 },
    },
  });
  if (!animal) notFound();
  if (!(await canAccessAnimal(userId, orgId, animal))) redirect('/unauthorized');

  const [carer, baseUrl] = await Promise.all([
    animal.carerId ? getEnrichedCarer(animal.carerId, orgId).catch(() => null) : null,
    tenantBaseUrl(orgId),
  ]);
  const feed = currentFeed({ ...animal, measurements: animal.growthMeasurements }, orgId, now);
  const weighIns = animal.growthMeasurements
    .filter((m) => m.weightGrams != null || m.armLengthMm != null)
    .slice(-5)
    .reverse();
  const photoUrl = getPhotoUrl(animal.photos[0]?.url ?? animal.photo);
  // The code is only a shortcut: scanning it still needs a WildTrack360 login.
  const qr = await QRCode.toString(`${baseUrl}/animals/${animal.id}`, {
    type: 'svg',
    margin: 0,
    errorCorrectionLevel: 'M',
  });

  const about = [
    animal.species,
    animal.sex,
    feed ? `about ${ageWords(feed.ageDays)} old` : animal.age || animal.ageClass,
  ]
    .filter(Boolean)
    .join(', ');

  const measured = (m: (typeof weighIns)[number]) =>
    [
      m.weightGrams != null ? `${m.weightGrams} g` : null,
      m.armLengthMm != null ? `forearm ${m.armLengthMm} mm` : null,
    ]
      .filter(Boolean)
      .join(', ');

  const summary = [
    `*${animal.name}*${animal.orgAnimalId ? ` (${animal.orgAnimalId})` : ''}`,
    about,
    feed ? `\n*Milk today:* ${feed.weaned ? 'weaned, no milk' : `${feed.plan} (${feed.formula})`}` : null,
    feed?.note ?? null,
    feed?.times ? `*Times:* ${feed.times}` : null,
    weighIns.length > 0 ? `\n*Weigh-ins*\n${weighIns.map((m) => `- ${day(m.date)}: ${measured(m)}`).join('\n')}` : null,
    animal.reminders.length > 0 ? `\n*Remember*\n${animal.reminders.map((r) => `- ${r.message}`).join('\n')}` : null,
    animal.records.length > 0
      ? `\n*Recent notes*\n${animal.records.map((r) => `- ${day(r.date)}: ${r.description}`).join('\n')}`
      : null,
    animal.notes ? `\n*Background*\n${animal.notes}` : null,
    carer ? `\n*Current carer:* ${[carer.name, carer.phone].filter(Boolean).join(', ')}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const section = 'break-inside-avoid space-y-2 border-t pt-4';
  return (
    <div className="container mx-auto max-w-2xl space-y-5 p-4 text-lg sm:p-6">
      <style>{`@media print { .no-print { display: none !important; } body { background: white; } }`}</style>

      <div className="no-print flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" className="h-12 text-base">
          <Link href={`/animals/${animal.id}`}>
            <ArrowLeft className="h-5 w-5" />
            Back
          </Link>
        </Button>
        <PrintButton />
        <CopySummary text={summary} />
      </div>

      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-base text-muted-foreground">Handover, {day(now)}</p>
          <h1 className="flex items-center gap-3 text-4xl font-bold">
            <AnimalDot name={animal.name} />
            {animal.name}
          </h1>
          <p>{about}</p>
          <p className="text-base text-muted-foreground">
            {[
              animal.orgAnimalId,
              animal.wildlifeVictoriaRef && `Wildlife Victoria ${animal.wildlifeVictoriaRef}`,
              `in care since ${day(animal.dateAdmitted ?? animal.dateFound)}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <div className="w-24 shrink-0 text-center text-sm">
          <div className="rounded bg-white p-1" dangerouslySetInnerHTML={{ __html: qr }} />
          Scan to open
        </div>
      </header>

      {feed && (
        <section className={section}>
          <h2 className="text-2xl font-semibold">Milk today</h2>
          <p className="text-xl font-medium">{feed.weaned ? 'Weaned, no milk' : feed.plan}</p>
          <p>{feed.note}</p>
          {feed.times && <p>Suggested times: {feed.times}</p>}
          {!feed.weaned && (
            <p className="text-base text-muted-foreground">
              Based on {feed.formula}. Same chart as the daily feed email, and it changes as the pup grows, so
              check the latest before each day’s feeds. A guide only: go by appetite and condition.
            </p>
          )}
        </section>
      )}

      {animal.reminders.length > 0 && (
        <section className={section}>
          <h2 className="text-2xl font-semibold">Remember</h2>
          <ul className="list-disc space-y-1 pl-6">
            {animal.reminders.map((r) => (
              <li key={r.id}>{r.message}</li>
            ))}
          </ul>
        </section>
      )}

      <section className={section}>
        <h2 className="text-2xl font-semibold">Weigh-ins</h2>
        {weighIns.length === 0 ? (
          <p className="text-muted-foreground">None recorded.</p>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b text-base text-muted-foreground">
                <th className="py-1 font-medium">Date</th>
                <th className="py-1 font-medium">Weight</th>
                <th className="py-1 font-medium">Forearm</th>
              </tr>
            </thead>
            <tbody>
              {weighIns.map((m) => (
                <tr key={m.id} className="border-b last:border-0">
                  <td className="py-1.5">{day(m.date)}</td>
                  <td className="py-1.5">{m.weightGrams != null ? `${m.weightGrams} g` : '-'}</td>
                  <td className="py-1.5">{m.armLengthMm != null ? `${m.armLengthMm} mm` : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className={section}>
        <h2 className="text-2xl font-semibold">Recent notes</h2>
        {animal.records.length === 0 ? (
          <p className="text-muted-foreground">None recorded.</p>
        ) : (
          <ul className="space-y-2">
            {animal.records.map((r) => (
              <li key={r.id}>
                <span className="text-base text-muted-foreground">{day(r.date)}</span>
                <br />
                <span className="whitespace-pre-wrap">{r.description}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {animal.notes && (
        <section className={section}>
          <h2 className="text-2xl font-semibold">Background</h2>
          <p className="whitespace-pre-wrap text-base">{animal.notes}</p>
        </section>
      )}

      {photoUrl && (
        <section className={section}>
          <h2 className="text-2xl font-semibold">Latest photo</h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photoUrl} alt={animal.name} className="max-h-80 rounded-md" />
        </section>
      )}

      <section className={section}>
        <h2 className="text-2xl font-semibold">Current carer</h2>
        <p>{carer ? [carer.name, carer.phone, carer.email].filter(Boolean).join(' · ') : 'Not assigned'}</p>
      </section>
    </div>
  );
}
