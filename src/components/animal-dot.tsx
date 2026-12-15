import { nailColour } from '@/lib/nail-colours';

/** Nail colour taken from the animal's name. Nothing when the name isn't a colour. */
export function AnimalDot({ name }: { name: string }) {
  const { css } = nailColour(name);
  if (!css) return null;
  return (
    <span
      aria-hidden
      className="inline-block h-6 w-6 shrink-0 rounded-full border border-black/20"
      style={{ backgroundColor: css, printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}
    />
  );
}
