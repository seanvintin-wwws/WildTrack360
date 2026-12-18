import type { GrowthReferencePoint } from './growth-utils';
import { GOULDS_WOMBAROO_SOURCE, gouldsWattledBatReference, isGouldsWattledBat } from './goulds-wattled-bat-chart';
import { wombarooMarsupialChartFor, wombarooMarsupialReference } from './wombaroo-marsupial-charts';
import { WOMBAROO_CHART_SOURCE, wombarooChartAppliesTo, wombarooReference } from './wombaroo-ghff-chart';

/** Wombaroo's published growth chart for a species, or null if the app has none. */
export function wombarooChartFor(
  species: string | null | undefined
): { source: string; reference: GrowthReferencePoint[] } | null {
  if (!species) return null;
  if (wombarooChartAppliesTo(species)) return { source: WOMBAROO_CHART_SOURCE, reference: wombarooReference() };
  if (isGouldsWattledBat(species)) return { source: GOULDS_WOMBAROO_SOURCE, reference: gouldsWattledBatReference() };
  const marsupial = wombarooMarsupialChartFor(species);
  if (marsupial) return { source: marsupial.source, reference: wombarooMarsupialReference(marsupial) };
  return null;
}
