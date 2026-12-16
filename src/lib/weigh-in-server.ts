import 'server-only';

import type { OrgRole, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { canAccessAnimal, getAuthorisedSpecies, hasPermission } from '@/lib/rbac';
import { logAudit } from '@/lib/audit';
import type { WeighInPoint } from './weigh-in';

/** Animals still being looked after, so worth weighing. */
export const CURRENT_STATUSES = ['ADMITTED', 'IN_CARE', 'READY_FOR_RELEASE', 'PERMANENT_CARE'] as const;

export interface WeighInActor {
  userId: string;
  orgId: string;
  role: OrgRole;
}

/**
 * Animals this person may record weights and notes for. Carers (including
 * "Carer (all)", who can look at everything) only record for their own.
 */
export async function recordableAnimalWhere(actor: WeighInActor): Promise<Prisma.AnimalWhereInput> {
  const { userId, orgId, role } = actor;
  if (role === 'ADMIN' || role === 'COORDINATOR_ALL') return { clerkOrganizationId: orgId };
  if (role === 'COORDINATOR') {
    const species = await getAuthorisedSpecies(userId, orgId);
    return {
      clerkOrganizationId: orgId,
      OR: [
        ...(species && species.length > 0 ? [{ species: { in: species } }] : []),
        { carerId: userId },
      ],
    };
  }
  return { clerkOrganizationId: orgId, carerId: userId };
}

export async function canRecordFor(
  actor: WeighInActor,
  animal: { species: string; carerId: string | null }
): Promise<boolean> {
  if (animal.carerId === actor.userId) return true;
  if (!hasPermission(actor.role, 'animal:edit_any')) return false;
  return canAccessAnimal(actor.userId, actor.orgId, animal);
}

export interface WeighInAnimal {
  id: string;
  name: string;
  orgAnimalId: string | null;
  species: string;
  history: WeighInPoint[];
}

export async function getWeighInAnimals(where: Prisma.AnimalWhereInput): Promise<WeighInAnimal[]> {
  const animals = await prisma.animal.findMany({
    where: { AND: [where, { status: { in: [...CURRENT_STATUSES] } }] },
    select: {
      id: true,
      name: true,
      orgAnimalId: true,
      species: true,
      growthMeasurements: {
        where: { OR: [{ weightGrams: { not: null } }, { armLengthMm: { not: null } }] },
        select: { date: true, weightGrams: true, armLengthMm: true },
        orderBy: { date: 'asc' },
      },
    },
    orderBy: { orgAnimalId: 'asc' },
  });
  return animals.map(({ growthMeasurements, ...a }) => ({
    ...a,
    history: growthMeasurements.map((m) => ({ ...m, date: m.date.toISOString() })),
  }));
}

export interface WeighInEntry {
  animalId: string;
  weightGrams: number | null;
  armLengthMm: number | null;
  notes?: string | null;
}

/** Repeats of the same entry inside this window are treated as a retry. */
const RETRY_WINDOW_MS = 10 * 60 * 1000;

/**
 * Save a round of weigh-ins: all of them or none of them. Callers must already
 * have checked access to every animal.
 *
 * Sending the same round twice (a double tap, or a retry after the phone lost
 * reception before hearing back) does not create duplicates.
 */
export async function saveWeighIns(
  actor: WeighInActor,
  entries: WeighInEntry[],
  date: Date,
  via: 'weigh-in' | 'mcp'
): Promise<{ saved: number; alreadySaved: number }> {
  const created = await prisma.$transaction(async (tx) => {
    // One round at a time per person, so a double tap cannot race itself.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`weigh-in:${actor.userId}`}))`;
    const ids: { id: string; animalId: string }[] = [];
    for (const e of entries) {
      const repeat = await tx.growthMeasurement.findFirst({
        where: {
          animalId: e.animalId,
          clerkOrganizationId: actor.orgId,
          clerkUserId: actor.userId,
          weightGrams: e.weightGrams,
          armLengthMm: e.armLengthMm,
          createdAt: { gte: new Date(Date.now() - RETRY_WINDOW_MS) },
          date: {
            gte: new Date(date.getTime() - RETRY_WINDOW_MS),
            lte: new Date(date.getTime() + RETRY_WINDOW_MS),
          },
        },
        select: { id: true },
      });
      if (repeat) continue;
      const m = await tx.growthMeasurement.create({
        data: {
          animalId: e.animalId,
          date,
          weightGrams: e.weightGrams,
          armLengthMm: e.armLengthMm,
          notes: e.notes?.trim() || null,
          clerkUserId: actor.userId,
          clerkOrganizationId: actor.orgId,
        },
        select: { id: true, animalId: true },
      });
      ids.push(m);
    }
    return ids;
  });

  for (const m of created) {
    logAudit({
      userId: actor.userId,
      orgId: actor.orgId,
      action: 'CREATE',
      entity: 'GrowthMeasurement',
      entityId: m.id,
      metadata: { animalId: m.animalId, via },
    });
  }
  return { saved: created.length, alreadySaved: entries.length - created.length };
}
