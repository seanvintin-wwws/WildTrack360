"use client"

// The map itself (Leaflet + OpenStreetMap). Loaded in the browser only, through
// ./osm-map.tsx, because Leaflet needs `window`.

import 'leaflet/dist/leaflet.css';
import React, { useEffect, useMemo } from 'react';
import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Polyline, Popup, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import type { OsmMapProps, OsmMarker } from './osm-map';
import { wrapLng } from './wrap-lng';

// OpenStreetMap's own tiles. Free for light use, with this credit shown on the map.
// Policy: https://operations.osmfoundation.org/policies/tiles/
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const COLOURS: Record<NonNullable<OsmMarker['color']>, string> = {
  red: '#dc2626',
  green: '#16a34a',
  blue: '#2563eb',
  orange: '#ea580c',
  purple: '#9333ea',
  grey: '#6b7280',
};

const iconCache = new Map<string, L.DivIcon>();

/** A plain coloured pin (no image files to host), with an optional short label inside.
 *  Cached, so re-renders don't swap the icon (which can upset an open popup). */
function pinIcon(color: NonNullable<OsmMarker['color']>, label?: string): L.DivIcon {
  const key = `${color}|${label ?? ''}`;
  const cached = iconCache.get(key);
  if (cached) return cached;
  const icon = makePinIcon(color, label);
  iconCache.set(key, icon);
  return icon;
}

function makePinIcon(color: NonNullable<OsmMarker['color']>, label?: string): L.DivIcon {
  const fill = COLOURS[color] ?? COLOURS.red;
  const text = label ? `<span style="position:absolute;top:5px;left:0;width:28px;text-align:center;font:600 11px/14px sans-serif;color:#fff">${label
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .slice(0, 3)}</span>` : '';
  return L.divIcon({
    className: 'wt-osm-pin',
    html: `<div style="position:relative;width:28px;height:40px">
      <svg width="28" height="40" viewBox="0 0 28 40" aria-hidden="true">
        <path d="M14 0C6.3 0 0 6.3 0 14c0 10.5 14 26 14 26s14-15.5 14-26C28 6.3 21.7 0 14 0z" fill="${fill}" stroke="#fff" stroke-width="2"/>
        ${label ? '' : '<circle cx="14" cy="14" r="5" fill="#fff"/>'}
      </svg>${text}</div>`,
    iconSize: [28, 40],
    iconAnchor: [14, 40],
    popupAnchor: [0, -36],
    tooltipAnchor: [0, -36],
  });
}

function ClickHandler({ onClick }: { onClick?: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onClick?.(e.latlng.lat, wrapLng(e.latlng.lng));
    },
  });
  return null;
}

/** Keeps the view in step with the props (centre, or fitting all the pins). */
function ViewController({ center, zoom, fitPoints, height }: {
  center: { lat: number; lng: number };
  zoom: number;
  fitPoints?: { lat: number; lng: number }[];
  height: string;
}) {
  const map = useMap();
  const fitKey = fitPoints?.map(p => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join('|') ?? '';
  useEffect(() => {
    // The box can change size (e.g. expand button), so let Leaflet re-measure.
    map.invalidateSize();
  }, [map, height]);
  useEffect(() => {
    // A new zoom from the page (e.g. zoom in once a pin is placed).
    if (!fitPoints) map.setZoom(zoom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, zoom]);
  useEffect(() => {
    if (fitPoints && fitPoints.length > 1) {
      map.fitBounds(L.latLngBounds(fitPoints.map(p => [p.lat, p.lng] as [number, number])), { padding: [40, 40], maxZoom: 15 });
    } else if (fitPoints && fitPoints.length === 1) {
      map.setView([fitPoints[0].lat, fitPoints[0].lng], Math.max(map.getZoom(), zoom));
    } else {
      map.setView([center.lat, center.lng], map.getZoom() || zoom);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, fitKey, center.lat, center.lng]);
  return null;
}

export default function OsmMapInner({
  center,
  zoom = 12,
  height = '256px',
  markers = [],
  polylines = [],
  onClick,
  fitToMarkers = false,
  className,
  rounded = 'rounded-lg',
  ariaLabel = 'Map',
}: OsmMapProps) {
  const fitPoints = useMemo(
    () => (fitToMarkers ? markers.map(m => ({ lat: m.lat, lng: m.lng })) : undefined),
    [fitToMarkers, markers]
  );

  return (
    // `isolate` keeps Leaflet's own layers underneath the app's dialogs and header.
    <div className={`isolate ${rounded} overflow-hidden ${className ?? ''}`} style={{ height }} role="region" aria-label={ariaLabel}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={false}
      >
        <TileLayer url={TILE_URL} attribution={ATTRIBUTION} maxZoom={19} />
        <ClickHandler onClick={onClick} />
        <ViewController center={center} zoom={zoom} fitPoints={fitPoints} height={height} />
        {polylines.map((line, i) => (
          <Polyline
            key={`line-${i}`}
            positions={line.points.map(p => [p.lat, p.lng] as [number, number])}
            pathOptions={{ color: line.color ?? '#2563eb', weight: line.weight ?? 3, dashArray: line.dashed ? '8 8' : undefined, opacity: 0.8 }}
          />
        ))}
        {markers.map((m, i) => (
          <Marker
            key={m.id ?? `m-${i}`}
            position={[m.lat, m.lng]}
            icon={pinIcon(m.color ?? 'red', m.label)}
            draggable={!!m.draggable}
            title={m.title}
            eventHandlers={{
              dragend: (e) => {
                const ll = (e.target as L.Marker).getLatLng();
                m.onDragEnd?.(ll.lat, wrapLng(ll.lng));
              },
              click: () => m.onClick?.(),
              popupclose: () => m.onPopupClose?.(),
            }}
          >
            {m.tooltip && <Tooltip direction="top">{m.tooltip}</Tooltip>}
            {m.popup && <Popup>{m.popup}</Popup>}
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
