/** Zoom and pan arithmetic for the growth charts. Pure, so it can be tested. */

export type Range = [number, number];
export interface ChartView {
  x: Range;
  y: Range;
}

/** Closest allowed zoom: one fifteenth of the full chart. */
const MAX_ZOOM = 15;

const fit = ([lo, hi]: Range, [min, max]: Range): Range => {
  const span = Math.min(hi - lo, max - min);
  const start = Math.min(Math.max(lo, min), max - span);
  return [start, start + span];
};

/** Keeps a view inside the full chart. Null means the full chart. */
export function fitView(view: ChartView | null, full: ChartView): ChartView | null {
  if (!view) return null;
  const x = fit(view.x, full.x);
  const y = fit(view.y, full.y);
  const whole = (r: Range, f: Range) => r[1] - r[0] >= (f[1] - f[0]) * 0.999;
  return whole(x, full.x) && whole(y, full.y) ? null : { x, y };
}

/**
 * Zoom by `factor` (over 1 zooms in) around a point given as a fraction of the
 * plot: 0,0 is bottom left and 1,1 is top right. The point stays put.
 */
export function zoomView(
  view: ChartView | null,
  full: ChartView,
  factor: number,
  at: { x: number; y: number } = { x: 0.5, y: 0.5 }
): ChartView | null {
  const from = view ?? full;
  const scale = (r: Range, f: Range, p: number): Range => {
    const whole = f[1] - f[0];
    const span = Math.min(whole, Math.max(whole / MAX_ZOOM, (r[1] - r[0]) / factor));
    const fixed = r[0] + (r[1] - r[0]) * p;
    return [fixed - span * p, fixed + span * (1 - p)];
  };
  return fitView({ x: scale(from.x, full.x, at.x), y: scale(from.y, full.y, at.y) }, full);
}

/** Slide the view by a fraction of the plot. */
export function panView(
  view: ChartView | null,
  full: ChartView,
  dx: number,
  dy: number
): ChartView | null {
  if (!view) return null;
  const shift = ([lo, hi]: Range, d: number): Range => [lo + (hi - lo) * d, hi + (hi - lo) * d];
  return fitView({ x: shift(view.x, dx), y: shift(view.y, dy) }, full);
}

function step(span: number, smallest: number): number {
  const rough = span / 5;
  const power = 10 ** Math.floor(Math.log10(rough));
  const nice = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough * 0.999)!;
  return Math.max(smallest, nice);
}

const tidy = (n: number) => Math.round(n * 1000) / 1000;

/** Round numbers inside a range, for axis labels. */
export function axisTicks([lo, hi]: Range, smallest = 0): number[] {
  if (!(hi > lo)) return [lo];
  const s = step(hi - lo, smallest);
  const ticks: number[] = [];
  for (let i = Math.ceil(tidy(lo / s)); i * s <= hi + s * 1e-6; i++) ticks.push(tidy(i * s));
  return ticks;
}

/** The smallest range with round ends that holds every value. */
export function roundRange(values: number[]): Range {
  if (values.length === 0) return [0, 1];
  const lo = values.reduce((a, b) => Math.min(a, b));
  const hi = values.reduce((a, b) => Math.max(a, b));
  if (lo === hi) return [lo - 1, hi + 1];
  const s = step(hi - lo, 0);
  return [tidy(Math.floor(lo / s) * s), tidy(Math.ceil(hi / s) * s)];
}
