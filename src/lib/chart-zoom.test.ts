import { describe, expect, it } from 'vitest';
import { type ChartView, axisTicks, fitView, panView, roundRange, zoomView } from './chart-zoom';

const full: ChartView = { x: [0, 80], y: [40, 140] };

describe('zoomView', () => {
  it('zooms in around the pointer, which stays on the same spot', () => {
    const v = zoomView(null, full, 2, { x: 0.75, y: 0.5 })!;
    expect(v).toEqual({ x: [30, 70], y: [65, 115] });
    expect(v.x[0] + (v.x[1] - v.x[0]) * 0.75).toBe(60);
  });
  it('goes back to the full chart when zoomed all the way out', () => {
    expect(zoomView(zoomView(null, full, 2), full, 0.5)).toBeNull();
    expect(zoomView(null, full, 0.5)).toBeNull();
  });
  it('stops at the closest zoom', () => {
    let v: ChartView | null = null;
    for (let i = 0; i < 50; i++) v = zoomView(v, full, 1.5);
    expect(v!.x[1] - v!.x[0]).toBeCloseTo(80 / 15);
  });
  it('never shows anything outside the chart', () => {
    const corner = zoomView(null, full, 4, { x: 1, y: 1 })!;
    const out = zoomView(corner, full, 0.5, { x: 0, y: 0 })!;
    expect(out.x[1]).toBeLessThanOrEqual(80);
    expect(out.y[1]).toBeLessThanOrEqual(140);
  });
});

it('slides without leaving the chart, and only when zoomed', () => {
  const v = zoomView(null, full, 2)!;
  expect(panView(v, full, 0.25, 0)!.x).toEqual([30, 70]);
  expect(panView(v, full, 5, -5)).toEqual({ x: [40, 80], y: [40, 90] });
  expect(panView(null, full, 1, 1)).toBeNull();
});

it('refits a zoomed view when the chart gets shorter', () => {
  expect(fitView({ x: [60, 80], y: [100, 120] }, { x: [0, 50], y: [40, 140] })!.x).toEqual([
    30, 50,
  ]);
});

it('labels the axes with round numbers', () => {
  expect(axisTicks([40, 140])).toEqual([40, 60, 80, 100, 120, 140]);
  expect(axisTicks([116.3, 118.4])).toEqual([116.5, 117, 117.5, 118]);
  expect(axisTicks([58.2, 61.9], 1)).toEqual([59, 60, 61]);
  expect(roundRange([57, 131])).toEqual([40, 140]);
  expect(roundRange([])).toEqual([0, 1]);
  expect(roundRange([90])).toEqual([89, 91]);
});
