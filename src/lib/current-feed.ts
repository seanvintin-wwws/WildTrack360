import { FEED_ALERT_CONFIGS } from './feed-alerts-config';
import { FEED_TIMES, FORMULA_LABEL, describe, feedPlanForAge, resolveAge, sydneyDate } from './feed-alerts';

export interface CurrentFeed {
  /** e.g. "52 mL/day, 4 feeds: 13 mL" */
  plan: string;
  times: string | null;
  formula: string;
  ageDays: number;
  weaned: boolean;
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
    measurements: { date: Date; armLengthMm: number | null }[];
  },
  orgId: string,
  now: Date
): CurrentFeed | null {
  const config = FEED_ALERT_CONFIGS.find((c) => c.clerkOrganizationId === orgId);
  if (!config || !config.species.includes(animal.species.toLowerCase())) return null;
  const basis = resolveAge(animal, sydneyDate(now));
  if (!basis || basis.outsideChart) return null;
  const plan = feedPlanForAge(basis.ageDays, config.formula);
  return {
    plan: describe(plan),
    times: plan.weaned ? null : (FEED_TIMES[plan.feedsPerDay] ?? null),
    formula: FORMULA_LABEL[config.formula],
    ageDays: basis.ageDays,
    weaned: plan.weaned,
  };
}
