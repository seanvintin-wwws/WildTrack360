"use client"

import React, { useState, useMemo, useEffect } from 'react'
import { OsmMap, type OsmMarker, type OsmPolyline } from '@/components/osm/osm-map'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { MapPin, Phone, Mail, Users, Expand, Search, X, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import Link from 'next/link'
import { useUserLocation } from '@/hooks/use-user-location'
import type { CarerMapEntry } from '@/app/api/carers/map/route'
import type { ReportMapEntry } from '@/app/api/reports/map/route'
import { getUserFriendlyErrorMessage } from '@/lib/user-friendly-error'

interface CarerMapProps {
  initialSpeciesFilter?: string
  onSelectCarer?: (carer: CarerMapEntry) => void
}

const DEFAULT_ZOOM = 10

export default function CarerMap({ initialSpeciesFilter, onSelectCarer }: CarerMapProps) {
  const { location: userLocation } = useUserLocation()
  const [carers, setCarers] = useState<CarerMapEntry[]>([])
  const [reports, setReports] = useState<ReportMapEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedReport, setSelectedReport] = useState<ReportMapEntry | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Filters
  const [specialtyFilter, setSpecialtyFilter] = useState(initialSpeciesFilter || 'all')
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    async function fetchMapData() {
      try {
        const [carersRes, reportsRes] = await Promise.all([
          fetch('/api/carers/map'),
          fetch('/api/reports/map'),
        ])
        if (!carersRes.ok) throw new Error('Failed to fetch carer locations')
        const carersData: CarerMapEntry[] = await carersRes.json()
        setCarers(carersData)
        if (reportsRes.ok) {
          const reportsData: ReportMapEntry[] = await reportsRes.json()
          setReports(reportsData)
        }
      } catch (err) {
        setError(
          getUserFriendlyErrorMessage(
            err,
            "We couldn't load the map. Please refresh and try again."
          )
        )
      } finally {
        setLoading(false)
      }
    }
    fetchMapData()
  }, [])

  // Derive unique specialties for filter dropdown
  const allSpecialties = useMemo(() => {
    const set = new Set<string>()
    carers.forEach(c => c.specialties.forEach(s => set.add(s)))
    return Array.from(set).sort()
  }, [carers])

  // Derive unique suburbs for search
  const allSuburbs = useMemo(() => {
    const set = new Set<string>()
    carers.forEach(c => {
      if (c.suburb) set.add(c.suburb)
    })
    return Array.from(set).sort()
  }, [carers])

  // Apply filters
  const filteredCarers = useMemo(() => {
    return carers.filter(c => {
      // Specialty filter
      if (specialtyFilter !== 'all') {
        if (!c.specialties.some(s => s.toLowerCase() === specialtyFilter.toLowerCase())) {
          return false
        }
      }

      // Search query (name, suburb, postcode)
      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        const matchesName = c.name.toLowerCase().includes(q)
        const matchesSuburb = c.suburb?.toLowerCase().includes(q)
        const matchesPostcode = c.postcode?.includes(q)
        if (!matchesName && !matchesSuburb && !matchesPostcode) return false
      }

      return true
    })
  }, [carers, specialtyFilter, searchQuery])

  // Calculate map center from filtered carers, falling back to the user's
  // browser location when there are no carers to centre on.
  const mapCenter = useMemo(() => {
    if (filteredCarers.length === 0) return userLocation
    const avgLat = filteredCarers.reduce((sum, c) => sum + c.lat, 0) / filteredCarers.length
    const avgLng = filteredCarers.reduce((sum, c) => sum + c.lng, 0) / filteredCarers.length
    return { lat: avgLat, lng: avgLng }
  }, [filteredCarers, userLocation])

  const activeFilterCount = [
    specialtyFilter !== 'all' ? 1 : 0,
    searchQuery ? 1 : 0,
  ].reduce((a, b) => a + b, 0)

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <span className="ml-3 text-muted-foreground">Loading carer locations...</span>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-20 text-center">
          <p className="text-destructive">{error}</p>
        </CardContent>
      </Card>
    )
  }

  const carerPopup = (carer: CarerMapEntry) => (
          <div className="min-w-[220px] max-w-[300px] p-1">
            <h3 className="font-semibold text-base mb-2">{carer.name}</h3>

            {carer.phone && (
              <div className="flex items-center gap-2 text-sm mb-1">
                <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <a href={`tel:${carer.phone}`} className="text-blue-600 hover:underline">
                  {carer.phone}
                </a>
              </div>
            )}

            <div className="flex items-center gap-2 text-sm mb-1">
              <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="truncate">{carer.email}</span>
            </div>

            <div className="flex items-center gap-2 text-sm mb-2">
              <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span>
                {[carer.suburb, carer.state, carer.postcode]
                  .filter(Boolean)
                  .join(', ')}
              </span>
            </div>

            <div className="flex items-center gap-2 text-sm mb-2">
              <Users className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span>{carer.activeAnimalCount} animal{carer.activeAnimalCount !== 1 ? 's' : ''} in care</span>
            </div>

            {carer.specialties.length > 0 && (
              <div className="flex flex-wrap gap-1 mb-2">
                {carer.specialties.map((s, i) => (
                  <span
                    key={i}
                    className="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded"
                  >
                    {s}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-2 pt-2 border-t flex items-center gap-3">
              <Link
                href={`/compliance/carers/${carer.id}`}
                className="text-sm text-blue-600 hover:underline"
              >
                View full profile
              </Link>
              {onSelectCarer && (
                <button
                  type="button"
                  onClick={() => onSelectCarer(carer)}
                  className="text-sm font-medium text-white bg-green-600 hover:bg-green-700 px-3 py-1 rounded"
                >
                  Assign
                </button>
              )}
            </div>
          </div>
  )

  const reportPopup = (report: ReportMapEntry) => (
          <div className="min-w-[180px] max-w-[260px] p-1">
            <h3 className="font-semibold text-base mb-1">
              {report.species || 'Unknown species'}
            </h3>
            <div className="text-sm text-gray-600 mb-1">
              Reported by {report.callerName?.trim() || 'Unknown caller'}
            </div>
            {report.location && (
              <div className="text-sm text-gray-500 mb-1 truncate">
                {report.location}
              </div>
            )}
            <div className="text-xs text-gray-400">
              {new Date(report.dateTime).toLocaleDateString('en-AU', { timeZone: 'Australia/Melbourne',
                day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
              })}
            </div>
          </div>
  )

  const markers: OsmMarker[] = [
    ...filteredCarers.map(carer => ({
      id: `carer-${carer.id}`,
      lat: carer.lat,
      lng: carer.lng,
      color: 'green' as const,
      label: String(carer.activeAnimalCount),
      title: carer.name,
      popup: carerPopup(carer),
    })),
    ...reports.map(report => ({
      id: `report-${report.id}`,
      lat: report.lat,
      lng: report.lng,
      color: 'red' as const,
      label: '!',
      title: report.species || 'Animal report',
      popup: reportPopup(report),
      onClick: () => setSelectedReport(report),
      // Closing the info box also removes that report's distance lines.
      onPopupClose: () => setSelectedReport(current => (current?.id === report.id ? null : current)),
    })),
  ]

  // Distance lines from each carer to the selected report
  const polylines: OsmPolyline[] = selectedReport
    ? filteredCarers.map(carer => ({
        points: [
          { lat: carer.lat, lng: carer.lng },
          { lat: selectedReport.lat, lng: selectedReport.lng },
        ],
        color: '#6b7280',
        weight: 2,
      }))
    : []

  // A plain function, not a component, so picking a report doesn't rebuild the
  // map (which would close the report's info box straight away).
  const renderMap = (height: string) => (
    <OsmMap
      center={mapCenter}
      zoom={DEFAULT_ZOOM}
      height={height}
      markers={markers}
      polylines={polylines}
      fitToMarkers={filteredCarers.length > 0}
      ariaLabel="Map of carers and animal reports"
    />
  )

  return (
    <>
      <div className="space-y-4">
        {/* Filter controls */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name, suburb, or postcode..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                  >
                    <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                  </button>
                )}
              </div>

              <Select value={specialtyFilter} onValueChange={setSpecialtyFilter}>
                <SelectTrigger className="w-full sm:w-[200px]">
                  <SelectValue placeholder="Species specialty" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All specialties</SelectItem>
                  {allSpecialties.map(s => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

            </div>

            <div className="flex items-center justify-between mt-3">
              <p className="text-sm text-muted-foreground">
                Showing {filteredCarers.length} of {carers.length} carer{carers.length !== 1 ? 's' : ''}
                {reports.length > 0 && ` and ${reports.length} animal report${reports.length !== 1 ? 's' : ''}`} on map
              </p>
              {activeFilterCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSpecialtyFilter('all')
                    setSearchQuery('')
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Map */}
        <Card>
          <CardContent className="p-0">
            <div className="relative isolate h-[500px] sm:h-[600px]">
              {renderMap('100%')}

              <div className="absolute top-3 right-3 z-[500] flex gap-1">
                <Button
                  onClick={() => setIsFullscreen(true)}
                  size="sm"
                  variant="secondary"
                >
                  <Expand className="h-4 w-4" />
                </Button>
              </div>

              {/* Legend */}
              <div className="absolute bottom-6 left-3 z-[500] flex gap-2 flex-wrap pointer-events-none">
                <div className="flex items-center gap-1.5 bg-white/90 backdrop-blur px-3 py-1.5 rounded-md shadow-sm">
                  <div className="w-3 h-3 bg-green-600 rounded-full"></div>
                  <span className="text-sm">Carer location</span>
                </div>
                <div className="flex items-center gap-1.5 bg-white/90 backdrop-blur px-3 py-1.5 rounded-md shadow-sm">
                  <div className="w-3 h-3 bg-red-600 rounded-full"></div>
                  <span className="text-sm">Animal report</span>
                </div>
                <div className="flex items-center gap-1.5 bg-white/90 backdrop-blur px-3 py-1.5 rounded-md shadow-sm">
                  <span className="text-sm">Click report to show distances</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Fullscreen dialog */}
      <Dialog open={isFullscreen} onOpenChange={setIsFullscreen}>
        <DialogContent className="max-w-[95vw] w-full h-[95vh] p-0 flex flex-col">
          <DialogHeader className="p-4 pb-2 shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Carer Map
              <Badge variant="secondary" className="ml-2">
                {filteredCarers.length} carer{filteredCarers.length !== 1 ? 's' : ''}
              </Badge>
            </DialogTitle>
          </DialogHeader>
          <div className="relative isolate flex-1 p-4 pt-2">
            {renderMap('100%')}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
