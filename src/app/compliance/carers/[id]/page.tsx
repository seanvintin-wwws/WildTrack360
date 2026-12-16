import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { User, Download, ArrowLeft, Award, Shield, Home, Calendar, MapPin } from 'lucide-react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/clerk-server';
import { clerkClient } from '@/lib/clerk-server';
import {
  Table,
  TableHead,
  TableHeader,
  TableRow,
  TableCell,
  TableBody,
} from '@/components/ui/table';
import { FileText, XCircle, AlertTriangle, CheckCircle } from 'lucide-react';
import { ensureUserInOrg } from '@/lib/authz';

interface CarerDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

/** Day/month/year in Victoria, whatever time zone the server runs in. */
function formatDay(date: Date | string | null | undefined): string | null {
  if (!date) return null;
  return new Date(date).toLocaleDateString('en-AU', { timeZone: 'Australia/Melbourne' });
}

export default async function CarerDetailPage({ params }: CarerDetailPageProps) {
  const { id } = await params;
  const { userId, orgId } = await auth();
  if (!userId) redirect('/sign-in');
  if (!orgId) redirect('/');

  // Verify the caller belongs to this org before exposing any data
  await ensureUserInOrg(userId, orgId);

  // Fetch profile from DB and Clerk user in parallel
  const client = await clerkClient();
  const [profile, clerkUser] = await Promise.all([
    prisma.carerProfile.findFirst({
      where: { id, clerkOrganizationId: orgId },
      include: { trainings: true },
    }),
    client.users.getUser(id).catch(() => null),
  ]);

  // Only expose Clerk data if the user is confirmed as an org member via profile
  if (!profile && !clerkUser) notFound();
  if (!clerkUser) notFound();

  const carerName =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ') ||
    clerkUser.emailAddresses[0]?.emailAddress ||
    'Unknown';
  const carerEmail = clerkUser.emailAddresses[0]?.emailAddress || 'No email';

  const trainingRecords = profile?.trainings ?? [];

  const carerAnimals = await prisma.animal.findMany({
    where: { carerId: id, clerkOrganizationId: orgId },
    orderBy: { dateFound: 'desc' },
  });
  const animalsInCare = carerAnimals.filter((a) => a.status === 'IN_CARE');
  const releasedAnimals = carerAnimals.filter((a) => a.status === 'RELEASED');

  const specialties = profile?.specialties ?? [];
  const expiredTraining = trainingRecords.filter(
    (t) => t.expiryDate && new Date(t.expiryDate) < new Date()
  ).length;

  /** Only what the app can check: whether the recorded expiry date has passed. */
  const authorisation = (() => {
    if (!profile?.licenseNumber && profile?.atShelterAddress) {
      return { label: 'Lives at shelter address', state: 'none' };
    }
    if (!profile?.licenseNumber || !profile.licenseExpiry) {
      return {
        label: profile?.licenseNumber ? 'No expiry recorded' : 'None recorded',
        state: 'none',
      };
    }
    const days = (new Date(profile.licenseExpiry).getTime() - Date.now()) / 86_400_000;
    if (days < 0) return { label: 'Expired', state: 'expired' };
    if (days < 30) return { label: 'Expiring soon', state: 'soon' };
    return { label: 'Current', state: 'ok' };
  })();

  const computeAnimalAge = (
    dateOfBirth: Date | string | null | undefined,
    fallbackAge?: string | null
  ): string => {
    if (dateOfBirth) {
      const dob = typeof dateOfBirth === 'string' ? new Date(dateOfBirth) : dateOfBirth;
      if (!isNaN(dob.getTime())) {
        const now = new Date();
        let years = now.getFullYear() - dob.getFullYear();
        let months = now.getMonth() - dob.getMonth();
        let days = now.getDate() - dob.getDate();
        if (days < 0) {
          months -= 1;
          const prevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
          days += prevMonth.getDate();
        }
        if (months < 0) {
          years -= 1;
          months += 12;
        }
        if (years > 0) return `${years}y`;
        if (months > 0) return `${months}m`;
        return `${Math.max(days, 0)}d`;
      }
    }
    return fallbackAge && fallbackAge.trim() ? fallbackAge : '—';
  };

  return (
    <div className="container mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header */}
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Link href="/">
            <Button variant="outline" size="icon" className="shrink-0">
              <Home className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="/compliance/carers">
            <Button variant="outline" size="icon" className="shrink-0">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold">{carerName}</h1>
            <p className="text-sm sm:text-base text-muted-foreground">{carerEmail}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/compliance/carers/${id}/edit`}>
            <Button size="sm" className="sm:h-9 sm:px-4">
              Edit Profile
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Licence Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Authorisation details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Authorisation number
                  </label>
                  <p className="text-lg font-mono">
                    {profile?.licenseNumber ||
                      (profile?.atShelterAddress
                        ? 'None: lives at shelter address'
                        : 'None recorded')}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Expiry</label>
                  <p className="text-lg">
                    {formatDay(profile?.licenseExpiry) ??
                      (profile?.atShelterAddress ? '—' : 'None recorded')}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Active</label>
                  <Badge variant="outline" className="ml-2 text-sm">
                    {profile?.active !== false ? 'Yes' : 'No'}
                  </Badge>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Jurisdiction</label>
                  <Badge variant="outline" className="ml-2 text-sm">
                    {profile?.jurisdiction || '—'}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Specialties: hidden until the carer has one (add them under Edit Profile) */}
          {specialties.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Award className="h-5 w-5" />
                  Specialties
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {specialties.map((sp, index) => (
                    <Badge key={index} variant="secondary" className="text-sm">
                      {sp}
                    </Badge>
                  ))}
                </div>
                <p className="text-sm text-muted-foreground mt-3">
                  What this carer is experienced with.
                </p>
              </CardContent>
            </Card>
          )}

          {/* Training History */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Training History
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Expiry</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {trainingRecords.length > 0 ? (
                    trainingRecords.map((training) => {
                      const isExpired =
                        training.expiryDate && new Date(training.expiryDate) < new Date();
                      const isExpiringSoon =
                        training.expiryDate &&
                        !isExpired &&
                        new Date(training.expiryDate).getTime() <
                          Date.now() + 30 * 24 * 60 * 60 * 1000;

                      return (
                        <TableRow key={training.id}>
                          <TableCell className="font-medium">{training.courseName}</TableCell>
                          <TableCell>{training.provider || '—'}</TableCell>
                          <TableCell>{formatDay(training.date)}</TableCell>
                          <TableCell>
                            {training.expiryDate ? formatDay(training.expiryDate) : 'No expiry'}
                          </TableCell>
                          <TableCell>
                            {isExpired ? (
                              <Badge variant="destructive" className="text-xs">
                                Expired
                              </Badge>
                            ) : isExpiringSoon ? (
                              <Badge variant="outline" className="text-xs text-orange-600">
                                Expiring Soon
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-xs">
                                Valid
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground">
                        No training records found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Current Animals */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Current Animals in Care
              </CardTitle>
            </CardHeader>
            <CardContent>
              {animalsInCare.length > 0 ? (
                <div className="space-y-3">
                  {animalsInCare.map((animal) => (
                    <div
                      key={animal.id}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded"
                    >
                      <div>
                        <div className="font-medium">{animal.name}</div>
                        <div className="text-sm text-muted-foreground">
                          {animal.species} •{' '}
                          {computeAnimalAge((animal as any).dateOfBirth, (animal as any).age)}
                        </div>
                      </div>
                      <Link href={`/animals/${animal.id}`}>
                        <Button variant="outline" size="sm">
                          View
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">No animals currently in care</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* At a glance. No overall score: the app can't judge compliance. */}
          <Card>
            <CardHeader>
              <CardTitle>At a glance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span>Authorisation</span>
                <span className="flex items-center gap-2">
                  {authorisation.label}
                  {authorisation.state === 'ok' && (
                    <CheckCircle className="h-4 w-4 text-green-600" />
                  )}
                  {authorisation.state === 'soon' && (
                    <AlertTriangle className="h-4 w-4 text-orange-600" />
                  )}
                  {authorisation.state === 'expired' && (
                    <XCircle className="h-4 w-4 text-red-600" />
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span>Training</span>
                <span>
                  {trainingRecords.length} {trainingRecords.length === 1 ? 'course' : 'courses'}
                  {expiredTraining > 0 && `, ${expiredTraining} expired`}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Statistics */}
          <Card>
            <CardHeader>
              <CardTitle>Statistics</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <div className="text-2xl font-bold text-blue-600">{animalsInCare.length}</div>
                  <div className="text-sm text-muted-foreground">In Care</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-green-600">{releasedAnimals.length}</div>
                  <div className="text-sm text-muted-foreground">Released</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Contact Information */}
          <Card>
            <CardHeader>
              <CardTitle>Contact Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Email</label>
                <p className="text-sm">{carerEmail}</p>
              </div>
              {profile?.phone && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Phone</label>
                  <p className="text-sm">{profile.phone}</p>
                </div>
              )}
              <div>
                <label className="text-sm font-medium text-muted-foreground">
                  Authorisation number
                </label>
                <p className="font-mono text-sm">{profile?.licenseNumber || '—'}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Jurisdiction</label>
                <p className="text-sm">{profile?.jurisdiction || '—'}</p>
              </div>
              {(profile?.streetAddress || profile?.suburb || profile?.postcode) && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    Address
                  </label>
                  <p className="text-sm">
                    {[profile.streetAddress, profile.suburb, profile.state, profile.postcode]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
