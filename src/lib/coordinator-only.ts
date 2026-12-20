import 'server-only';

import { NextResponse } from 'next/server';
import { getUserRole, hasPermission } from '@/lib/rbac';

/**
 * For API routes behind the /compliance screens, which only coordinators and
 * admins can open. Returns a 403 response for anyone else, or null to go on.
 * Without this, a carer could call these routes directly and read or change
 * call logs (public callers' contact details), incidents, carer training and
 * pin-drop rescue locations for the whole organisation.
 */
export async function coordinatorOnly(userId: string, orgId: string): Promise<NextResponse | null> {
  const role = await getUserRole(userId, orgId);
  if (hasPermission(role, 'carer:view_workload')) return null;
  return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
}

/** For API routes behind admin-only screens (species list, equipment). */
export async function adminOnly(userId: string, orgId: string): Promise<NextResponse | null> {
  const role = await getUserRole(userId, orgId);
  if (hasPermission(role, 'settings:manage')) return null;
  return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
}
