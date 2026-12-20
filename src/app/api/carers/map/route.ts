import { getUserRole, hasPermission } from '@/lib/rbac'
import { NextResponse } from 'next/server'
import { auth } from '@/lib/clerk-server'
import { getEnrichedCarers } from '@/lib/carer-helpers'
import { prisma } from '@/lib/prisma'
import { route } from '@/lib/openapi/route'
import { carerMapContract } from '../openapi'
import { searchAddress, NOMINATIM_USER_AGENT } from '@/lib/geocode'

// Carer addresses rarely change, so remember each lookup. OpenStreetMap's free
// address service allows at most 1 request a second, so new lookups are spaced out.
const geocodeMemo = new Map<string, { lat: number; lng: number } | null>()
let lastLookupAt = 0

// One lookup at a time for this server, even when several people open the map
// together: each waits its turn, then checks the memo again before asking.
let lookupQueue: Promise<unknown> = Promise.resolve()

function geocodeCached(address: string): Promise<{ lat: number; lng: number } | null> {
  const key = address.trim().toLowerCase()
  if (geocodeMemo.has(key)) return Promise.resolve(geocodeMemo.get(key)!)
  const run = lookupQueue.then(() => lookupNow(address, key))
  lookupQueue = run.catch(() => undefined)
  return run
}

async function lookupNow(address: string, key: string): Promise<{ lat: number; lng: number } | null> {
  if (geocodeMemo.has(key)) return geocodeMemo.get(key)!
  const wait = lastLookupAt + 1100 - Date.now()
  if (wait > 0) await new Promise(r => setTimeout(r, wait))
  lastLookupAt = Date.now()
  try {
    const [hit] = await searchAddress(address, {
      limit: 1,
      headers: { 'User-Agent': NOMINATIM_USER_AGENT },
      // Shared cache across server instances for 30 days.
      init: { next: { revalidate: 60 * 60 * 24 * 30 } } as RequestInit,
    })
    const point = hit ? { lat: hit.lat, lng: hit.lng } : null
    geocodeMemo.set(key, point)
    return point
  } catch {
    return null // try again next time
  }
}

export type { CarerMapEntry } from '../openapi'

export const GET = route(carerMapContract, async () => {
  const { userId, orgId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!orgId) return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
  // Home addresses and phone numbers: coordinators and admins only, the same
  // people who can open the map page under /compliance.
  if (!hasPermission(await getUserRole(userId, orgId), 'carer:view_workload')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const carers = await getEnrichedCarers(orgId)
    const animalCounts = await prisma.animal.groupBy({
      by: ['carerId'],
      where: { clerkOrganizationId: orgId, carerId: { not: null }, status: { in: ['ADMITTED', 'IN_CARE'] } },
      _count: { _all: true },
    })
    const countMap = new Map(animalCounts.map(a => [a.carerId!, a._count._all]))
    const carersWithAddress = carers.filter(c => c.suburb || c.postcode || c.streetAddress)
    const results = []

    for (const carer of carersWithAddress) {
      const address = [carer.streetAddress, carer.suburb, carer.state, carer.postcode].filter(Boolean).join(', ') + ', Australia'
      const point = await geocodeCached(address)
      if (!point) continue
      results.push({ id: carer.id, name: carer.name, phone: carer.phone, email: carer.email,
        specialties: carer.specialties, suburb: carer.suburb, state: carer.state,
        postcode: carer.postcode, streetAddress: carer.streetAddress,
        activeAnimalCount: countMap.get(carer.id) || 0, lat: point.lat, lng: point.lng })
    }

    return { data: results }
  } catch (error) {
    console.error('Error fetching carer map data:', error)
    return NextResponse.json({ error: 'Failed to fetch carer map data' }, { status: 500 })
  }
})
