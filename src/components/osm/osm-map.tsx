"use client"

// One map component for the whole app, using OpenStreetMap (free, no API key).
// It replaces Google Maps. The real map loads in the browser only.

import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';

export interface OsmMarker {
  id?: string;
  lat: number;
  lng: number;
  color?: 'red' | 'green' | 'blue' | 'orange' | 'purple' | 'grey';
  /** Up to 3 characters shown inside the pin, e.g. "R" for rescue. */
  label?: string;
  title?: string;
  tooltip?: ReactNode;
  popup?: ReactNode;
  draggable?: boolean;
  onDragEnd?: (lat: number, lng: number) => void;
  onClick?: () => void;
  /** Called when this marker's popup is closed. */
  onPopupClose?: () => void;
}

export interface OsmPolyline {
  points: { lat: number; lng: number }[];
  color?: string;
  weight?: number;
  dashed?: boolean;
}

export interface OsmMapProps {
  center: { lat: number; lng: number };
  zoom?: number;
  /** CSS height of the map box, e.g. "256px" or "100%". */
  height?: string;
  markers?: OsmMarker[];
  polylines?: OsmPolyline[];
  onClick?: (lat: number, lng: number) => void;
  /** Zoom and pan so every marker is visible. */
  fitToMarkers?: boolean;
  className?: string;
  /** Tailwind rounding class for the box. */
  rounded?: string;
  ariaLabel?: string;
}

function MapLoading({ height }: { height?: string }) {
  return (
    <div className="w-full rounded-lg bg-muted flex items-center justify-center" style={{ height: height ?? '256px' }}>
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
        <p className="text-sm text-muted-foreground">Loading map...</p>
      </div>
    </div>
  );
}

const OsmMapInner = dynamic(() => import('./osm-map-inner'), {
  ssr: false,
  loading: () => <MapLoading />,
});

export function OsmMap(props: OsmMapProps) {
  return <OsmMapInner {...props} />;
}

export default OsmMap;
