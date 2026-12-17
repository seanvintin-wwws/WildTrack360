'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type ChartView, fitView, panView, zoomView } from '@/lib/chart-zoom';

/** A scroll that started outside the chart keeps scrolling the page. */
const PAGE_SCROLL_MS = 300;

/**
 * Zoom for a Recharts chart. Mouse: scroll to zoom, drag to move. Touch: pinch
 * to zoom, one finger to move once zoomed in. Buttons do the same for anyone.
 * At full size, scrolling down and swiping still move the page.
 */
export function ZoomableChart({
  full,
  resetKey,
  children,
}: {
  full: ChartView;
  /** Changing this goes back to the full chart. */
  resetKey: string;
  children: (view: ChartView) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [saved, setSaved] = useState<{ key: string; view: ChartView | null }>({
    key: resetKey,
    view: null,
  });
  const view = saved.key === resetKey ? fitView(saved.view, full) : null;

  // Read by the listeners below, which are attached once.
  const now = useRef({ view, full, resetKey });
  now.current = { view, full, resetKey };

  const change = useCallback((next: ChartView | null) => {
    now.current.view = next;
    setSaved({ key: now.current.resetKey, view: next });
  }, []);
  const zoom = useCallback(
    (factor: number, at?: { x: number; y: number }) =>
      change(zoomView(now.current.view, now.current.full, factor, at)),
    [change]
  );

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const plot = () => el.querySelector('.recharts-cartesian-grid')?.getBoundingClientRect();
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    const spot = (r: DOMRect, x: number, y: number) => ({
      x: clamp((x - r.left) / r.width),
      y: clamp((r.bottom - y) / r.height),
    });
    const inside = (r: DOMRect, x: number, y: number) =>
      x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

    let pageScrolled = -Infinity;
    const onPageScroll = () => {
      pageScrolled = performance.now();
    };
    const onWheel = (e: WheelEvent) => {
      const r = plot();
      if (!r || !inside(r, e.clientX, e.clientY) || e.deltaY === 0) return;
      if (performance.now() - pageScrolled < PAGE_SCROLL_MS) return;
      // Nothing left to zoom out of, so let the page scroll.
      if (e.deltaY > 0 && !now.current.view) return;
      e.preventDefault();
      const pixels = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      zoom(Math.exp(-Math.max(-150, Math.min(150, pixels)) / 400), spot(r, e.clientX, e.clientY));
    };

    const slide = (r: DOMRect, dx: number, dy: number) =>
      change(panView(now.current.view, now.current.full, -dx / r.width, dy / r.height));

    let drag: { x: number; y: number } | null = null;
    const onMouseDown = (e: MouseEvent) => {
      const r = plot();
      if (e.button !== 0 || !now.current.view || !r || !inside(r, e.clientX, e.clientY)) return;
      e.preventDefault();
      drag = { x: e.clientX, y: e.clientY };
    };
    const onMouseMove = (e: MouseEvent) => {
      const r = drag && plot();
      if (!drag || !r) return;
      slide(r, e.clientX - drag.x, e.clientY - drag.y);
      drag = { x: e.clientX, y: e.clientY };
    };
    const onMouseUp = () => {
      drag = null;
    };

    let touch: { x: number; y: number; gap: number; fingers: number } | null = null;
    const read = (t: TouchList) => {
      const [a, b] = [t[0], t[1] ?? t[0]];
      return {
        x: (a.clientX + b.clientX) / 2,
        y: (a.clientY + b.clientY) / 2,
        gap: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        fingers: Math.min(2, t.length),
      };
    };
    const onTouchStart = (e: TouchEvent) => {
      const r = plot();
      const t = read(e.touches);
      touch = r && inside(r, t.x, t.y) ? t : null;
      if (touch && touch.fingers === 2) e.preventDefault();
    };
    const onTouchMove = (e: TouchEvent) => {
      const r = plot();
      if (!touch || !r) return;
      const t = read(e.touches);
      if (t.fingers === touch.fingers && (t.fingers === 2 || now.current.view)) {
        if (e.cancelable) e.preventDefault();
        if (t.fingers === 2 && touch.gap > 0) zoom(t.gap / touch.gap, spot(r, touch.x, touch.y));
        slide(r, t.x - touch.x, t.y - touch.y);
      }
      touch = t;
    };
    const onTouchEnd = (e: TouchEvent) => {
      touch = e.touches.length > 0 ? read(e.touches) : null;
    };

    const live = { passive: false } as const;
    window.addEventListener('scroll', onPageScroll, { passive: true, capture: true });
    el.addEventListener('wheel', onWheel, live);
    el.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    el.addEventListener('touchstart', onTouchStart, live);
    el.addEventListener('touchmove', onTouchMove, live);
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('touchcancel', onTouchEnd);
    return () => {
      window.removeEventListener('scroll', onPageScroll, { capture: true });
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [change, zoom]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          <span className="[@media(pointer:coarse)]:hidden">
            Scroll on the chart to zoom. Drag to move around.
          </span>
          <span className="hidden [@media(pointer:coarse)]:inline">
            Pinch the chart to zoom. Drag to move around.
          </span>
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-11 w-11"
            aria-label="Zoom in"
            onClick={() => zoom(1.5)}
          >
            <Plus className="h-5 w-5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-11 w-11"
            aria-label="Zoom out"
            disabled={!view}
            onClick={() => zoom(1 / 1.5)}
          >
            <Minus className="h-5 w-5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={!view}
            onClick={() => change(null)}
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Reset
          </Button>
        </div>
      </div>
      <div
        ref={box}
        data-zoomed={view ? 'true' : 'false'}
        className={view ? 'cursor-grab select-none active:cursor-grabbing' : undefined}
        style={{ touchAction: view ? 'none' : 'pan-x pan-y' }}
      >
        {children(view ?? full)}
      </div>
    </div>
  );
}
