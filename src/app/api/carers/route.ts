import { NextResponse } from 'next/server'
import { auth } from '@/lib/clerk-server'
import { getEnrichedCarers, getEligibleCarerIdsForSpecies } from '@/lib/carer-helpers'
import { route } from '@/lib/openapi/route'
import { getUserRole, hasPermission } from '@/lib/rbac'
import type { EnrichedCarer } from '@/lib/types'
import { listCarersContract } from './openapi'

export const GET = route(listCarersContract, async ({ query }) => {
  const { userId, orgId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!orgId) return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
  try {
    let carers = await getEnrichedCarers(orgId)
    if (query.assignable === 'true') carers = carers.filter(c => c.hasProfile)
    if (query.species) {
      const eligibleIds = await getEligibleCarerIdsForSpecies(orgId, query.species)
      if (eligibleIds) carers = carers.filter(c => eligibleIds.has(c.id))
    }
    // Carers need names for drop-downs and timelines, not each other's phone
    // numbers, home addresses, licence numbers or vaccination dates. Anyone
    // without carer:view_workload sees full details for themselves only.
    const role = await getUserRole(userId, orgId)
    if (!hasPermission(role, 'carer:view_workload')) {
      carers = carers.map((c) => (c.id === userId ? c : redactCarer(c)))
    }
    return { data: carers }
  } catch (error) {
    console.error('Error fetching enriched carers:', error)
    return NextResponse.json({ error: 'Failed to fetch carers' }, { status: 500 })
  }
})

function redactCarer(c: EnrichedCarer): EnrichedCarer {
  // Names-only view of another carer: what drop-downs, rosters and record
  // timelines need. Every personal field is blanked to a neutral value (not
  // spread from the profile), so nothing about contact, address, licence,
  // health, living at the shelter, membership or training leaks. The full
  // shape is kept so screens that read these fields don't break.
  return {
    id: c.id,
    name: c.name,
    imageUrl: c.imageUrl,
    active: c.active,
    hasProfile: c.hasProfile,
    specialties: c.specialties,
    email: '',
    phone: null,
    licenseNumber: null,
    licenseExpiry: null,
    jurisdiction: null,
    notes: null,
    ablvVaccinationDate: null,
    ablvTitreDate: null,
    ablvTitreValue: null,
    ablvTitreUnit: null,
    atShelterAddress: false,
    streetAddress: null,
    suburb: null,
    state: null,
    postcode: null,
    executivePosition: null,
    speciesCoordinatorFor: null,
    rehabilitatesKoala: false,
    rehabilitatesFlyingFox: false,
    rehabilitatesBirdOfPrey: false,
    rehabilitatesVenomousSnake: false,
    rehabilitatesMarineReptile: false,
    memberSince: null,
    trainingLevel: null,
    memberId: null,
    trainings: [],
  }
}
