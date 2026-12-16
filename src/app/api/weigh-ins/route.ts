import { NextResponse } from 'next/server'
import { auth } from '@/lib/clerk-server'
import { prisma } from '@/lib/prisma'
import { getUserRole } from '@/lib/rbac'
import { canRecordFor, saveWeighIns } from '@/lib/weigh-in-server'
import { route } from '@/lib/openapi/route'
import { createWeighInsContract } from './openapi'

const CLOCK_SKEW_MS = 10 * 60 * 1000

export const POST = route(createWeighInsContract, async ({ body }) => {
  const { userId, orgId } = await auth()
  if (!userId || !orgId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const date = new Date(body.date)
  if (date.getTime() > Date.now() + CLOCK_SKEW_MS) {
    return NextResponse.json({ error: 'The date cannot be in the future' }, { status: 400 })
  }
  const ids = body.entries.map((e) => e.animalId)
  if (new Set(ids).size !== ids.length) {
    return NextResponse.json({ error: 'An animal is listed twice' }, { status: 400 })
  }
  if (body.entries.some((e) => e.weightGrams == null && e.armLengthMm == null)) {
    return NextResponse.json({ error: 'Each animal needs a weight or a forearm' }, { status: 400 })
  }

  try {
    const role = await getUserRole(userId, orgId)
    const actor = { userId, orgId, role }
    const animals = await prisma.animal.findMany({
      where: { id: { in: ids }, clerkOrganizationId: orgId },
      select: { id: true, species: true, carerId: true },
    })
    if (animals.length !== ids.length) {
      return NextResponse.json({ error: 'Animal not found' }, { status: 404 })
    }
    for (const animal of animals) {
      if (!(await canRecordFor(actor, animal))) {
        return NextResponse.json({ error: 'You can only record weights for your own animals' }, { status: 403 })
      }
    }

    const result = await saveWeighIns(
      actor,
      body.entries.map((e) => ({
        animalId: e.animalId,
        weightGrams: e.weightGrams ?? null,
        armLengthMm: e.armLengthMm ?? null,
        notes: e.notes ?? null,
      })),
      date,
      'weigh-in'
    )
    return { data: result, status: 201 as const }
  } catch (error) {
    console.error('Error saving weigh-ins:', error)
    return NextResponse.json({ error: 'Could not save. Please try again.' }, { status: 500 })
  }
})
