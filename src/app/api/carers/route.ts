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
  return {
    ...c,
    email: '',
    phone: null,
    licenseNumber: null,
    licenseExpiry: null,
    notes: null,
    ablvVaccinationDate: null,
    ablvTitreDate: null,
    ablvTitreValue: null,
    ablvTitreUnit: null,
    streetAddress: null,
    suburb: null,
    state: null,
    postcode: null,
    memberId: null,
    trainings: [],
  }
}
