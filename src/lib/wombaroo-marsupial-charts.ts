/**
 * Wombaroo growth & feeding charts for Victorian marsupials (first batch).
 *
 * Source: Wombaroo's species "Growth & Feeding Chart" PDFs (2026 editions),
 * linked from https://wombaroo.com.au/resource/milk-replacers-food-supplements-for-native-animals/
 * Every printed row is transcribed exactly as published and pinned by
 * wombaroo-marsupial-charts.test.ts. Each row was read from the rendered PDF
 * and then machine-checked against the PDF's own text (18 Dec 2026).
 *
 * Rules (same as the flying-fox charts):
 * - Nothing is interpolated, extrapolated or estimated. Growth curves draw
 *   straight lines between printed ages only.
 * - Feed volumes are mL per day of the named WOMBAROO milk only. They must not
 *   be applied to Biolac, goat's milk or any other formula.
 * - The charts print the total mL per day but not how many feeds to split it
 *   into, so the app gives no number of feeds.
 * - Transition rows: the total is split between two milks as printed in the note.
 * - Weaning rows: Wombaroo marks measurements "Not Valid"; only age and feed
 *   are kept. Feed then depends on solids eaten.
 * - Milk STAGE is chosen by age, and daily VOLUME by actual body weight, as
 *   Wombaroo's guide "Caring for underweight or malnourished marsupial joeys"
 *   (2026) says: "Estimate age to choose the correct milk", "Set feed volume by
 *   actual body weight", "Transition milk according to age of joey (not
 *   weight)". Their measuring guide: "Body weight is not an accurate indicator
 *   of age"; head length is "generally the most accurate".
 *
 * Does not touch the flying-fox or microbat charts.
 */

import type { GrowthReferencePoint } from './growth-utils';

export interface WombarooChartRow {
  ageDays: number;
  tailMm: number | null;
  footMm: number | null;
  headMm: number | null;
  legMm: number | null;
  weightGrams: number | null;
  /** Total prepared Wombaroo milk, mL per day, as printed. Null where none printed. */
  feedMlPerDay: number | null;
  stage: 'milk' | 'transition' | 'weaning';
  /** The Wombaroo milk for this row (null on transition and weaning rows). */
  milk: string | null;
  note: string | null;
}

export interface WombarooSpeciesChart {
  id: string;
  name: string;
  scientificName: string;
  source: string;
  sourceUrl: string;
  /** Species names in the app that use this chart (matched case-insensitively). */
  speciesNames: string[];
  /** Wombaroo milks this chart uses, in order. */
  milks: string[];
  chartNote: string | null;
  rows: WombarooChartRow[];
}

