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
