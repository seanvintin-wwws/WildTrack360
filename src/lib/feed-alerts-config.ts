import type { AlertFormula } from './feed-alerts';

/**
 * Which organisations get the daily flying-fox feed email.
 * Wings and Whiskers Wildlife Shelter Inc (Clerk org below).
 *
 * Who it goes to is set by FEED_ALERT_RECIPIENTS (comma-separated) in Vercel.
 * Never put addresses here: this repository is public.
 */
export interface FeedAlertConfig {
  clerkOrganizationId: string;
  formula: AlertFormula;
  /** Species (case-insensitive) the Pinson chart applies to. */
  species: string[];
}

export const FEED_ALERT_CONFIGS: FeedAlertConfig[] = [
  {
    clerkOrganizationId: 'org_3IdDKEYqHvK1KQYJVkVn2tZWS7H',
    formula: 'goats-milk',
    species: ['grey-headed flying fox', 'grey-headed flying-fox'],
  },
];

/** Empty when the setting is missing. Callers must report that, not skip quietly. */
export function feedAlertRecipients(): string[] {
  return (process.env.FEED_ALERT_RECIPIENTS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}
