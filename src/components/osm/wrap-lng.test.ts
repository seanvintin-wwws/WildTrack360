import { describe, expect, it } from 'vitest';
import { wrapLng } from './wrap-lng';

describe('wrapLng', () => {
  it('brings longitudes from other world copies back into range', () => {
    expect(wrapLng(144.5)).toBeCloseTo(144.5);
    expect(wrapLng(504.5)).toBeCloseTo(144.5);
    expect(wrapLng(-215.5)).toBeCloseTo(144.5);
    expect(wrapLng(-180)).toBeCloseTo(-180);
  });
});
