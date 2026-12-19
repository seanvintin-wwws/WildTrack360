/**
 * Who can clear an animal for release in Victoria, in DEECA's terms. The first is
 * the checklist default. Sources: DEECA Wildlife Rehabilitator Authorisation
 * Guide (June 2023) p.29 ("veterinarian/person experienced in the species") and
 * Condition 6 (vet, experienced person, or Conservation Regulator Authorised Officer).
 */
export const CLEARANCE_ROLES = [
  'Experienced rehabilitator',
  'Registered veterinary practitioner',
  'Conservation Regulator Authorised Officer',
] as const;

/** Straight-line distance in metres between two map points. */
export function distanceMetres(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
