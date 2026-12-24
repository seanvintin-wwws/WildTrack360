import { NextResponse } from 'next/server'
import { auth } from '@/lib/clerk-server'
import { updateAnimal, deleteAnimal } from '@/lib/database'
import { prisma } from '@/lib/prisma'
import { Prisma, type AnimalStatus } from '@prisma/client'
import { canAccessAnimal, getUserRole, hasPermission } from '@/lib/rbac'
import { logAudit } from '@/lib/audit'
import { route } from '@/lib/openapi/route'
import { deecaNotifiedProblem, parseRealDate } from '@/lib/deeca-notification'
import { updateAnimalContract, deleteAnimalContract } from './openapi'

export const PATCH = route(updateAnimalContract, async ({ params, body }) => {
  const { userId, orgId } = await auth()
  if (!userId || !orgId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = params
  const data = { ...(body as Record<string, unknown>) }

  try {
    // Fetch the animal to check access
    const animal = await prisma.animal.findFirst({
      where: { id, clerkOrganizationId: orgId },
    })
    if (!animal) return NextResponse.json({ error: 'Animal not found' }, { status: 404 })

    const role = await getUserRole(userId, orgId)

    // Fail-closed: explicitly enumerate allowed roles
    if (role === 'CARER') {
      // Can only edit animals assigned to them
      if (animal.carerId !== userId) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
    } else if (role === 'COORDINATOR') {
      // Can edit animals in their species groups
      const allowed = await canAccessAnimal(userId, orgId, animal)
      if (!allowed) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
    } else if (role === 'ADMIN' || role === 'COORDINATOR_ALL' || role === 'CARER_ALL') {
      // Can always edit - no additional check needed
    } else {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Same rule as the animal's page: a carer records this only for their own animals.
    if ('deecaNotifiedAt' in data && role === 'CARER_ALL' && animal.carerId !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    // Otherwise they could give themselves the animal first and then change the date.
    const carerChanging = 'carerId' in data && (data.carerId || null) !== animal.carerId
    if (carerChanging && role === 'CARER_ALL' && animal.carerId !== userId) {
      return NextResponse.json({ error: "Only a coordinator or the animal's own carer can change its carer." }, { status: 403 })
    }
    // An unchanged carer isn't saved again, or it could undo a handover made meanwhile.
    if (!carerChanging) delete data.carerId
    if (data.dateFound != null && (typeof data.dateFound !== 'string' || isNaN(Date.parse(data.dateFound)))) {
      return NextResponse.json({ error: 'Enter the date the animal was found.' }, { status: 422 })
    }
    if (data.deecaNotifiedAt) {
      const notifiedAt = parseRealDate(data.deecaNotifiedAt)
      if (!notifiedAt) return NextResponse.json({ error: 'Enter the date DEECA was notified.' }, { status: 422 })
      data.deecaNotifiedAt = notifiedAt
    } else if ('deecaNotifiedAt' in data) {
      data.deecaNotifiedAt = null
    }
    // Check the dates as they will be saved, whichever of the two is changing.
    const notifiedAt = ('deecaNotifiedAt' in data ? data.deecaNotifiedAt : animal.deecaNotifiedAt) as Date | null
    if (notifiedAt && ('deecaNotifiedAt' in data || data.dateFound)) {
      const problem = deecaNotifiedProblem(notifiedAt, data.dateFound || animal.dateFound)
      if (problem) return NextResponse.json({ error: problem }, { status: 422 })
    }

    // Compliance guardrails: validate status transitions
    if (data.status && data.status !== animal.status) {
      const { validateStatusTransition } = await import('@/lib/compliance-guardrails')
      const result = await validateStatusTransition(id, orgId, data.status as AnimalStatus)
      if (!result.allowed) {
        // Allow admin override if explicitly requested
        if (!(data._overrideValidation && hasPermission(role, 'compliance:override_validation'))) {
          return NextResponse.json({ error: result.reason }, { status: 422 })
        }
        // Log the override
        logAudit({ userId, orgId, action: 'UPDATE', entity: 'Animal', entityId: id, metadata: { overrideReason: result.reason, newStatus: data.status } })
      }
    }

    // Remove internal flags before saving
    delete data._overrideValidation
    delete data._autoGenerateOrgAnimalId

    // A blank ID box on edit keeps the existing number rather than erasing it.
    if ('orgAnimalId' in data && !String(data.orgAnimalId ?? '').trim()) {
      delete data.orgAnimalId
    }

    // Validate orgAnimalId uniqueness within org if it changed
    if (data.orgAnimalId && data.orgAnimalId !== animal.orgAnimalId) {
      const existing = await prisma.animal.findFirst({
        where: {
          clerkOrganizationId: orgId,
          orgAnimalId: data.orgAnimalId as string,
          id: { not: id },
        },
      })
      if (existing) {
        return NextResponse.json(
          { error: `Animal ID "${data.orgAnimalId}" is already in use by another animal in this organisation.` },
          { status: 422 }
        )
      }
    }

    // The checks above relied on these, so only save if nobody else has
    // changed them since.
    const checked = 'deecaNotifiedAt' in data || data.dateFound || carerChanging
      ? { dateFound: animal.dateFound, deecaNotifiedAt: animal.deecaNotifiedAt, carerId: animal.carerId }
      : undefined
    const updated = await updateAnimal(id, data, orgId, checked)
    logAudit({ userId, orgId, action: 'UPDATE', entity: 'Animal', entityId: id, metadata: { fields: Object.keys(data) } })
    return { data: updated }
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return NextResponse.json(
        { error: `Animal ID "${data.orgAnimalId}" is already in use by another animal in this organisation.` },
        { status: 422 }
      )
    }
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
      return NextResponse.json(
        { error: 'Someone else has just changed this animal. Refresh the page and try again.' },
        { status: 409 }
      )
    }
    if (e instanceof Error && e.message === 'Carer is not a member of this organisation') {
      return NextResponse.json({ error: e.message }, { status: 422 })
    }
    console.error('Error updating animal:', e)
    return NextResponse.json({ error: 'Failed to update animal' }, { status: 500 })
  }
})

export const DELETE = route(deleteAnimalContract, async ({ params }) => {
  const { userId, orgId } = await auth()
  if (!userId || !orgId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = params

  try {
    // Only ADMIN can delete animals
    const role = await getUserRole(userId, orgId)
    if (!hasPermission(role, 'animal:delete')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    await deleteAnimal(id, orgId)
    logAudit({ userId, orgId, action: 'DELETE', entity: 'Animal', entityId: id })
    return { data: { ok: true } }
  } catch (e) {
    const message = e instanceof Error ? e.message : ''
    if (message === 'Animal not found') {
      return NextResponse.json({ error: 'Not Found' }, { status: 404 })
    }
    return NextResponse.json({ error: 'Failed to delete animal' }, { status: 500 })
  }
})
