/** Leaflet doesn't wrap click or drag points after panning round the world. */
export function wrapLng(lng: number): number {
  return ((((lng + 180) % 360) + 360) % 360) - 180;
}
