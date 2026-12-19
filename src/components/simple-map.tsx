"use client"

import React, { useState, useCallback, useEffect } from 'react';
import { OsmMap } from '@/components/osm/osm-map';
import { Button } from '@/components/ui/button';
import { Expand, Minimize2, MousePointerClick } from 'lucide-react';

interface SimpleMapProps {
  center: { lat: number; lng: number };
  onLocationChange: (lat: number, lng: number) => void;
  initialMarker?: { lat: number; lng: number };
  showClickHint?: boolean;
}

const SimpleMap: React.FC<SimpleMapProps> = ({ center, onLocationChange, initialMarker, showClickHint = false }) => {
  const [markerPosition, setMarkerPosition] = useState<{ lat: number; lng: number } | null>(
    initialMarker || null
  );
  const [isExpanded, setIsExpanded] = useState(false);

  const place = useCallback((lat: number, lng: number) => {
    setMarkerPosition({ lat, lng });
    onLocationChange(lat, lng);
  }, [onLocationChange]);

  useEffect(() => {
    if (initialMarker) {
      setMarkerPosition(initialMarker);
    }
  }, [initialMarker]);

  return (
    <div className="relative isolate">
      <OsmMap
        center={markerPosition || center}
        zoom={12}
        height={isExpanded ? '500px' : '256px'}
        rounded={isExpanded ? 'rounded-lg' : 'rounded-t-lg'}
        onClick={place}
        ariaLabel="Map: click to place the pin"
        markers={markerPosition ? [{
          id: 'pin',
          lat: markerPosition.lat,
          lng: markerPosition.lng,
          draggable: true,
          title: 'Selected location',
          onDragEnd: place,
        }] : []}
      />
      {showClickHint && !markerPosition && (
        <div className="pointer-events-none absolute inset-0 z-[500] flex items-center justify-center">
          <div className="flex items-center gap-2 rounded-full bg-amber-500/95 px-4 py-2 text-sm font-semibold text-white shadow-lg animate-pulse">
            <MousePointerClick className="h-4 w-4" aria-hidden="true" />
            Click anywhere on the map to drop a pin
          </div>
        </div>
      )}
      <div className="absolute top-2 right-2 z-[500] flex gap-1">
        <Button
          onClick={() => setIsExpanded(!isExpanded)}
          size="sm"
          variant="secondary"
          type="button"
          aria-label={isExpanded ? 'Make the map smaller' : 'Make the map bigger'}
        >
          {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Expand className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
};

export default SimpleMap;
