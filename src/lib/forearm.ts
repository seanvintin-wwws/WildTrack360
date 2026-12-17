/**
 * Left and right forearms, and the measurements taken when an animal arrives.
 * Pure and safe to import on the client.
 *
 * `armLengthMm` stays the one forearm that charts, age estimates and feed
 * alerts read. The sides are stored next to it. The right wing is the standard
 * one to measure, and the left is used when the right is injured (Flying-fox
 * Manual v4, section 3.009, p. 307), so right wins when both are recorded.
 */

export interface ForearmSides {
  leftForearmMm?: number | null;
  rightForearmMm?: number | null;
}

/** The forearm the rest of the app should use: right if measured, else left. */
export function forearmInUse({ leftForearmMm, rightForearmMm }: ForearmSides): number | null {
  return rightForearmMm ?? leftForearmMm ?? null;
}

/** "L 71 · R 70", or null when no side was recorded. */
export function forearmSidesLabel({ leftForearmMm, rightForearmMm }: ForearmSides): string | null {
  const parts = [
    leftForearmMm != null ? `L ${leftForearmMm}` : null,
    rightForearmMm != null ? `R ${rightForearmMm}` : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : null;
}

/**
 * Forearm columns to write for a correction, keeping `armLengthMm` in step with
 * the sides. A correction that only knows about the single forearm updates the
 * side it came from.
 */
export function forearmCorrection(
  before: ForearmSides,
  change: ForearmSides & { armLengthMm?: number | null }
): ForearmSides & { armLengthMm?: number | null } {
  if (change.leftForearmMm !== undefined || change.rightForearmMm !== undefined) {
    const sides = {
      leftForearmMm:
        change.leftForearmMm !== undefined ? change.leftForearmMm : (before.leftForearmMm ?? null),
      rightForearmMm:
        change.rightForearmMm !== undefined
          ? change.rightForearmMm
          : (before.rightForearmMm ?? null),
    };
    return { ...sides, armLengthMm: forearmInUse(sides) };
  }
  if (change.armLengthMm === undefined) return {};
  const { armLengthMm } = change;
  if (armLengthMm === null) return { armLengthMm, leftForearmMm: null, rightForearmMm: null };
  if (before.rightForearmMm != null) return { armLengthMm, rightForearmMm: armLengthMm };
  if (before.leftForearmMm != null) return { armLengthMm, leftForearmMm: armLengthMm };
  return { armLengthMm };
}

/** Flying-foxes and microbats, from the common or scientific name. */
export function isBatSpecies(name: string | null | undefined): boolean {
  return /\bbats?\b|flying[\s-]?fox|\bmyotis\b|pipistrelle|\b(pteropus|eptesicus|mormopterus)\b/i.test(name ?? '');
}