export const EASTERN_GREY_KANGAROO: WombarooSpeciesChart = {
  id: 'eastern-grey-kangaroo',
  name: "Eastern Grey Kangaroo",
  scientificName: "Macropus giganteus",
  source: "Wombaroo, 'Eastern Grey Kangaroo Growth & Feeding Chart' (2026)",
  sourceUrl: 'https://wombaroo.com.au/wp-content/uploads/2026/11/eastern-grey-kangaroo-growth-feeding-chart.pdf',
  speciesNames: ["eastern grey kangaroo", "eastern grey kangaroo (macropus giganteus)", "macropus giganteus"],
  milks: ["Wombaroo Kangaroo Milk Replacer <0.4", "Wombaroo Kangaroo Milk Replacer 0.4", "Wombaroo Kangaroo Milk Replacer 0.6", "Wombaroo Kangaroo Milk Replacer >0.7"],
  chartNote: "Wombaroo notes smaller animals, e.g. females, may better follow the growth curve of the Western Grey Kangaroo.",
  rows: [
    { ageDays: 60, tailMm: 47, footMm: 28, headMm: 36, legMm: null, weightGrams: 45, feedMlPerDay: 13, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: "Whiskers visible" },
    { ageDays: 70, tailMm: 58, footMm: 34, headMm: 40, legMm: null, weightGrams: 65, feedMlPerDay: 17, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: null },
    { ageDays: 80, tailMm: 69, footMm: 41, headMm: 45, legMm: null, weightGrams: 90, feedMlPerDay: 22, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: null },
    { ageDays: 90, tailMm: 80, footMm: 49, headMm: 50, legMm: null, weightGrams: 115, feedMlPerDay: 26, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: null },
    { ageDays: 100, tailMm: 94, footMm: 57, headMm: 55, legMm: null, weightGrams: 145, feedMlPerDay: 31, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: "Eyelashes visible" },
    { ageDays: 110, tailMm: 108, footMm: 65, headMm: 59, legMm: null, weightGrams: 195, feedMlPerDay: 38, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: null },
    { ageDays: 120, tailMm: 123, footMm: 74, headMm: 64, legMm: null, weightGrams: 260, feedMlPerDay: 48, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: null },
    { ageDays: 122, tailMm: 126, footMm: 76, headMm: 65, legMm: null, weightGrams: 274, feedMlPerDay: 48, stage: 'transition', milk: null, note: "36 mL <0.4 milk + 12 mL 0.4 milk" },
    { ageDays: 125, tailMm: 131, footMm: 79, headMm: 67, legMm: null, weightGrams: 296, feedMlPerDay: 48, stage: 'transition', milk: null, note: "24 mL <0.4 milk + 24 mL 0.4 milk" },
    { ageDays: 128, tailMm: 136, footMm: 81, headMm: 68, legMm: null, weightGrams: 319, feedMlPerDay: 48, stage: 'transition', milk: null, note: "12 mL <0.4 milk + 36 mL 0.4 milk" },
    { ageDays: 130, tailMm: 139, footMm: 83, headMm: 69, legMm: null, weightGrams: 335, feedMlPerDay: 48, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: null },
    { ageDays: 140, tailMm: 156, footMm: 93, headMm: 73, legMm: null, weightGrams: 420, feedMlPerDay: 57, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: null },
    { ageDays: 150, tailMm: 172, footMm: 103, headMm: 77, legMm: null, weightGrams: 525, feedMlPerDay: 65, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: null },
    { ageDays: 160, tailMm: 191, footMm: 113, headMm: 81, legMm: null, weightGrams: 640, feedMlPerDay: 75, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: "Eyes open" },
    { ageDays: 170, tailMm: 209, footMm: 123, headMm: 85, legMm: null, weightGrams: 780, feedMlPerDay: 90, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: null },
    { ageDays: 180, tailMm: 228, footMm: 133, headMm: 88, legMm: null, weightGrams: 950, feedMlPerDay: 100, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: "Fine fur visible on head" },
    { ageDays: 182, tailMm: 232, footMm: 135, headMm: 89, legMm: null, weightGrams: 990, feedMlPerDay: 100, stage: 'transition', milk: null, note: "75 mL 0.4 milk + 25 mL 0.6 milk" },
    { ageDays: 185, tailMm: 238, footMm: 138, headMm: 90, legMm: null, weightGrams: 1050, feedMlPerDay: 100, stage: 'transition', milk: null, note: "50 mL 0.4 milk + 50 mL 0.6 milk" },
    { ageDays: 188, tailMm: 244, footMm: 141, headMm: 91, legMm: null, weightGrams: 1110, feedMlPerDay: 100, stage: 'transition', milk: null, note: "25 mL 0.4 milk + 75 mL 0.6 milk" },
    { ageDays: 190, tailMm: 248, footMm: 143, headMm: 92, legMm: null, weightGrams: 1150, feedMlPerDay: 100, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.6", note: null },
    { ageDays: 200, tailMm: 268, footMm: 153, headMm: 96, legMm: null, weightGrams: 1350, feedMlPerDay: 110, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.6", note: null },
    { ageDays: 210, tailMm: 288, footMm: 163, headMm: 99, legMm: null, weightGrams: 1550, feedMlPerDay: 120, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.6", note: "Fine fur covering body" },
    { ageDays: 212, tailMm: 292, footMm: 165, headMm: 100, legMm: null, weightGrams: 1600, feedMlPerDay: 120, stage: 'transition', milk: null, note: "90 mL 0.6 milk + 30 mL >0.7 milk" },
    { ageDays: 215, tailMm: 298, footMm: 168, headMm: 101, legMm: null, weightGrams: 1675, feedMlPerDay: 120, stage: 'transition', milk: null, note: "60 mL 0.6 milk + 60 mL >0.7 milk" },
    { ageDays: 218, tailMm: 305, footMm: 171, headMm: 102, legMm: null, weightGrams: 1750, feedMlPerDay: 120, stage: 'transition', milk: null, note: "30 mL 0.6 milk + 90 mL >0.7 milk" },
    { ageDays: 220, tailMm: 309, footMm: 173, headMm: 103, legMm: null, weightGrams: 1800, feedMlPerDay: 120, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 230, tailMm: 329, footMm: 183, headMm: 106, legMm: null, weightGrams: 2070, feedMlPerDay: 135, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 240, tailMm: 350, footMm: 194, headMm: 109, legMm: null, weightGrams: 2350, feedMlPerDay: 145, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 250, tailMm: 371, footMm: 204, headMm: 112, legMm: null, weightGrams: 2700, feedMlPerDay: 155, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: "Emerging from pouch" },
    { ageDays: 260, tailMm: 392, footMm: 214, headMm: 115, legMm: null, weightGrams: 3150, feedMlPerDay: 165, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 270, tailMm: 414, footMm: 224, headMm: 118, legMm: null, weightGrams: 3600, feedMlPerDay: 185, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 280, tailMm: 436, footMm: 234, headMm: 121, legMm: null, weightGrams: 4100, feedMlPerDay: 200, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: "Incisors through gums" },
    { ageDays: 290, tailMm: 458, footMm: 244, headMm: 123, legMm: null, weightGrams: 4600, feedMlPerDay: 220, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 300, tailMm: 480, footMm: 254, headMm: 126, legMm: null, weightGrams: 5100, feedMlPerDay: 240, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 310, tailMm: 495, footMm: 259, headMm: 128, legMm: null, weightGrams: 5600, feedMlPerDay: 250, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 320, tailMm: 510, footMm: 264, headMm: 130, legMm: null, weightGrams: 6100, feedMlPerDay: 260, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: "Fully out of pouch" },
    { ageDays: 330, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 240, stage: 'weaning', milk: null, note: "Growth rate now about 50g per day; feed volume now depends on amount of solids consumed" },
    { ageDays: 360, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 180, stage: 'weaning', milk: null, note: null },
    { ageDays: 390, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 120, stage: 'weaning', milk: null, note: "Gradually introduce solid food (such as Wombaroo Kangaroo Pellets) and reduce milk intake" },
    { ageDays: 420, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 60, stage: 'weaning', milk: null, note: null },
    { ageDays: 450, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 0, stage: 'weaning', milk: null, note: "Fully weaned" },
  ],
};

export const SWAMP_WALLABY: WombarooSpeciesChart = {
  id: 'swamp-wallaby',
  name: "Swamp Wallaby",
  scientificName: "Wallabia bicolor",
  source: "Wombaroo, 'Swamp Wallaby Growth & Feeding Chart' (2026)",
  sourceUrl: 'https://wombaroo.com.au/wp-content/uploads/2026/11/swamp-wallaby-growth-feeding-chart.pdf',
  speciesNames: ["swamp wallaby", "wallabia bicolor"],
  milks: ["Wombaroo Kangaroo Milk Replacer <0.4", "Wombaroo Kangaroo Milk Replacer 0.4", "Wombaroo Kangaroo Milk Replacer 0.6", "Wombaroo Kangaroo Milk Replacer >0.7"],
  chartNote: null,
  rows: [
    { ageDays: 60, tailMm: null, footMm: 23, headMm: 32, legMm: null, weightGrams: 40, feedMlPerDay: 12, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: null },
    { ageDays: 70, tailMm: null, footMm: 27, headMm: 36, legMm: null, weightGrams: 50, feedMlPerDay: 14, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: null },
    { ageDays: 80, tailMm: null, footMm: 32, headMm: 40, legMm: null, weightGrams: 65, feedMlPerDay: 17, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: null },
    { ageDays: 90, tailMm: null, footMm: 37, headMm: 44, legMm: null, weightGrams: 90, feedMlPerDay: 22, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: null },
    { ageDays: 100, tailMm: null, footMm: 42, headMm: 48, legMm: null, weightGrams: 115, feedMlPerDay: 24, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: null },
    { ageDays: 102, tailMm: null, footMm: 43, headMm: 49, legMm: null, weightGrams: 119, feedMlPerDay: 24, stage: 'transition', milk: null, note: "18 mL <0.4 milk + 6 mL 0.4 milk" },
    { ageDays: 105, tailMm: null, footMm: 45, headMm: 50, legMm: null, weightGrams: 126, feedMlPerDay: 24, stage: 'transition', milk: null, note: "12 mL <0.4 milk + 12 mL 0.4 milk" },
    { ageDays: 108, tailMm: null, footMm: 47, headMm: 51, legMm: null, weightGrams: 136, feedMlPerDay: 24, stage: 'transition', milk: null, note: "6 mL <0.4 milk + 18 mL 0.4 milk" },
    { ageDays: 110, tailMm: null, footMm: 48, headMm: 52, legMm: null, weightGrams: 145, feedMlPerDay: 24, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: null },
    { ageDays: 120, tailMm: null, footMm: 56, headMm: 56, legMm: null, weightGrams: 190, feedMlPerDay: 31, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: null },
    { ageDays: 130, tailMm: null, footMm: 65, headMm: 60, legMm: null, weightGrams: 240, feedMlPerDay: 36, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: "Eyes opening" },
    { ageDays: 140, tailMm: null, footMm: 74, headMm: 64, legMm: null, weightGrams: 300, feedMlPerDay: 45, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: null },
    { ageDays: 150, tailMm: null, footMm: 82, headMm: 68, legMm: null, weightGrams: 370, feedMlPerDay: 50, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: null },
    { ageDays: 152, tailMm: null, footMm: 84, headMm: 69, legMm: null, weightGrams: 380, feedMlPerDay: 50, stage: 'transition', milk: null, note: "40 mL 0.4 milk + 10 mL 0.6 milk" },
    { ageDays: 155, tailMm: null, footMm: 86, headMm: 70, legMm: null, weightGrams: 405, feedMlPerDay: 50, stage: 'transition', milk: null, note: "25 mL 0.4 milk + 25 mL 0.6 milk" },
    { ageDays: 158, tailMm: null, footMm: 88, headMm: 71, legMm: null, weightGrams: 430, feedMlPerDay: 50, stage: 'transition', milk: null, note: "10 mL 0.4 milk + 40 mL 0.6 milk" },
    { ageDays: 160, tailMm: null, footMm: 90, headMm: 72, legMm: null, weightGrams: 450, feedMlPerDay: 50, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.6", note: null },
    { ageDays: 170, tailMm: null, footMm: 99, headMm: 76, legMm: null, weightGrams: 550, feedMlPerDay: 60, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.6", note: null },
    { ageDays: 180, tailMm: null, footMm: 106, headMm: 79, legMm: null, weightGrams: 670, feedMlPerDay: 65, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.6", note: "Fine hair covering" },
    { ageDays: 182, tailMm: null, footMm: 107, headMm: 80, legMm: null, weightGrams: 695, feedMlPerDay: 65, stage: 'transition', milk: null, note: "50 mL 0.6 milk + 15 mL >0.7 milk" },
    { ageDays: 185, tailMm: null, footMm: 109, headMm: 81, legMm: null, weightGrams: 735, feedMlPerDay: 65, stage: 'transition', milk: null, note: "30 mL 0.6 milk + 35 mL >0.7 milk" },
    { ageDays: 188, tailMm: null, footMm: 111, headMm: 81, legMm: null, weightGrams: 785, feedMlPerDay: 65, stage: 'transition', milk: null, note: "15 mL 0.6 milk + 50 mL >0.7 milk" },
    { ageDays: 190, tailMm: null, footMm: 112, headMm: 82, legMm: null, weightGrams: 820, feedMlPerDay: 65, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 200, tailMm: null, footMm: 119, headMm: 84, legMm: null, weightGrams: 1000, feedMlPerDay: 75, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 210, tailMm: null, footMm: 125, headMm: 86, legMm: null, weightGrams: 1180, feedMlPerDay: 85, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: "Emerging from pouch" },
    { ageDays: 220, tailMm: null, footMm: 131, headMm: 88, legMm: null, weightGrams: 1370, feedMlPerDay: 100, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 230, tailMm: null, footMm: 137, headMm: 90, legMm: null, weightGrams: 1580, feedMlPerDay: 110, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 240, tailMm: null, footMm: 142, headMm: 92, legMm: null, weightGrams: 1830, feedMlPerDay: 120, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 250, tailMm: null, footMm: 145, headMm: 94, legMm: null, weightGrams: 2100, feedMlPerDay: 135, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 260, tailMm: null, footMm: 148, headMm: 96, legMm: null, weightGrams: 2350, feedMlPerDay: 145, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: "Fully out of pouch" },
    { ageDays: 270, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 125, stage: 'weaning', milk: null, note: "Growth rate now about 25g per day; feed volume now depends on amount of solids consumed" },
    { ageDays: 280, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 100, stage: 'weaning', milk: null, note: null },
    { ageDays: 300, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 60, stage: 'weaning', milk: null, note: "Gradually introduce solid food (such as Wombaroo Kangaroo Pellets) and reduce milk intake" },
    { ageDays: 320, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 30, stage: 'weaning', milk: null, note: null },
    { ageDays: 340, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 0, stage: 'weaning', milk: null, note: "Fully weaned" },
  ],
};

export const RED_NECKED_WALLABY: WombarooSpeciesChart = {
  id: 'red-necked-wallaby',
  name: "Red-necked or Bennett's Wallaby",
  scientificName: "Macropus rufogriseus",
  source: "Wombaroo, 'Red-necked or Bennett's Wallaby Growth & Feeding Chart' (2026)",
  sourceUrl: 'https://wombaroo.com.au/wp-content/uploads/2026/11/red-necked-bennetts-wallaby-growth-feeding-chart.pdf',
  speciesNames: ["red-necked wallaby", "bennett's wallaby", "bennetts wallaby", "red-necked or bennett's wallaby", "macropus rufogriseus", "notamacropus rufogriseus"],
  milks: ["Wombaroo Kangaroo Milk Replacer <0.4", "Wombaroo Kangaroo Milk Replacer 0.4", "Wombaroo Kangaroo Milk Replacer 0.6", "Wombaroo Kangaroo Milk Replacer >0.7"],
  chartNote: null,
  rows: [
    { ageDays: 60, tailMm: 48, footMm: 23, headMm: null, legMm: null, weightGrams: 50, feedMlPerDay: 14, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: "Whiskers present" },
    { ageDays: 70, tailMm: 59, footMm: 28, headMm: null, legMm: null, weightGrams: 65, feedMlPerDay: 17, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: null },
    { ageDays: 80, tailMm: 69, footMm: 33, headMm: null, legMm: null, weightGrams: 85, feedMlPerDay: 21, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: null },
    { ageDays: 90, tailMm: 80, footMm: 38, headMm: null, legMm: null, weightGrams: 105, feedMlPerDay: 24, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: null },
    { ageDays: 100, tailMm: 90, footMm: 44, headMm: null, legMm: null, weightGrams: 130, feedMlPerDay: 28, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: null },
    { ageDays: 110, tailMm: 101, footMm: 51, headMm: null, legMm: null, weightGrams: 160, feedMlPerDay: 32, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer <0.4", note: null },
    { ageDays: 112, tailMm: 104, footMm: 53, headMm: null, legMm: null, weightGrams: 170, feedMlPerDay: 32, stage: 'transition', milk: null, note: "24 mL <0.4 milk + 8 mL 0.4 milk" },
    { ageDays: 115, tailMm: 108, footMm: 55, headMm: null, legMm: null, weightGrams: 185, feedMlPerDay: 32, stage: 'transition', milk: null, note: "16 mL <0.4 milk + 16 mL 0.4 milk" },
    { ageDays: 118, tailMm: 112, footMm: 57, headMm: null, legMm: null, weightGrams: 200, feedMlPerDay: 32, stage: 'transition', milk: null, note: "8 mL <0.4 milk + 24 mL 0.4 milk" },
    { ageDays: 120, tailMm: 115, footMm: 59, headMm: null, legMm: null, weightGrams: 210, feedMlPerDay: 32, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: null },
    { ageDays: 130, tailMm: 128, footMm: 67, headMm: null, legMm: null, weightGrams: 260, feedMlPerDay: 38, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: null },
    { ageDays: 140, tailMm: 142, footMm: 75, headMm: null, legMm: null, weightGrams: 320, feedMlPerDay: 47, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: "Eyes opening" },
    { ageDays: 150, tailMm: 158, footMm: 83, headMm: null, legMm: null, weightGrams: 390, feedMlPerDay: 55, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: null },
    { ageDays: 160, tailMm: 177, footMm: 92, headMm: null, legMm: null, weightGrams: 470, feedMlPerDay: 60, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.4", note: null },
    { ageDays: 162, tailMm: 181, footMm: 93, headMm: null, legMm: null, weightGrams: 488, feedMlPerDay: 60, stage: 'transition', milk: null, note: "45 mL 0.4 milk + 15 mL 0.6 milk" },
    { ageDays: 165, tailMm: 187, footMm: 96, headMm: null, legMm: null, weightGrams: 515, feedMlPerDay: 60, stage: 'transition', milk: null, note: "30 mL 0.4 milk + 30 mL 0.6 milk" },
    { ageDays: 168, tailMm: 192, footMm: 98, headMm: null, legMm: null, weightGrams: 542, feedMlPerDay: 60, stage: 'transition', milk: null, note: "15 mL 0.4 milk + 45 mL 0.6 milk" },
    { ageDays: 170, tailMm: 196, footMm: 100, headMm: null, legMm: null, weightGrams: 560, feedMlPerDay: 60, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.6", note: "First incisors through gums" },
    { ageDays: 180, tailMm: 217, footMm: 110, headMm: null, legMm: null, weightGrams: 660, feedMlPerDay: 65, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.6", note: null },
    { ageDays: 190, tailMm: 239, footMm: 120, headMm: null, legMm: null, weightGrams: 780, feedMlPerDay: 72, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer 0.6", note: "Fine hair covering" },
    { ageDays: 192, tailMm: 243, footMm: 122, headMm: null, legMm: null, weightGrams: 808, feedMlPerDay: 72, stage: 'transition', milk: null, note: "54 mL 0.6 milk + 18 mL >0.7 milk" },
    { ageDays: 195, tailMm: 250, footMm: 125, headMm: null, legMm: null, weightGrams: 853, feedMlPerDay: 72, stage: 'transition', milk: null, note: "36 mL 0.6 milk + 36 mL >0.7 milk" },
    { ageDays: 198, tailMm: 258, footMm: 128, headMm: null, legMm: null, weightGrams: 898, feedMlPerDay: 72, stage: 'transition', milk: null, note: "18 mL 0.6 milk + 54 mL >0.7 milk" },
    { ageDays: 200, tailMm: 263, footMm: 130, headMm: null, legMm: null, weightGrams: 930, feedMlPerDay: 72, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 210, tailMm: 289, footMm: 140, headMm: null, legMm: null, weightGrams: 1100, feedMlPerDay: 80, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 220, tailMm: 319, footMm: 148, headMm: null, legMm: null, weightGrams: 1310, feedMlPerDay: 95, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: "Emerging from pouch" },
    { ageDays: 230, tailMm: 350, footMm: 156, headMm: null, legMm: null, weightGrams: 1540, feedMlPerDay: 105, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 240, tailMm: 378, footMm: 163, headMm: null, legMm: null, weightGrams: 1770, feedMlPerDay: 120, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 250, tailMm: 403, footMm: 168, headMm: null, legMm: null, weightGrams: 2000, feedMlPerDay: 130, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 260, tailMm: 415, footMm: 174, headMm: null, legMm: null, weightGrams: 2250, feedMlPerDay: 140, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 270, tailMm: 428, footMm: 179, headMm: null, legMm: null, weightGrams: 2500, feedMlPerDay: 150, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: null },
    { ageDays: 280, tailMm: 440, footMm: 183, headMm: null, legMm: null, weightGrams: 2750, feedMlPerDay: 155, stage: 'milk', milk: "Wombaroo Kangaroo Milk Replacer >0.7", note: "Fully out of pouch" },
    { ageDays: 290, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 140, stage: 'weaning', milk: null, note: "Growth rate now about 25g per day; feed volume now depends on amount of solids consumed" },
    { ageDays: 310, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 100, stage: 'weaning', milk: null, note: null },
    { ageDays: 330, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 60, stage: 'weaning', milk: null, note: "Gradually introduce solid food (such as Wombaroo Kangaroo Pellets) and reduce milk intake" },
    { ageDays: 350, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 30, stage: 'weaning', milk: null, note: null },
    { ageDays: 370, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 0, stage: 'weaning', milk: null, note: "Fully weaned" },
  ],
};

export const COMMON_WOMBAT: WombarooSpeciesChart = {
  id: 'common-wombat',
  name: "Common Wombat",
  scientificName: "Vombatus ursinus",
  source: "Wombaroo, 'Common Wombat Growth & Feeding Chart' (2026)",
  sourceUrl: 'https://wombaroo.com.au/wp-content/uploads/2026/11/common-wombat-growth-feeding-chart.pdf',
  speciesNames: ["common wombat", "bare-nosed wombat", "bare nosed wombat", "vombatus ursinus"],
  milks: ["Wombaroo Wombat Milk Replacer <0.4", "Wombaroo Wombat Milk Replacer 0.4", "Wombaroo Wombat Milk Replacer >0.6"],
  chartNote: null,
  rows: [
    { ageDays: 80, tailMm: null, footMm: 21, headMm: 46, legMm: null, weightGrams: 85, feedMlPerDay: 21, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer <0.4", note: null },
    { ageDays: 90, tailMm: null, footMm: 23, headMm: 51, legMm: null, weightGrams: 120, feedMlPerDay: 27, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer <0.4", note: null },
    { ageDays: 100, tailMm: null, footMm: 25, headMm: 56, legMm: null, weightGrams: 180, feedMlPerDay: 36, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer <0.4", note: null },
    { ageDays: 110, tailMm: null, footMm: 27, headMm: 61, legMm: null, weightGrams: 270, feedMlPerDay: 50, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer <0.4", note: "Incisors present, eyelashes growing" },
    { ageDays: 112, tailMm: null, footMm: 27, headMm: 62, legMm: null, weightGrams: 290, feedMlPerDay: 50, stage: 'transition', milk: null, note: "35 mL <0.4 milk + 15 mL 0.4 milk" },
    { ageDays: 115, tailMm: null, footMm: 28, headMm: 64, legMm: null, weightGrams: 320, feedMlPerDay: 50, stage: 'transition', milk: null, note: "25 mL <0.4 milk + 25 mL 0.4 milk" },
    { ageDays: 118, tailMm: null, footMm: 29, headMm: 65, legMm: null, weightGrams: 355, feedMlPerDay: 50, stage: 'transition', milk: null, note: "15 mL <0.4 milk + 35 mL 0.4 milk" },
    { ageDays: 120, tailMm: null, footMm: 29, headMm: 66, legMm: null, weightGrams: 380, feedMlPerDay: 50, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer 0.4", note: null },
    { ageDays: 130, tailMm: null, footMm: 31, headMm: 71, legMm: null, weightGrams: 510, feedMlPerDay: 60, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer 0.4", note: "Eyes opening" },
    { ageDays: 140, tailMm: null, footMm: 33, headMm: 76, legMm: null, weightGrams: 650, feedMlPerDay: 70, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer 0.4", note: null },
    { ageDays: 150, tailMm: null, footMm: 35, headMm: 81, legMm: null, weightGrams: 800, feedMlPerDay: 85, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer 0.4", note: "Fine fur visible" },
    { ageDays: 160, tailMm: null, footMm: 37, headMm: 86, legMm: null, weightGrams: 960, feedMlPerDay: 100, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer 0.4", note: null },
    { ageDays: 165, tailMm: null, footMm: 38, headMm: 89, legMm: null, weightGrams: 1050, feedMlPerDay: 100, stage: 'transition', milk: null, note: "75 mL 0.4 milk + 25 mL >0.6 milk" },
    { ageDays: 170, tailMm: null, footMm: 39, headMm: 91, legMm: null, weightGrams: 1140, feedMlPerDay: 100, stage: 'transition', milk: null, note: "50 mL 0.4 milk + 50 mL >0.6 milk" },
    { ageDays: 175, tailMm: null, footMm: 40, headMm: 94, legMm: null, weightGrams: 1240, feedMlPerDay: 100, stage: 'transition', milk: null, note: "25 mL 0.4 milk + 75 mL >0.6 milk" },
    { ageDays: 180, tailMm: null, footMm: 41, headMm: 96, legMm: null, weightGrams: 1340, feedMlPerDay: 100, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer >0.6", note: null },
    { ageDays: 190, tailMm: null, footMm: 43, headMm: 100, legMm: null, weightGrams: 1580, feedMlPerDay: 110, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer >0.6", note: null },
    { ageDays: 200, tailMm: null, footMm: 45, headMm: 105, legMm: null, weightGrams: 1880, feedMlPerDay: 120, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer >0.6", note: null },
    { ageDays: 210, tailMm: null, footMm: 47, headMm: 110, legMm: null, weightGrams: 2200, feedMlPerDay: 135, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer >0.6", note: null },
    { ageDays: 220, tailMm: null, footMm: 49, headMm: 115, legMm: null, weightGrams: 2520, feedMlPerDay: 150, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer >0.6", note: "Emerging from pouch" },
    { ageDays: 230, tailMm: null, footMm: 51, headMm: 120, legMm: null, weightGrams: 2880, feedMlPerDay: 155, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer >0.6", note: "Thick Fur" },
    { ageDays: 240, tailMm: null, footMm: 53, headMm: 124, legMm: null, weightGrams: 3260, feedMlPerDay: 175, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer >0.6", note: null },
    { ageDays: 250, tailMm: null, footMm: 55, headMm: 128, legMm: null, weightGrams: 3660, feedMlPerDay: 190, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer >0.6", note: null },
    { ageDays: 260, tailMm: null, footMm: 57, headMm: 132, legMm: null, weightGrams: 4060, feedMlPerDay: 200, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer >0.6", note: null },
    { ageDays: 270, tailMm: null, footMm: 59, headMm: 136, legMm: null, weightGrams: 4500, feedMlPerDay: 220, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer >0.6", note: null },
    { ageDays: 280, tailMm: null, footMm: 61, headMm: 140, legMm: null, weightGrams: 4950, feedMlPerDay: 240, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer >0.6", note: null },
    { ageDays: 290, tailMm: null, footMm: 63, headMm: 144, legMm: null, weightGrams: 5400, feedMlPerDay: 250, stage: 'milk', milk: "Wombaroo Wombat Milk Replacer >0.6", note: "Fully emerged" },
    { ageDays: 300, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 240, stage: 'weaning', milk: null, note: "Growth rate now about 40g per day; feed volume now depends on amount of solids consumed" },
    { ageDays: 320, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 180, stage: 'weaning', milk: null, note: null },
    { ageDays: 340, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 120, stage: 'weaning', milk: null, note: "Gradually introduce solid food (such as Wombaroo Kangaroo Pellets) and reduce milk intake" },
    { ageDays: 360, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 60, stage: 'weaning', milk: null, note: null },
    { ageDays: 380, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 0, stage: 'weaning', milk: null, note: "Fully weaned (approx 8-10 kg)" },
  ],
};

export const SOUTHERN_KOALA: WombarooSpeciesChart = {
  id: 'southern-koala',
  name: "Koala - Larger / Southern Animals",
  scientificName: "Phascolarctos cinereus victor",
  source: "Wombaroo, 'Koala - Larger / Southern Animals Growth & Feeding Chart' (2026)",
  sourceUrl: 'https://wombaroo.com.au/wp-content/uploads/2026/11/koala-southern-growth-feeding-chart.pdf',
  speciesNames: ["koala", "southern koala", "phascolarctos cinereus", "phascolarctos cinereus victor"],
  milks: ["Wombaroo Koala Milk Replacer Early Lactation", "Wombaroo Koala Milk Replacer Late Lactation"],
  chartNote: "Wombaroo publishes separate charts for northern and southern koalas; this is the southern (larger animals) chart, used for Victorian koalas.",
  rows: [
    { ageDays: 60, tailMm: null, footMm: null, headMm: 28, legMm: null, weightGrams: 45, feedMlPerDay: 6, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Early Lactation", note: null },
    { ageDays: 70, tailMm: null, footMm: null, headMm: 31, legMm: null, weightGrams: 50, feedMlPerDay: 7, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Early Lactation", note: null },
    { ageDays: 80, tailMm: null, footMm: null, headMm: 35, legMm: null, weightGrams: 60, feedMlPerDay: 8, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Early Lactation", note: null },
    { ageDays: 90, tailMm: null, footMm: null, headMm: 37, legMm: null, weightGrams: 70, feedMlPerDay: 9, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Early Lactation", note: null },
    { ageDays: 100, tailMm: null, footMm: null, headMm: 40, legMm: null, weightGrams: 100, feedMlPerDay: 12, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Early Lactation", note: "First fur" },
    { ageDays: 110, tailMm: null, footMm: null, headMm: 43, legMm: null, weightGrams: 130, feedMlPerDay: 14, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Early Lactation", note: null },
    { ageDays: 120, tailMm: null, footMm: null, headMm: 46, legMm: null, weightGrams: 160, feedMlPerDay: 17, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Early Lactation", note: null },
    { ageDays: 130, tailMm: null, footMm: null, headMm: 48, legMm: null, weightGrams: 190, feedMlPerDay: 19, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Early Lactation", note: null },
    { ageDays: 140, tailMm: null, footMm: null, headMm: 51, legMm: null, weightGrams: 220, feedMlPerDay: 21, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Early Lactation", note: null },
    { ageDays: 150, tailMm: null, footMm: null, headMm: 54, legMm: null, weightGrams: 250, feedMlPerDay: 23, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Early Lactation", note: "Eyes open, head appears out of pouch" },
    { ageDays: 160, tailMm: null, footMm: null, headMm: 56, legMm: null, weightGrams: 310, feedMlPerDay: 27, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Early Lactation", note: null },
    { ageDays: 165, tailMm: null, footMm: null, headMm: 58, legMm: null, weightGrams: 345, feedMlPerDay: 28, stage: 'transition', milk: null, note: "21 mL Early + 7 mL Late" },
    { ageDays: 170, tailMm: null, footMm: null, headMm: 59, legMm: null, weightGrams: 380, feedMlPerDay: 28, stage: 'transition', milk: null, note: "14 mL Early + 14 mL Late" },
    { ageDays: 175, tailMm: null, footMm: null, headMm: 60, legMm: null, weightGrams: 415, feedMlPerDay: 28, stage: 'transition', milk: null, note: "7 mL Early + 21 mL Late" },
    { ageDays: 180, tailMm: null, footMm: null, headMm: 61, legMm: null, weightGrams: 450, feedMlPerDay: 28, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Late Lactation", note: "Fully-furred, front teeth erupted; nibbling leaves" },
    { ageDays: 190, tailMm: null, footMm: null, headMm: 64, legMm: null, weightGrams: 520, feedMlPerDay: 31, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Late Lactation", note: "Pap: follow specialist sourcing and safe-handling advice." },
    { ageDays: 200, tailMm: null, footMm: null, headMm: 67, legMm: null, weightGrams: 600, feedMlPerDay: 35, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Late Lactation", note: null },
    { ageDays: 210, tailMm: null, footMm: null, headMm: 70, legMm: null, weightGrams: 700, feedMlPerDay: 40, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Late Lactation", note: "Adult-type fur. Carried on mother's front." },
    { ageDays: 220, tailMm: null, footMm: null, headMm: 73, legMm: null, weightGrams: 820, feedMlPerDay: 44, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Late Lactation", note: null },
    { ageDays: 230, tailMm: null, footMm: null, headMm: 76, legMm: null, weightGrams: 950, feedMlPerDay: 49, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Late Lactation", note: null },
    { ageDays: 240, tailMm: null, footMm: null, headMm: 78, legMm: null, weightGrams: 1100, feedMlPerDay: 55, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Late Lactation", note: null },
    { ageDays: 250, tailMm: null, footMm: null, headMm: 80, legMm: null, weightGrams: 1230, feedMlPerDay: 60, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Late Lactation", note: "Fully-emerged. Carried on mother's back" },
    { ageDays: 260, tailMm: null, footMm: null, headMm: 82, legMm: null, weightGrams: 1360, feedMlPerDay: 64, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Late Lactation", note: null },
    { ageDays: 270, tailMm: null, footMm: null, headMm: 84, legMm: null, weightGrams: 1500, feedMlPerDay: 70, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Late Lactation", note: "Milk volume now depends on amount of leaf eaten" },
    { ageDays: 290, tailMm: null, footMm: null, headMm: 88, legMm: null, weightGrams: 1900, feedMlPerDay: 83, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Late Lactation", note: "150 g of leaf per day" },
    { ageDays: 310, tailMm: null, footMm: null, headMm: 93, legMm: null, weightGrams: 2250, feedMlPerDay: 95, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Late Lactation", note: null },
    { ageDays: 330, tailMm: null, footMm: null, headMm: 97, legMm: null, weightGrams: 2600, feedMlPerDay: 60, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Late Lactation", note: "Start weaning, 250 g of leaf per day" },
    { ageDays: 350, tailMm: null, footMm: null, headMm: 101, legMm: null, weightGrams: 2900, feedMlPerDay: 30, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Late Lactation", note: null },
    { ageDays: 370, tailMm: null, footMm: null, headMm: 104, legMm: null, weightGrams: 3200, feedMlPerDay: 0, stage: 'milk', milk: "Wombaroo Koala Milk Replacer Late Lactation", note: "Fully weaned, 300 g of leaf per day" },
  ],
};

export const COMMON_BRUSHTAIL_POSSUM: WombarooSpeciesChart = {
  id: 'common-brushtail-possum',
  name: "Common Brushtail Possum",
  scientificName: "Trichosurus vulpecula",
  source: "Wombaroo, 'Common Brushtail Possum Growth & Feeding Chart' (2026)",
  sourceUrl: 'https://wombaroo.com.au/wp-content/uploads/2026/11/common-brushtail-possum-growth-feeding-chart.pdf',
  speciesNames: ["common brushtail possum", "brushtail possum", "trichosurus vulpecula"],
  milks: ["Wombaroo Possum Milk Replacer <0.8", "Wombaroo Possum Milk Replacer >0.8"],
  chartNote: null,
  rows: [
    { ageDays: 80, tailMm: 67, footMm: 21, headMm: 36, legMm: null, weightGrams: 42, feedMlPerDay: 10, stage: 'milk', milk: "Wombaroo Possum Milk Replacer <0.8", note: null },
    { ageDays: 90, tailMm: 82, footMm: 26, headMm: 41, legMm: null, weightGrams: 58, feedMlPerDay: 13, stage: 'milk', milk: "Wombaroo Possum Milk Replacer <0.8", note: null },
    { ageDays: 100, tailMm: 98, footMm: 30, headMm: 45, legMm: null, weightGrams: 80, feedMlPerDay: 17, stage: 'milk', milk: "Wombaroo Possum Milk Replacer <0.8", note: "Fine fur visible" },
    { ageDays: 110, tailMm: 116, footMm: 35, headMm: 49, legMm: null, weightGrams: 105, feedMlPerDay: 20, stage: 'milk', milk: "Wombaroo Possum Milk Replacer <0.8", note: "Eyes opening" },
    { ageDays: 112, tailMm: 120, footMm: 36, headMm: 50, legMm: null, weightGrams: 112, feedMlPerDay: 20, stage: 'transition', milk: null, note: "15 mL <0.8 milk + 5 mL >0.8 milk" },
    { ageDays: 115, tailMm: 125, footMm: 38, headMm: 51, legMm: null, weightGrams: 125, feedMlPerDay: 20, stage: 'transition', milk: null, note: "10 mL <0.8 milk + 10 mL >0.8 milk" },
    { ageDays: 118, tailMm: 131, footMm: 40, headMm: 53, legMm: null, weightGrams: 140, feedMlPerDay: 20, stage: 'transition', milk: null, note: "5 mL <0.8 milk + 15 mL >0.8 milk" },
    { ageDays: 120, tailMm: 135, footMm: 41, headMm: 54, legMm: null, weightGrams: 150, feedMlPerDay: 20, stage: 'milk', milk: "Wombaroo Possum Milk Replacer >0.8", note: "Emerging from pouch" },
    { ageDays: 130, tailMm: 155, footMm: 47, headMm: 58, legMm: null, weightGrams: 210, feedMlPerDay: 26, stage: 'milk', milk: "Wombaroo Possum Milk Replacer >0.8", note: "Fully furred" },
    { ageDays: 140, tailMm: 168, footMm: 52, headMm: 61, legMm: null, weightGrams: 290, feedMlPerDay: 32, stage: 'milk', milk: "Wombaroo Possum Milk Replacer >0.8", note: null },
    { ageDays: 150, tailMm: 181, footMm: 56, headMm: 64, legMm: null, weightGrams: 390, feedMlPerDay: 40, stage: 'milk', milk: "Wombaroo Possum Milk Replacer >0.8", note: "Fully out of pouch" },
    { ageDays: 160, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 40, stage: 'weaning', milk: null, note: "Growth rate now about 7-15 g per day; feed volume now depends on amount of solids consumed" },
    { ageDays: 180, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 20, stage: 'weaning', milk: null, note: null },
    { ageDays: 200, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 0, stage: 'weaning', milk: null, note: "Fully weaned" },
    { ageDays: 250, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: null, stage: 'weaning', milk: null, note: "Release age" },
  ],
};

export const COMMON_RINGTAIL_POSSUM: WombarooSpeciesChart = {
  id: 'common-ringtail-possum',
  name: "Common Ringtail Possum",
  scientificName: "Pseudocheirus peregrinus",
  source: "Wombaroo, 'Common Ringtail Possum Growth & Feeding Chart' (2026)",
  sourceUrl: 'https://wombaroo.com.au/wp-content/uploads/2026/11/common-ringtail-possum-growth-feeding-chart.pdf',
  speciesNames: ["common ringtail possum", "ringtail possum", "pseudocheirus peregrinus"],
  milks: ["Wombaroo Possum Milk Replacer <0.8", "Wombaroo Possum Milk Replacer >0.8"],
  chartNote: "Wombaroo notes: \"The Western Ringtail (Pseudocheirus occidentalis) has a shorter pouch life and faster growth rate, first emerging from the pouch at about 95 days (125g), fully out of the pouch around 104 days (130-150g), and weaning at a heavier weight (approx.550g).\" This chart is for the Common Ringtail.",
  rows: [
    { ageDays: 60, tailMm: 75, footMm: null, headMm: 25, legMm: null, weightGrams: 35, feedMlPerDay: 9, stage: 'milk', milk: "Wombaroo Possum Milk Replacer <0.8", note: null },
    { ageDays: 70, tailMm: 90, footMm: null, headMm: 28, legMm: null, weightGrams: 38, feedMlPerDay: 10, stage: 'milk', milk: "Wombaroo Possum Milk Replacer <0.8", note: null },
    { ageDays: 80, tailMm: 105, footMm: null, headMm: 32, legMm: null, weightGrams: 42, feedMlPerDay: 10, stage: 'milk', milk: "Wombaroo Possum Milk Replacer <0.8", note: null },
    { ageDays: 90, tailMm: 120, footMm: null, headMm: 35, legMm: null, weightGrams: 52, feedMlPerDay: 12, stage: 'milk', milk: "Wombaroo Possum Milk Replacer <0.8", note: "Eyes opening" },
    { ageDays: 92, tailMm: 123, footMm: null, headMm: 35, legMm: null, weightGrams: 54, feedMlPerDay: 12, stage: 'transition', milk: null, note: "9 mL <0.8 milk + 3 mL >0.8 milk" },
    { ageDays: 95, tailMm: 128, footMm: null, headMm: 36, legMm: null, weightGrams: 57, feedMlPerDay: 12, stage: 'transition', milk: null, note: "6 mL <0.8 milk + 6 mL >0.8 milk" },
    { ageDays: 98, tailMm: 132, footMm: null, headMm: 37, legMm: null, weightGrams: 60, feedMlPerDay: 12, stage: 'transition', milk: null, note: "3 mL <0.8 milk + 9 mL >0.8 milk" },
    { ageDays: 100, tailMm: 135, footMm: null, headMm: 38, legMm: null, weightGrams: 62, feedMlPerDay: 12, stage: 'milk', milk: "Wombaroo Possum Milk Replacer >0.8", note: null },
    { ageDays: 110, tailMm: 150, footMm: null, headMm: 41, legMm: null, weightGrams: 74, feedMlPerDay: 12, stage: 'milk', milk: "Wombaroo Possum Milk Replacer >0.8", note: "Emerging from pouch" },
    { ageDays: 120, tailMm: 165, footMm: null, headMm: 45, legMm: null, weightGrams: 90, feedMlPerDay: 14, stage: 'milk', milk: "Wombaroo Possum Milk Replacer >0.8", note: null },
    { ageDays: 130, tailMm: 180, footMm: null, headMm: 48, legMm: null, weightGrams: 110, feedMlPerDay: 16, stage: 'milk', milk: "Wombaroo Possum Milk Replacer >0.8", note: "Fully out of pouch" },
    { ageDays: 140, tailMm: 195, footMm: null, headMm: 51, legMm: null, weightGrams: 135, feedMlPerDay: 18, stage: 'milk', milk: "Wombaroo Possum Milk Replacer >0.8", note: null },
    { ageDays: 160, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 12, stage: 'weaning', milk: null, note: "Growth rate now about 3-6g per day; eating significant leaf" },
    { ageDays: 180, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 0, stage: 'weaning', milk: null, note: "Fully weaned (approx 310 g)" },
    { ageDays: 210, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: null, stage: 'weaning', milk: null, note: "Release age (approx 490 g)" },
  ],
};

export const SUGAR_GLIDER: WombarooSpeciesChart = {
  id: 'sugar-glider',
  name: "Sugar Glider",
  scientificName: "Petaurus breviceps",
  source: "Wombaroo, 'Sugar Glider Growth & Feeding Chart' (2026)",
  sourceUrl: 'https://wombaroo.com.au/wp-content/uploads/2026/11/sugar-glider-growth-feeding-chart.pdf',
  speciesNames: ["sugar glider", "petaurus breviceps"],
  milks: ["Wombaroo Possum Milk Replacer <0.8", "Wombaroo Sugar Glider Milk Replacer"],
  chartNote: null,
  rows: [
    { ageDays: 40, tailMm: null, footMm: null, headMm: 17, legMm: 12, weightGrams: 3, feedMlPerDay: 1.4, stage: 'milk', milk: "Wombaroo Possum Milk Replacer <0.8", note: "Pink skin, eyeslits present" },
    { ageDays: 50, tailMm: null, footMm: null, headMm: 21, legMm: 15, weightGrams: 6, feedMlPerDay: 2.4, stage: 'milk', milk: "Wombaroo Possum Milk Replacer <0.8", note: "Skin darkening" },
    { ageDays: 52, tailMm: null, footMm: null, headMm: 21, legMm: 16, weightGrams: 7, feedMlPerDay: 3, stage: 'transition', milk: null, note: "2 mL <0.8 milk + 1 mL Sugar Glider Milk Replacer" },
    { ageDays: 55, tailMm: null, footMm: null, headMm: 22, legMm: 18, weightGrams: 9, feedMlPerDay: 3, stage: 'transition', milk: null, note: "1.5 mL <0.8 milk + 1.5 mL Sugar Glider Milk Replacer" },
    { ageDays: 58, tailMm: null, footMm: null, headMm: 23, legMm: 19, weightGrams: 10, feedMlPerDay: 3, stage: 'transition', milk: null, note: "1 mL <0.8 milk + 2 mL Sugar Glider Milk Replacer" },
    { ageDays: 60, tailMm: null, footMm: null, headMm: 23, legMm: 20, weightGrams: 12, feedMlPerDay: 3, stage: 'milk', milk: "Wombaroo Sugar Glider Milk Replacer", note: "Emerging from pouch, finely furred" },
    { ageDays: 70, tailMm: null, footMm: null, headMm: 26, legMm: 25, weightGrams: 22, feedMlPerDay: 5, stage: 'milk', milk: "Wombaroo Sugar Glider Milk Replacer", note: "Eyes opening, fully furred" },
    { ageDays: 80, tailMm: null, footMm: null, headMm: 29, legMm: 30, weightGrams: 33, feedMlPerDay: 7, stage: 'milk', milk: "Wombaroo Sugar Glider Milk Replacer", note: "Fully out of pouch (left in nest)" },
    { ageDays: 90, tailMm: null, footMm: null, headMm: 32, legMm: 35, weightGrams: 44, feedMlPerDay: 8, stage: 'milk', milk: "Wombaroo Sugar Glider Milk Replacer", note: null },
    { ageDays: 100, tailMm: null, footMm: null, headMm: 35, legMm: 39, weightGrams: 54, feedMlPerDay: 9, stage: 'milk', milk: "Wombaroo Sugar Glider Milk Replacer", note: "Emerging from nest" },
    { ageDays: 120, tailMm: null, footMm: null, headMm: null, legMm: null, weightGrams: null, feedMlPerDay: 0, stage: 'weaning', milk: null, note: "Growth rate now around 1g per day; fully weaned (approx 75-90 g)" },
  ],
};

export const WOMBAROO_MARSUPIAL_CHARTS: WombarooSpeciesChart[] = [
  EASTERN_GREY_KANGAROO,
  SWAMP_WALLABY,
  RED_NECKED_WALLABY,
  COMMON_WOMBAT,
  SOUTHERN_KOALA,
  COMMON_BRUSHTAIL_POSSUM,
  COMMON_RINGTAIL_POSSUM,
  SUGAR_GLIDER,
];

/** The Wombaroo marsupial chart for an app species name, or null. */
export function wombarooMarsupialChartFor(species: string | null | undefined): WombarooSpeciesChart | null {
  if (!species) return null;
  const s = species.trim().toLowerCase();
  return WOMBAROO_MARSUPIAL_CHARTS.find((c) => c.speciesNames.includes(s)) ?? null;
}

/** Growth reference points (measured rows only; weaning rows have no measurements). */
export function wombarooMarsupialReference(chart: WombarooSpeciesChart): GrowthReferencePoint[] {
  return chart.rows
    .filter((r) => r.weightGrams != null)
    .map((r) => ({
      ageDays: r.ageDays,
      weightGrams: r.weightGrams,
      headLengthMm: r.headMm,
      earLengthMm: null,
      armLengthMm: null,
      legLengthMm: r.legMm,
      footLengthMm: r.footMm,
      tailLengthMm: r.tailMm,
      bodyLengthMm: null,
      wingLengthMm: null,
    }));
}

export type WombarooFeedLookup =
  | { kind: 'below-chart'; firstRow: WombarooChartRow }
  | { kind: 'row'; row: WombarooChartRow; nextRow: WombarooChartRow | null }
  | { kind: 'past-measured'; lastMeasured: WombarooChartRow; weaningRows: WombarooChartRow[] };

/**
 * Wombaroo's printed row for a joey's weight: the last printed row whose
 * weight is at or below the joey's weight. No interpolation: the carer sees
 * exactly the row Wombaroo printed, plus the next row for context.
 */
export function wombarooRowForWeight(chart: WombarooSpeciesChart, weightGrams: number): WombarooFeedLookup | null {
  if (!Number.isFinite(weightGrams) || weightGrams <= 0) return null;
  const measured = chart.rows.filter((r) => r.weightGrams != null);
  const weaningRows = chart.rows.filter((r) => r.weightGrams == null);
  if (measured.length === 0) return null;
  if (weightGrams < measured[0].weightGrams!) return { kind: 'below-chart', firstRow: measured[0] };
  const last = measured[measured.length - 1];
  if (weightGrams > last.weightGrams! && weaningRows.length > 0) {
    return { kind: 'past-measured', lastMeasured: last, weaningRows };
  }
  let idx = 0;
  for (let i = 0; i < measured.length; i++) if (measured[i].weightGrams! <= weightGrams) idx = i;
  return { kind: 'row', row: measured[idx], nextRow: measured[idx + 1] ?? null };
}

/** Measurements that can be used to estimate age, as printed on the charts. */
export type AgeMeasurement = 'headMm' | 'footMm' | 'tailMm' | 'legMm';
export const AGE_MEASUREMENT_LABELS: Record<AgeMeasurement, string> = {
  headMm: 'Head length',
  footMm: 'Foot length',
  tailMm: 'Tail length',
  legMm: 'Leg length',
};

/** The measurements this chart prints, head first (Wombaroo: the most accurate). */
export function ageMeasurementsFor(chart: WombarooSpeciesChart): AgeMeasurement[] {
  return (['headMm', 'footMm', 'tailMm', 'legMm'] as const).filter((f) => chart.rows.some((r) => r[f] != null));
}

export type AgeEstimate =
  | { kind: 'estimate'; ageDays: number; exact: boolean }
  | { kind: 'below-chart'; firstMm: number; firstAgeDays: number }
  | { kind: 'above-chart'; lastMm: number; lastAgeDays: number };

/**
 * Estimate age from one body measurement. Straight line between the two
 * printed rows either side (the same way the growth curves are drawn).
 * Never extrapolates: outside the printed range it says so instead.
 */
export function estimateAgeFromMeasurement(
  chart: WombarooSpeciesChart,
  field: AgeMeasurement,
  mm: number
): AgeEstimate | null {
  if (!Number.isFinite(mm) || mm <= 0) return null;
  const pts = chart.rows.filter((r) => r[field] != null).map((r) => ({ age: r.ageDays, v: r[field] as number }));
  if (pts.length < 2) return null;
  if (mm < pts[0].v) return { kind: 'below-chart', firstMm: pts[0].v, firstAgeDays: pts[0].age };
  const last = pts[pts.length - 1];
  if (mm > last.v) return { kind: 'above-chart', lastMm: last.v, lastAgeDays: last.age };
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].v === mm) {
      // Several printed ages can share a value (e.g. ringtail head 35 mm at days 90 and 92): use the earliest.
      return { kind: 'estimate', ageDays: pts[i].age, exact: true };
    }
    if (i < pts.length - 1 && mm > pts[i].v && mm < pts[i + 1].v) {
      const f = (mm - pts[i].v) / (pts[i + 1].v - pts[i].v);
      return { kind: 'estimate', ageDays: Math.round(pts[i].age + f * (pts[i + 1].age - pts[i].age)), exact: false };
    }
  }
  return null;
}

export type WombarooAgeLookup =
  | { kind: 'below-chart'; firstRow: WombarooChartRow }
  | { kind: 'row'; row: WombarooChartRow; nextRow: WombarooChartRow | null };

/** Wombaroo's printed row for an age: the last printed row at or before that age. Used to choose the milk. */
export function wombarooRowForAge(chart: WombarooSpeciesChart, ageDays: number): WombarooAgeLookup | null {
  if (!Number.isFinite(ageDays) || ageDays < 0) return null;
  if (ageDays < chart.rows[0].ageDays) return { kind: 'below-chart', firstRow: chart.rows[0] };
  let idx = 0;
  for (let i = 0; i < chart.rows.length; i++) if (chart.rows[i].ageDays <= ageDays) idx = i;
  return { kind: 'row', row: chart.rows[idx], nextRow: chart.rows[idx + 1] ?? null };
}

/** Typical weight Wombaroo prints for an age (the row at or before it), for comparing a joey's actual weight. */
export function typicalWeightForAge(chart: WombarooSpeciesChart, ageDays: number): WombarooChartRow | null {
  const measured = chart.rows.filter((r) => r.weightGrams != null && r.ageDays <= ageDays);
  return measured.length ? measured[measured.length - 1] : null;
}
