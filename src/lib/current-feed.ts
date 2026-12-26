import { FEED_ALERT_CONFIGS } from './feed-alerts-config';
import { FEED_TIMES, FORMULA_LABEL, assessFeed, describeAssessment, statusNote, sydneyDate, weightNote } from './feed-alerts';

export interface CurrentFeed {
  /** e.g. "52 mL/day, 4 feeds: 13 mL" */
  plan: string;
  times: string | null;
  formula: string;
  ageDays: number;
  /** Weaned and doing well. False while a pup is held on milk. */
  weaned: boolean;
  /** Why it isn't simply the chart for the pup's age, and its latest weight. */
  note: string;
}

/**
 * Today's milk for a pup, from the same chart and settings as the 6am feed
 * email, so the two can never disagree. Null for any animal the email does not
 * cover, or whose age is unknown or off the end of the chart.
 */
export function currentFeed(
  animal: {
    species: string;
    name: string;
    orgAnimalId: string | null;
    dateOfBirth: Date | null;
    dateAdmitted?: Date | null;
    measurements: { date: Date; armLengthMm: number | null; weightGrams?: number | null }[];
  },
  orgId: string,
  now: Date
): CurrentFeed | null {
  const config = FEED_ALERT_CONFIGS.find((c) => c.clerkOrganizationId === orgId);
  if (!config || !config.species.includes(animal.species.toLowerCase())) return null;
  const x = assessFeed(animal, sydneyDate(now), config.formula);
  if (!x || x.basis.outsideChart) return null;
  return {
    plan: describeAssessment(x),
    times: x.plan.weaned ? null : (FEED_TIMES[x.plan.feedsPerDay] ?? null),
    formula: FORMULA_LABEL[config.formula],
    ageDays: x.basis.ageDays,
    weaned: x.plan.weaned && x.status !== 'hold',
    note: [statusNote(x), weightNote(x)].filter(Boolean).join(' '),
  };
}
