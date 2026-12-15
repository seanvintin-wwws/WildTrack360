/**
 * Gould's Wattled Bat (Chalinolobus gouldii) growth, feeding and developmental
 * stages, from two sources that print the same figures:
 *
 *  - DEECA, Victorian Wildlife Rehabilitation Guidelines Part B, Chapter 7
 *    Microbats, Table 7.9 "Gould's wattled bat developmental stages, produced
 *    with input from Wombaroo and Ericka Tudhope" (2023).
 *  - Wombaroo, "Gould's Wattled Bat Growth & Feeding Chart" (revised 2026).
 *
 * Age, forearm, weight and milk are identical in all 14 rows; only the notes
 * differ, so both sets of notes are kept. Every printed row is transcribed and
 * pinned by goulds-wattled-bat-chart.test.ts. Nothing is added before day 1 or
 * after day 42.
 *
 * Wombaroo's milk volumes are for Wombaroo Bat Milk Replacer. Both sources
 * allow the chart as a rough guide for similar-sized microbats, but the app
 * only applies it to Gould's Wattled Bat.
 */
import type { GrowthReferencePoint, MeasurementField } from './growth-utils';

export const GOULDS_WATTLED_BAT = "Gould's Wattled Bat";

export const GOULDS_DEECA_SOURCE =
  'DEECA Victorian Wildlife Rehabilitation Guidelines Part B Ch.7 Table 7.9 (2023)';
export const GOULDS_WOMBAROO_SOURCE =
  "Wombaroo Gould's Wattled Bat Growth & Feeding Chart (revised 2026)";

/** Adult forearm range, DEECA Ch.7 Table 7.1. It overlaps pups from about day 20. */
export const GOULDS_ADULT_FOREARM_MM = { min: 37, max: 47 };

export interface DevelopmentalStage {
  ageDays: number;
  armLengthMm: number;
  weightGrams: number;
  milkMlPerDay: number;
  deecaNotes: string | null;
  wombarooNotes: string | null;
}

const row = (
  ageDays: number,
  armLengthMm: number,
  weightGrams: number,
  milkMlPerDay: number,
  deecaNotes: string | null,
  wombarooNotes: string | null
): DevelopmentalStage => ({ ageDays, armLengthMm, weightGrams, milkMlPerDay, deecaNotes, wombarooNotes });

export const GOULDS_WATTLED_BAT_STAGES: DevelopmentalStage[] = [
  row(1, 21.0, 3.0, 1.0, 'Keep in a temperature and humidity-controlled enclosure such as a Brinsea or Vitario. Enclosure temperature 35–38°C, humidity 80–90%, furless, pink, 2 hourly feeds', 'Furless, 2 hourly feeds.'),
  row(3, 24.0, 3.5, 1.1, 'Eyes opening', 'Eyes opening.'),
  row(5, 26.0, 4.0, 1.2, '3 hourly feeds', '3 hourly feeds.'),
  row(7, 28.0, 4.5, 1.3, 'Enclosure temperature 32–34°C, humidity 60%, fur growing on head and neck', 'Fur growing on head & neck.'),
  row(9, 29.5, 5.2, 1.4, 'Fur growing on belly', 'Fur growing on belly.'),
  row(11, 31.0, 5.9, 1.6, null, null),
  row(14, 33.0, 7.0, 1.8, 'Thickly furred, 4 hourly feeds, start adding mealworm custard to milk', 'Thickly-furred, 4 hourly feeds.'),
  row(17, 35.0, 8.5, 2.1, null, null),
  row(20, 37.0, 10.0, 2.4, 'Beginning to thermoregulate, 28–32°C, add mealworm viscera and replace some milk feeds with mealworm custard', 'Introduce solid food (mealworms).'),
  row(24, 39.5, 11.7, 2.7, '5 hourly feeds', '5 hourly feeds.'),
  row(28, 41.5, 13.1, 2.8, 'Can thermoregulate. Enclosure temperature 22–28°C. Offer mealworms with heads removed. Mealworm custard can still be fed. Encourage to self-feed as soon as bat is readily taking mealworms by holding a bowl of mealworms close to the bat’s face', null),
  row(32, 43.5, 14.1, 2.4, 'Gradually reduce milk intake and increase solid food', 'Gradually reduce milk intake and increase solid food.'),
  row(36, 45.5, 14.5, 1.6, 'House at room temperature, offer heating at night, 7 hourly feeds, self-feeding', '7 hourly feeds, start self-feeding.'),
  row(42, 47.0, 15.0, 0.0, 'Access to outside temperature ranges, fully weaned, adult size', 'Fully weaned (adult size).'),
];

/** Matches the species name however the apostrophe was typed. */
export function isGouldsWattledBat(species: string | null | undefined): boolean {
  return !!species && species.trim().replace(/[‘’`]/g, "'").toLowerCase() === GOULDS_WATTLED_BAT.toLowerCase();
}

export function gouldsWattledBatReference(): GrowthReferencePoint[] {
  return GOULDS_WATTLED_BAT_STAGES.map(({ ageDays, weightGrams, armLengthMm }) => ({
    ageDays,
    weightGrams,
    armLengthMm,
    headLengthMm: null,
    earLengthMm: null,
    legLengthMm: null,
    footLengthMm: null,
    tailLengthMm: null,
    bodyLengthMm: null,
    wingLengthMm: null,
  }));
}

/** The latest printed row the animal has reached, or null before day 1 or past day 42. */
export function stageForAge(ageDays: number | null): DevelopmentalStage | null {
  if (ageDays == null || ageDays < 1 || ageDays > 42) return null;
  return GOULDS_WATTLED_BAT_STAGES.filter((s) => s.ageDays <= ageDays).at(-1) ?? null;
}

/**
 * Wombaroo's chart says to estimate age from the forearm. Averaging in weight
 * would make an underweight orphan look younger than it is, so for this species
 * weight is only used when there is no forearm.
 */
export function ageingMeasurements(
  species: string | null | undefined,
  measurements: Partial<Record<MeasurementField, number>>
): Partial<Record<MeasurementField, number>> {
  if (!isGouldsWattledBat(species) || !measurements.armLengthMm) return measurements;
  return { armLengthMm: measurements.armLengthMm };
}
