import { NextResponse } from 'next/server'
import { auth } from '@/lib/clerk-server'
import { prisma } from '@/lib/prisma'
import { canAccessAnimal, getUserRole, hasPermission } from '@/lib/rbac'
import { logAudit } from '@/lib/audit'
import { route } from '@/lib/openapi/route'
import { canRecordFor } from '@/lib/weigh-in-server'
import { forearmCorrection } from '@/lib/forearm'
import { deleteGrowthContract, updateGrowthContract } from './openapi'

export const DELETE = route(deleteGrowthContract, async ({ params }) => {
  const { userId, orgId } = await auth()
  if (!userId || !orgId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id, measurementId } = params

  try {
    // First verify access to the animal (same checks as GET/POST)
    const animal = await prisma.animal.findFirst({
      where: { id, clerkOrganizationId: orgId },
    })
    if (!animal) return NextResponse.json({ error: 'Animal not found' }, { status: 404 })

    const role = await getUserRole(userId, orgId)
    if (role === 'CARER' && animal.carerId !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    if (role === 'COORDINATOR') {
      const allowed = await canAccessAnimal(userId, orgId, animal)
      if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Now verify the measurement exists
    const measurement = await prisma.growthMeasurement.findFirst({
      where: { id: measurementId, animalId: id, clerkOrganizationId: orgId },
    })
    if (!measurement) {
      return NextResponse.json({ error: 'Measurement not found' }, { status: 404 })
    }

    // Within the authorized scope, only the creator or someone with edit_any can delete
    if (measurement.clerkUserId !== userId && !hasPermission(role, 'animal:edit_any')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    await prisma.growthMeasurement.delete({ where: { id: measurementId } })

    logAudit({
      userId,
      orgId,
      action: 'DELETE',
      entity: 'GrowthMeasurement',
      entityId: measurementId,
      metadata: { animalId: id },
    })

    return { data: { success: true } }
  } catch (error) {
    console.error('Error deleting growth measurement:', error)
    return NextResponse.json({ error: 'Failed to delete measurement' }, { status: 500 })
  }
})

const MEASUREMENTS = [
  'weightGrams', 'headLengthMm', 'earLengthMm', 'armLengthMm', 'legLengthMm',
  'footLengthMm', 'tailLengthMm', 'bodyLengthMm', 'wingLengthMm',
] as const

/**
 * Correct a weigh-in. The old and new values both go in the audit log, so a
 * correction never hides what was first recorded.
 */
export const PATCH = route(updateGrowthContract, async ({ params, body }) => {
  const { userId, orgId } = await auth()
  if (!userId || !orgId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id, measurementId } = params

  if (body.date && new Date(body.date).getTime() > Date.now() + 10 * 60 * 1000) {
    return NextResponse.json({ error: 'The date cannot be in the future' }, { status: 400 })
  }

  try {
    const animal = await prisma.animal.findFirst({ where: { id, clerkOrganizationId: orgId } })
    if (!animal) return NextResponse.json({ error: 'Animal not found' }, { status: 404 })
    const role = await getUserRole(userId, orgId)
    if (!(await canRecordFor({ userId, orgId, role }, animal))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const before = await prisma.growthMeasurement.findFirst({
      where: { id: measurementId, animalId: id, clerkOrganizationId: orgId },
    })
    if (!before) return NextResponse.json({ error: 'Measurement not found' }, { status: 404 })
    // Same rule as deleting: your own entries, or anyone's if you can edit any animal.
    if (before.clerkUserId !== userId && !hasPermission(role, 'animal:edit_any')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const data = {
      ...(body.date !== undefined && { date: new Date(body.date) }),
      ...(body.weightGrams !== undefined && { weightGrams: body.weightGrams }),
      ...forearmCorrection(before, body),
      ...(body.notes !== undefined && { notes: body.notes?.trim() || null }),
    }
    const after = { ...before, ...data }
    if (MEASUREMENTS.every((f) => after[f] == null)) {
      return NextResponse.json(
        { error: 'Keep at least one measurement, or delete the entry' },
        { status: 400 }
      )
    }

    const updated = await prisma.growthMeasurement.update({ where: { id: measurementId }, data })
    const pick = (m: typeof before) => ({
      date: m.date.toISOString(),
      weightGrams: m.weightGrams,
      armLengthMm: m.armLengthMm,
      leftForearmMm: m.leftForearmMm,
      rightForearmMm: m.rightForearmMm,
      notes: m.notes,
    })
    logAudit({
      userId,
      orgId,
      action: 'UPDATE',
      entity: 'GrowthMeasurement',
      entityId: measurementId,
      metadata: { animalId: id, before: pick(before), after: pick(updated) },
    })
    return { data: updated }
  } catch (error) {
    console.error('Error updating growth measurement:', error)
    return NextResponse.json({ error: 'Failed to update measurement' }, { status: 500 })
  }
})
