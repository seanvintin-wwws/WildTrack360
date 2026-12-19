import { describe, expect, it } from 'vitest';
import { abbreviateState, parseNominatim } from './geocode';

describe('OpenStreetMap address parsing', () => {
  it('turns a Nominatim result into street, suburb, state and postcode', () => {
    const r = parseNominatim({
      lat: '-37.2486',
      lon: '144.4681',
      display_name: '29 Syndicate Road, Mount Macedon, Victoria, 3441, Australia',
      address: { house_number: '29', road: 'Syndicate Road', town: 'Mount Macedon', state: 'Victoria', postcode: '3441', country: 'Australia' },
    });
    expect(r).toEqual({
      lat: -37.2486,
      lng: 144.4681,
      formatted: '29 Syndicate Road, Mount Macedon, Victoria, 3441, Australia',
      streetAddress: '29 Syndicate Road',
      suburb: 'Mount Macedon',
      state: 'VIC',
      postcode: '3441',
      country: 'Australia',
    });
  });

  it('falls back to coordinates when there is no address name, and rejects bad points', () => {
    expect(parseNominatim({ lat: '-37.5', lon: '144.5' })?.formatted).toBe('-37.500000, 144.500000');
    expect(parseNominatim({ lat: 'x', lon: '1' })).toBeNull();
    expect(parseNominatim(null)).toBeNull();
  });

  it('abbreviates Australian states and leaves others alone', () => {
    expect(abbreviateState('New South Wales')).toBe('NSW');
    expect(abbreviateState(' victoria ')).toBe('VIC');
    expect(abbreviateState('Australian Capital Territory')).toBe('ACT');
    expect(abbreviateState('Auckland')).toBe('Auckland');
    expect(abbreviateState(undefined)).toBe('');
  });
});
