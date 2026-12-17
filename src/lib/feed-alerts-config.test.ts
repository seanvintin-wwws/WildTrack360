import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { feedAlertRecipients } from './feed-alerts-config';

afterEach(() => vi.unstubAllEnvs());

it('reads the feed email recipients from the private setting', () => {
  vi.stubEnv('FEED_ALERT_RECIPIENTS', ' one@example.com, two@example.com ,');
  expect(feedAlertRecipients()).toEqual(['one@example.com', 'two@example.com']);
});

it('is empty, not a fallback, when the setting is missing', () => {
  vi.stubEnv('FEED_ALERT_RECIPIENTS', '');
  expect(feedAlertRecipients()).toEqual([]);
});

it('keeps addresses out of this public file', () => {
  expect(readFileSync(path.join(__dirname, 'feed-alerts-config.ts'), 'utf8')).not.toMatch(/\w@\w/);
});
