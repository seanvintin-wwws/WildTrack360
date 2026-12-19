// Address lookups with OpenStreetMap's free Nominatim service (replaces Google).
// Usage policy: https://operations.osmfoundation.org/policies/nominatim/
// - at most 1 request per second for the whole app,
// - no search-as-you-type (searches run when the person presses Search),
// - identify the app (browsers send the site as Referer; the server sends a User-Agent).

const NOMINATIM = 'https://nominatim.openstreetmap.org';
export const NOMINATIM_USER_AGENT = 'WildTrack360/1.0 (https://wild-track360.vercel.app)';

export interface GeocodeResult {
  lat: number;
  lng: number;
  /** Full address as one line. */
  formatted: string;
  streetAddress: string;
  suburb: string;
  state: string;
  postcode: string;
  country: string;
}

/** Australian state names as Nominatim gives them, to the usual abbreviations. */
const STATE_ABBREV: Record<string, string> = {
  'new south wales': 'NSW',
  victoria: 'VIC',
  queensland: 'QLD',
  'south australia': 'SA',
  'western australia': 'WA',
  tasmania: 'TAS',
  'northern territory': 'NT',
  'australian capital territory': 'ACT',
};

export function abbreviateState(state: string | undefined): string {
  if (!state) return '';
  return STATE_ABBREV[state.trim().toLowerCase()] ?? state.trim();
}

/** Turns one Nominatim result into our shape. Exported for tests. */
export function parseNominatim(hit: any): GeocodeResult | null {
  const lat = parseFloat(hit?.lat);
  const lng = parseFloat(hit?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const a = hit.address ?? {};
  const street = [a.house_number, a.road ?? a.street ?? a.pedestrian].filter(Boolean).join(' ');
  return {
    lat,
    lng,
    formatted: String(hit.display_name ?? `${lat.toFixed(6)}, ${lng.toFixed(6)}`),
    streetAddress: street,
    suburb: a.suburb || a.town || a.city || a.village || a.locality || a.hamlet || '',
    state: abbreviateState(a.state || a.territory),
    postcode: a.postcode || '',
    country: a.country || '',
  };
}

/** Search for an address in Australia. Call only when the person asks (button or Enter). */
export async function searchAddress(query: string, opts: { limit?: number; signal?: AbortSignal; headers?: Record<string, string>; init?: RequestInit } = {}): Promise<GeocodeResult[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  const url = `${NOMINATIM}/search?format=jsonv2&addressdetails=1&countrycodes=au&limit=${opts.limit ?? 5}&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { ...opts.init, signal: opts.signal, headers: { 'Accept-Language': 'en-AU', ...opts.headers } });
  if (!res.ok) throw new Error(`Address search failed (${res.status})`);
  const hits = await res.json();
  return (Array.isArray(hits) ? hits : []).map(parseNominatim).filter((r): r is GeocodeResult => !!r);
}

/** The address at a map point. */
export async function reverseGeocode(lat: number, lng: number, opts: { signal?: AbortSignal } = {}): Promise<GeocodeResult | null> {
  const url = `${NOMINATIM}/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${lat}&lon=${lng}`;
  const res = await fetch(url, { signal: opts.signal, headers: { 'Accept-Language': 'en-AU' } });
  if (!res.ok) return null;
  const hit = await res.json();
  if (!hit || hit.error) return null;
  const r = parseNominatim(hit);
  // Keep the exact point clicked, not the centre of the building Nominatim matched.
  return r ? { ...r, lat, lng } : null;
}
