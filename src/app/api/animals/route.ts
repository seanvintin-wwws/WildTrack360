import { NextResponse } from 'next/server'
import { createAnimal } from '@/lib/database'
import { auth } from '@/lib/clerk-server'
import { prisma } from '@/lib/prisma'
import { Prisma } from '@prisma/client'
import { getUserRole, getAuthorisedSpecies, hasPermission } from '@/lib/rbac'
import { logAudit } from '@/lib/audit'
import { commitAnimalId } from '@/lib/animalId/generate'
import { route } from '@/lib/openapi/route'
import { forearmInUse } from '@/lib/forearm'
import { sydneyDate } from '@/lib/feed-alerts'
import { listAnimalsContract, createAnimalContract } from './openapi'

export const GET = route(listAnimalsContract, async ({ request }) => {
	const { userId, orgId: activeOrgId } = await auth()
	if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

	const { searchParams } = new URL(request.url)
	const requestedOrgId = searchParams.get('orgId') || activeOrgId || undefined

	try {
		if (!requestedOrgId) return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
		if (activeOrgId && requestedOrgId !== activeOrgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

		const role = await getUserRole(userId, requestedOrgId)

		// ADMIN / COORDINATOR_ALL / CARER_ALL: sees all animals in the org
		if (role === 'ADMIN' || role === 'COORDINATOR_ALL' || role === 'CARER_ALL') {
			const animals = await prisma.animal.findMany({
				where: { clerkOrganizationId: requestedOrgId },
				include: { carer: true, records: true, photos: true },
				orderBy: { dateFound: 'desc' },
			})
			return { data: animals }
		}

		// COORDINATOR: sees animals in assigned species groups plus animals assigned to them
		if (role === 'COORDINATOR') {
			const authorisedSpecies = await getAuthorisedSpecies(userId, requestedOrgId)
			const animals = await prisma.animal.findMany({
				where: {
					clerkOrganizationId: requestedOrgId,
					OR: [
						...(authorisedSpecies && authorisedSpecies.length > 0
							? [{ species: { in: authorisedSpecies } }]
							: []),
						{ carerId: userId },
					],
				},
				include: { carer: true, records: true, photos: true },
				orderBy: { dateFound: 'desc' },
			})
			return { data: animals }
		}

		// CARER: sees only animals assigned to them
		const animals = await prisma.animal.findMany({
			where: {
				clerkOrganizationId: requestedOrgId,
				carerId: userId,
			},
			include: { carer: true, records: true, photos: true },
			orderBy: { dateFound: 'desc' },
		})
		return { data: animals }
	} catch (err) {
		const message = err instanceof Error ? err.message : ''
		if (message === 'Forbidden') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
		if (message === 'Organization ID is required') return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
		console.error('Error fetching animals:', err)
		return NextResponse.json({ error: 'Failed to fetch animals' }, { status: 500 })
	}
})

export const POST = route(createAnimalContract, async ({ body }) => {
	const { userId, orgId: activeOrgId } = await auth()
	if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

	// body is the validated, passthrough request payload (mutable copy).
	const data = { ...(body as Record<string, unknown>) }
	// The organisation comes from the signed-in session only: Clerk's active
	// organisation proves membership. Taking it from the request let someone
	// with no active organisation write into an organisation they don't belong
	// to, now that the fallback CARER role can create.
	const requestedOrgId = activeOrgId || undefined

	try {
		if (!requestedOrgId) return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
		if (data.clerkOrganizationId && data.clerkOrganizationId !== requestedOrgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

		// Only ADMIN and COORDINATOR can create animals
		const role = await getUserRole(userId, requestedOrgId)
		if (!hasPermission(role, 'animal:create')) {
			return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
		}

		// A carer adding an animal is taking it into their own care: it is
		// always assigned to them, whatever the form sent.
		if (role === 'CARER' || role === 'CARER_ALL') {
			data.carerId = userId
			// Admitting an animal, not closing its case: released, transferred,
			// permanent care and so on go through their own checks later.
			if (data.status && !['ADMITTED', 'IN_CARE'].includes(data.status as string)) {
				return NextResponse.json({ error: 'A new animal can only be added as Admitted or In care' }, { status: 422 })
			}
		}

		// Recorded later on the animal's page, where the date is checked.
		delete data.deecaNotifiedAt

		const autoGenerate = data._autoGenerateOrgAnimalId === true
		delete data._autoGenerateOrgAnimalId

		const intake = body.intakeMeasurement
		delete data.intakeMeasurement
		const today = sydneyDate(new Date())
		if (intake && intake.measuredOn > today) {
			return NextResponse.json({ error: 'The measuring date cannot be in the future' }, { status: 400 })
		}
		// Saved with the animal or not at all, so a measurement is never lost quietly.
		const saveIntake = async (tx: Prisma.TransactionClient, animalId: string) => {
			if (!intake) return null
			return tx.growthMeasurement.create({
				data: {
					animalId,
					date: intake.measuredOn === today ? new Date() : new Date(`${intake.measuredOn}T02:00:00Z`),
					weightGrams: intake.weightGrams ?? null,
					armLengthMm: forearmInUse(intake),
					leftForearmMm: intake.leftForearmMm ?? null,
					rightForearmMm: intake.rightForearmMm ?? null,
					clerkUserId: userId,
					clerkOrganizationId: requestedOrgId,
				},
				select: { id: true },
			})
		}
		const auditIntake = (measurement: { id: string } | null, animalId: string) => {
			if (!measurement) return
			logAudit({ userId, orgId: requestedOrgId, action: 'CREATE', entity: 'GrowthMeasurement', entityId: measurement.id, metadata: { animalId, via: 'intake' } })
		}

		if (autoGenerate) {
			// Use a transaction to atomically claim a sequence number and create the animal
			const { created, measurement } = await prisma.$transaction(async (tx) => {
				const generatedId = await commitAnimalId(
					tx,
					requestedOrgId,
					(data.dateFound as string) || new Date().toISOString(),
					data.species as string
				)
				data.orgAnimalId = generatedId
				const created = await createAnimal({ ...data, clerkUserId: userId, clerkOrganizationId: requestedOrgId }, tx)
				return { created, measurement: await saveIntake(tx, created.id) }
			})
			auditIntake(measurement, created.id)
			logAudit({ userId, orgId: requestedOrgId, action: 'CREATE', entity: 'Animal', entityId: created.id, metadata: { name: created.name, species: created.species, orgAnimalId: created.orgAnimalId } })
			return { data: created, status: 201 }
		}

		const animalData = { ...data, clerkUserId: userId, clerkOrganizationId: requestedOrgId }
		const { created, measurement } = intake
			? await prisma.$transaction(async (tx) => {
					const created = await createAnimal(animalData, tx)
					return { created, measurement: await saveIntake(tx, created.id) }
				})
			: { created: await createAnimal(animalData), measurement: null }
		auditIntake(measurement, created.id)
		logAudit({ userId, orgId: requestedOrgId, action: 'CREATE', entity: 'Animal', entityId: created.id, metadata: { name: created.name, species: created.species, orgAnimalId: created.orgAnimalId } })
		return { data: created, status: 201 }
	} catch (err) {
		// Catch unique constraint violation on orgAnimalId
		if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
			return NextResponse.json(
				{ error: `Animal ID "${data.orgAnimalId}" is already in use by another animal in this organisation.` },
				{ status: 422 }
			)
		}
		const message = err instanceof Error ? err.message : ''
		if (message === 'Forbidden') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
		if (message === 'Organization ID is required') return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
		if (message === 'Carer is not a member of this organisation') return NextResponse.json({ error: message }, { status: 422 })
		console.error('Error creating animal:', err)
		return NextResponse.json({ error: 'Failed to create animal' }, { status: 500 })
	}
})
