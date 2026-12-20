import { auth } from '@/lib/clerk-server';
import { clerkClient } from '@/lib/clerk-server';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import SetupRoleClient from './setup-role-client';

export default async function SetupRolePage() {
  const { userId, orgId } = await auth();

  if (!userId) {
    redirect('/landing');
  }

  if (!orgId) {
    redirect('/landing');
  }

  // If the user already has an OrgMember record, they're migrated — send them home
  const existing = await prisma.orgMember.findUnique({
    where: { userId_orgId: { userId, orgId } },
  });
  if (existing) {
    redirect('/');
  }

  // Determine the user's Clerk role in this org
  const client = await clerkClient();
  const memberships = await client.users.getOrganizationMembershipList({ userId });
  const membership = memberships.data.find(
    (m: any) => m.organization.id === orgId
  );
  const clerkRole = membership?.role ?? 'org:member';
  const isClerkAdmin = clerkRole === 'org:admin';
  const orgName = membership?.organization?.name ?? 'your organisation';

  // A new member who is not a Clerk admin starts as a Carer, the lowest role.
  // getUserRole already treats anyone without a role as a Carer, so this grants
  // nothing extra; it only stops newly invited carers being shut out behind a
  // "waiting for an admin" screen. An admin can raise the role afterwards.
  if (membership && !isClerkAdmin) {
    await prisma.orgMember.upsert({
      where: { userId_orgId: { userId, orgId } },
      create: { userId, orgId, role: 'CARER' },
      update: {},
    });
    redirect('/my-animals');
  }

  return (
    <SetupRoleClient isClerkAdmin={isClerkAdmin} orgName={orgName} />
  );
}
