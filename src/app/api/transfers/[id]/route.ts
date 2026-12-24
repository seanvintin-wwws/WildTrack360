import { NextResponse } from 'next/server'
import { auth } from '@/lib/clerk-server'
import { prisma } from '@/lib/prisma'
import { canAccessAnimal, getUserRole, hasPermission } from '@/lib/rbac'
import { logAudit } from '@/lib/audit'
import { route } from '@/lib/openapi/route'
import { getTransferContract, updateTransferContract, deleteTransferContract } from '../openapi'

/** The transfer, if it is this organisation's and this person may work with its animal. */
async function findTransfer(id: string, userId: string, orgId: string) {
  const transfer = await prisma.animalTransfer.findFirst({
    where: { id, clerkOrganizationId: orgId },
    include: { animal: { select: { id: true, name: true, species: true, carerId: true } } },
  })
  if (!transfer) return { error: NextResponse.json({ error: 'Not found' }, { status: 404 }) }
  if (!(await canAccessAnimal(userId, orgId, transfer.animal)))
    return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  return { transfer }
}

export const GET = route(getTransferContract, async ({ params }) => {
  const { id } = params
  const { userId, orgId } = await auth()
  if (!userId || !orgId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  // Transfers hold the receiving person's contact details.
  if (!hasPermission(await getUserRole(userId, orgId), 'compliance:manage_transfers'))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  try {
    const found = await findTransfer(id, userId, orgId)
    if (found.error) return found.error
    return { data: found.transfer }
  } catch {
    return NextResponse.json({ error: 'Failed to fetch transfer' }, { status: 500 })
  }
})

export const PATCH = route(updateTransferContract, async ({ params, body }) => {
  const { id } = params
  const { userId, orgId } = await auth()
  if (!userId || !orgId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const role = await getUserRole(userId, orgId)
  if (!hasPermission(role, 'compliance:manage_transfers'))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  try {
    const found = await findTransfer(id, userId, orgId)
    if (found.error) return found.error
    const b = body as Record<string, unknown>
    const safeFields: Record<string, unknown> = {}
    const allowedFields = [
      'transferDate', 'transferType', 'reasonForTransfer', 'fromCarerId', 'toCarerId',
      'receivingEntity', 'receivingEntityType', 'receivingLicense',
      'receivingContactName', 'receivingContactPhone', 'receivingContactEmail',
      'receivingOrgAnimalId', 'receivingAuthorityType', 'authorityEvidenceUrl',
      'receivingAddress', 'receivingSuburb', 'receivingState', 'receivingPostcode',
      'transferAuthorizedBy', 'verifiedByUserId', 'verifiedAt', 'transferNotes', 'documents',
    ]
    for (const field of allowedFields) {
      if (field in b) {
        safeFields[field] = (field === 'transferDate' || field === 'verifiedAt')
          ? (b[field] ? new Date(b[field] as string) : null)
          : b[field]
      }
    }
    const updated = await prisma.animalTransfer.update({ where: { id }, data: safeFields })
    logAudit({ userId, orgId, action: 'UPDATE', entity: 'AnimalTransfer', entityId: id, metadata: { fields: Object.keys(safeFields) } })
    return { data: updated }
  } catch {
    return NextResponse.json({ error: 'Failed to update transfer' }, { status: 500 })
  }
})

export const DELETE = route(deleteTransferContract, async ({ params }) => {
  const { id } = params
  const { userId, orgId } = await auth()
  if (!userId || !orgId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const role = await getUserRole(userId, orgId)
  if (!hasPermission(role, 'compliance:manage_transfers'))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  try {
    const found = await findTransfer(id, userId, orgId)
    if (found.error) return found.error
    await prisma.animalTransfer.delete({ where: { id } })
    logAudit({ userId, orgId, action: 'DELETE', entity: 'AnimalTransfer', entityId: id, metadata: { animalId: found.transfer.animalId } })
    return { data: { ok: true } }
  } catch {
    return NextResponse.json({ error: 'Failed to delete transfer' }, { status: 500 })
  }
})
