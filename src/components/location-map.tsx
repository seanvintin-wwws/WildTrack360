"use client"

import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MapPin, AlertTriangle, Expand } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { OsmMap } from '@/components/osm/osm-map';
import { Button } from '@/components/ui/button';
import { getJurisdictionComplianceConfig } from '@/lib/compliance-rules';
import { AUSTRALIA_CENTER } from '@/lib/map-defaults';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface LocationMapProps {
  rescueLocation?: { lat: number; lng: number; address: string };
  releaseLocation?: { lat: number; lng: number; address: string };
  animalName: string;
  jurisdiction?: string;
}

const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

const LocationMap: React.FC<LocationMapProps> = ({ rescueLocation, releaseLocation, animalName, jurisdiction }) => {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const complianceConfig = useMemo(() => jurisdiction ? getJurisdictionComplianceConfig(jurisdiction) : null, [jurisdiction]);
  const distanceReq = complianceConfig?.distanceRequirements;

  const isNonCompliant = useMemo(() => {
    if (!distanceReq?.enforced || !rescueLocation || !releaseLocation) {
      return false;
    }
    const distance = calculateDistance(
      rescueLocation.lat,
      rescueLocation.lng,
      releaseLocation.lat,
      releaseLocation.lng
    );
    return distance < distanceReq.releaseDistance;
  }, [distanceReq, rescueLocation, releaseLocation]);

  const center = useMemo(() => {
    if (rescueLocation) {
      return { lat: rescueLocation.lat, lng: rescueLocation.lng };
    } else if (releaseLocation) {
      return { lat: releaseLocation.lat, lng: releaseLocation.lng };
    } else {
      // Neutral Australia-wide centre — no longer defaults to Canberra.
      // (Unreachable in practice: the component early-returns when neither
      // location is set, but kept as a safe fallback.)
      return AUSTRALIA_CENTER;
    }
  }, [rescueLocation, releaseLocation]);


  const pathCoordinates = useMemo(() => {
    if (rescueLocation && releaseLocation) {
      return [
        { lat: rescueLocation.lat, lng: rescueLocation.lng },
        { lat: releaseLocation.lat, lng: releaseLocation.lng }
      ];
    }
    return [];
  }, [rescueLocation, releaseLocation]);

  const zoom = useMemo(() => {
    // Calculate appropriate zoom level based on whether we have both locations
    if (rescueLocation && releaseLocation) {
      const distance = calculateDistance(
        rescueLocation.lat, 
        rescueLocation.lng, 
        releaseLocation.lat, 
        releaseLocation.lng
      );
      // Adjust zoom based on distance
      if (distance < 5) return 14;
      if (distance < 10) return 13;
      if (distance < 20) return 12;
      if (distance < 50) return 11;
      return 10;
    }
    return 12;
  }, [rescueLocation, releaseLocation]);

  if (!rescueLocation && !releaseLocation) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Location Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-8">
            No location information available for this animal.
          </p>
        </CardContent>
      </Card>
    );
  }

  const markers = [
    ...(rescueLocation ? [{ id: 'rescue', lat: rescueLocation.lat, lng: rescueLocation.lng, color: 'red' as const, label: 'R', title: `Rescue Location: ${animalName}`, tooltip: 'Rescue location' }] : []),
    ...(releaseLocation ? [{ id: 'release', lat: releaseLocation.lat, lng: releaseLocation.lng, color: 'green' as const, label: 'H', title: `Release Location: ${animalName}`, tooltip: 'Release location' }] : []),
  ];
  const polylines = rescueLocation && releaseLocation
    ? [{ points: pathCoordinates, color: '#ffffff', weight: 5 }, { points: pathCoordinates, color: '#3b82f6', weight: 3 }]
    : [];

  // A plain function, not a component, so re-renders don't rebuild the map.
  const renderMap = (height: string, rounded: string) => (
    <OsmMap
      center={center}
      zoom={zoom}
      height={height}
      rounded={rounded}
      markers={markers}
      polylines={polylines}
      fitToMarkers
      ariaLabel={`Rescue and release locations for ${animalName}`}
    />
  );

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Location Map
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="relative isolate">
            {renderMap('320px', 'rounded-b-lg')}
            <div className="absolute top-2 right-2 z-[500] flex gap-1">
              <Button
                onClick={() => setIsFullscreen(true)}
                size="sm"
                variant="secondary"
                type="button"
                aria-label="Open a bigger map"
              >
                <Expand className="h-4 w-4" />
              </Button>
            </div>
        </div>
        
        <div className="p-4 space-y-3">
          {isNonCompliant && distanceReq && (
            <Alert className="border-orange-200 bg-orange-50">
              <AlertTriangle className="h-4 w-4 text-orange-600" />
              <AlertDescription className="text-orange-800">
                <strong>{jurisdiction} Compliance Warning:</strong> Release location is within {distanceReq.releaseDistance}{distanceReq.unit} of rescue location.
                Release sites must be at least {distanceReq.releaseDistance}{distanceReq.unit} from the rescue location.
              </AlertDescription>
            </Alert>
          )}
          
          {rescueLocation && (
            <div className="flex items-center gap-3 p-3 bg-red-50 rounded-lg border border-red-200">
              <div className="w-4 h-4 bg-red-500 rounded-full flex-shrink-0"></div>
              <div className="flex-1">
                <div className="font-semibold text-red-700">Rescue Location</div>
                <div className="text-sm text-red-600">{rescueLocation.address}</div>
                <div className="text-xs text-red-500 mt-1">
                  Coordinates: {rescueLocation.lat.toFixed(6)}, {rescueLocation.lng.toFixed(6)}
                </div>
              </div>
            </div>
          )}
          
          {releaseLocation && (
            <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg border border-green-200">
              <div className="w-4 h-4 bg-green-500 rounded-full flex-shrink-0"></div>
              <div className="flex-1">
                <div className="font-semibold text-green-700">Release Location</div>
                <div className="text-sm text-green-600">{releaseLocation.address}</div>
                <div className="text-xs text-green-500 mt-1">
                  Coordinates: {releaseLocation.lat.toFixed(6)}, {releaseLocation.lng.toFixed(6)}
                </div>
              </div>
            </div>
          )}
          
          {rescueLocation && releaseLocation && (
            <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
              <div className="font-semibold text-blue-700 mb-1">Distance Information</div>
              <div className="text-sm text-blue-600">
                Distance between rescue and release: {calculateDistance(
                  rescueLocation.lat, 
                  rescueLocation.lng, 
                  releaseLocation.lat, 
                  releaseLocation.lng
                ).toFixed(2)} km
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>

    <Dialog open={isFullscreen} onOpenChange={setIsFullscreen}>
      <DialogContent className="max-w-[95vw] w-full h-[95vh] p-0 flex flex-col">
        <DialogHeader className="p-4 pb-2 shrink-0">
          <DialogTitle>Location Map - {animalName}</DialogTitle>
        </DialogHeader>
        <div className="relative isolate flex-1 p-4 pt-2">
          {renderMap('100%', 'rounded-lg')}
          {/* Location legend overlay */}
          <div className="absolute bottom-8 left-6 right-6 z-[500] flex gap-4 flex-wrap pointer-events-none">
            {rescueLocation && (
              <div className="flex items-center gap-2 bg-white/90 backdrop-blur px-3 py-1.5 rounded-md shadow-sm">
                <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                <span className="text-sm font-medium">Rescue</span>
              </div>
            )}
            {releaseLocation && (
              <div className="flex items-center gap-2 bg-white/90 backdrop-blur px-3 py-1.5 rounded-md shadow-sm">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span className="text-sm font-medium">Release</span>
              </div>
            )}
            {rescueLocation && releaseLocation && (
              <div className="flex items-center gap-2 bg-white/90 backdrop-blur px-3 py-1.5 rounded-md shadow-sm">
                <span className="text-sm font-medium">Distance: {calculateDistance(
                  rescueLocation.lat, 
                  rescueLocation.lng, 
                  releaseLocation.lat, 
                  releaseLocation.lng
                ).toFixed(2)} km</span>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  </>
  );
};

export default LocationMap;
