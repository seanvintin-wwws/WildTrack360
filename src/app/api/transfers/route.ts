import { NextResponse } from 'next/server'
import { auth } from '@/lib/clerk-server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { canAccessAnimal, getAuthorisedSpecies, getUserRole, hasPermission } from '@/lib/rbac'
import { logAudit } from '@/lib/audit'
import { validateTransferRecord } from '@/lib/compliance-guardrails'
import { animalUpdateForTransfer, newAnimalStatusForTransfer, vicTransferProblem, type TransferType } from '@/lib/transfer-effects'
import { lookUpJurisdiction } from '@/lib/server-config'
import { route } from '@/lib/openapi/route'
import { listTransfersContract, createTransferContract } from './openapi'

const VALID_TRANSFER_TYPES: readonly TransferType[] = [
  'INTERNAL_CARER',
  'INTER_ORGANISATION',
  'VET_TRANSFER',
  'PERMANENT_CARE_PLACEMENT',
  'RELEASE_TRANSFER',
] as const

function parseTransferType(raw: unknown): TransferType | null {
  if (raw == null || raw === '') return 'INTERNAL_CARER'
  return VALID_TRANSFER_TYPES.includes(raw as TransferType) ? (raw as TransferType) : null
}

export const GET = route(listTransfersContract, async ({ query }) => {
  const { userId, orgId } = await auth()
  if (!userId || !orgId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  // Transfers hold the receiving person's contact details.
  if (!hasPermission(await getUserRole(userId, orgId), 'compliance:manage_transfers'))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  try {
    const where: Prisma.AnimalTransferWhereInput = { clerkOrganizationId: orgId }
    if (query.animalId) where.animalId = query.animalId
    // Same animals as canAccessAnimal: null means every species.
    const species = await getAuthorisedSpecies(userId, orgId)
    if (species) {
      where.animal = {
        OR: [{ carerId: userId }, ...species.map((s) => ({ species: { equals: s, mode: 'insensitive' as const } }))],
      }
    }
    const transfers = await prisma.animalTransfer.findMany({
      where,
      include: { animal: { select: { id: true, name: true, species: true } } },
      orderBy: { transferDate: 'desc' },
    })
    return { data: transfers }
  } catch {
    return NextResponse.json({ error: 'Failed to fetch transfers' }, { status: 500 })
  }
})

export const POST = route(createTransferContract, async ({ body }) => {
  const { userId, orgId } = await auth()
  if (!userId || !orgId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const role = await getUserRole(userId, orgId)
  if (!hasPermission(role, 'compliance:manage_transfers'))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const parsedTransferDate = new Date(body.transferDate)
  if (isNaN(parsedTransferDate.getTime()))
    return NextResponse.json({ error: 'transferDate is not a valid date' }, { status: 400 })

  const animal = await prisma.animal.findFirst({ where: { id: body.animalId, clerkOrganizationId: orgId } })
  if (!animal) return NextResponse.json({ error: 'Animal not found' }, { status: 404 })
  // A transfer changes the animal, so it needs the same access as editing it.
  if (!(await canAccessAnimal(userId, orgId, animal)))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  if (animal.status === 'PERMANENT_CARE')
    return NextResponse.json({ error: 'This animal is in NPWS-approved permanent care and cannot be transferred. Any change to placement must go through a new NPWS approval process.' }, { status: 422 })

  const transferType = parseTransferType(body.transferType)
  if (!transferType)
    return NextResponse.json({ error: `transferType must be one of: ${VALID_TRANSFER_TYPES.join(', ')}` }, { status: 400 })

  const validation = validateTransferRecord({
    transferType,
    transferAuthorizedBy: body.transferAuthorizedBy ?? undefined,
    reasonForTransfer: body.reasonForTransfer,
    receivingEntity: body.receivingEntity,
    receivingLicense: body.receivingLicense ?? undefined,
  })
  if (!validation.allowed) return NextResponse.json({ error: validation.reason }, { status: 422 })

  const vicFateCode = body.vicFateCode?.trim()
  let isVic = false
  try {
    // A handover inside the shelter has no state rules, so it doesn't need the lookup.
    if (vicFateCode || transferType !== 'INTERNAL_CARER') isVic = (await lookUpJurisdiction(orgId)) === 'VIC'
  } catch (e) {
    console.error('Could not look up the shelter state for a transfer:', e)
    return NextResponse.json({ error: "We couldn't check which state your shelter is in, so nothing was saved. Please try again." }, { status: 503 })
  }
  if (vicFateCode && !isVic)
    return NextResponse.json({ error: 'DEECA fate codes are only for Victorian shelters. If yours is one, please try again.' }, { status: 422 })
  // DEECA's record sheet needs these whenever an animal leaves a Victorian shelter.
  const vic = isVic && (vicFateCode || transferType !== 'INTERNAL_CARER')
    ? { fateCode: vicFateCode ?? '', suburb: body.receivingSuburb?.trim() ?? '', postcode: body.receivingPostcode?.trim() ?? '' }
    : null
  if (vic) {
    // Otherwise a repeat would overwrite the fate and place already on the record sheet.
    if (['TRANSFERRED', 'RELEASED', 'DECEASED'].includes(animal.status))
      return NextResponse.json({ error: 'This animal has already left care, so another transfer cannot be recorded.' }, { status: 422 })
    const problem = vicTransferProblem({ transferType, transferDate: parsedTransferDate, dateFound: animal.dateFound, vic })
    if (problem) return NextResponse.json({ error: problem }, { status: 422 })
  }

  const toCarerIdTrimmed =
    typeof body.toCarerId === 'string' && body.toCarerId.trim().length > 0
      ? body.toCarerId.trim()
      : null

  if (transferType === 'INTERNAL_CARER') {
    if (!toCarerIdTrimmed)
      return NextResponse.json({ error: 'toCarerId is required for INTERNAL_CARER transfers.' }, { status: 422 })
    const toCarer = await prisma.carerProfile.findFirst({ where: { id: toCarerIdTrimmed, clerkOrganizationId: orgId }, select: { id: true } })
    if (!toCarer)
      return NextResponse.json({ error: 'toCarerId must reference a carer in this organisation.' }, { status: 422 })
  }

  if (transferType === 'PERMANENT_CARE_PLACEMENT') {
    const approvedApp = await prisma.permanentCareApplication.findFirst({ where: { animalId: body.animalId, clerkOrganizationId: orgId, status: 'APPROVED' } })
    if (!approvedApp)
      return NextResponse.json({ error: 'Permanent care placement requires an approved permanent care application' }, { status: 422 })
  }

  const newStatus = newAnimalStatusForTransfer(transferType, animal.status)
  const animalPatch: Prisma.AnimalUpdateInput = animalUpdateForTransfer({
    transferType,
    newStatus,
    toCarerId: toCarerIdTrimmed,
    transferDate: parsedTransferDate,
    reasonForTransfer: body.reasonForTransfer,
    vic,
  })

  try {
    const [transfer, updatedAnimal] = await prisma.$transaction([
      prisma.animalTransfer.create({
        data: {
          animalId: body.animalId,
          transferDate: parsedTransferDate,
          transferType,
          reasonForTransfer: body.reasonForTransfer,
          fromCarerId: body.fromCarerId ?? null,
          toCarerId: toCarerIdTrimmed,
          receivingEntity: body.receivingEntity,
          receivingEntityType: body.receivingEntityType ?? null,
          receivingLicense: body.receivingLicense ?? null,
          receivingContactName: body.receivingContactName ?? null,
          receivingContactPhone: body.receivingContactPhone ?? null,
          receivingContactEmail: body.receivingContactEmail ?? null,
          receivingOrgAnimalId: body.receivingOrgAnimalId ?? null,
          receivingAuthorityType: body.receivingAuthorityType ?? null,
          authorityEvidenceUrl: body.authorityEvidenceUrl ?? null,
          receivingAddress: body.receivingAddress ?? null,
          receivingSuburb: body.receivingSuburb ?? null,
          receivingState: body.receivingState ?? null,
          receivingPostcode: body.receivingPostcode ?? null,
          transferAuthorizedBy: body.transferAuthorizedBy ?? null,
          transferNotes: body.transferNotes ?? null,
          documents: body.documents != null ? (body.documents as Prisma.InputJsonValue) : Prisma.DbNull,
          clerkUserId: userId,
          clerkOrganizationId: orgId,
        },
      }),
      // Only if nobody has changed what was checked above. Otherwise neither is saved.
      prisma.animal.update({
        where: {
          id: body.animalId,
          clerkOrganizationId: orgId,
          carerId: animal.carerId,
          species: animal.species,
          status: animal.status,
          dateFound: animal.dateFound,
        },
        data: animalPatch,
      }),
    ])
    logAudit({ userId, orgId, action: 'CREATE', entity: 'AnimalTransfer', entityId: transfer.id, metadata: { animalId: body.animalId, transferType, newAnimalStatus: newStatus } })
    return { data: { transfer, updatedAnimal }, status: 201 as const }
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
      return NextResponse.json(
        { error: 'Someone else has just changed this animal. Refresh the page and try again.' },
        { status: 409 }
      )
    }
    return NextResponse.json({ error: 'Failed to create transfer' }, { status: 500 })
  }
})
