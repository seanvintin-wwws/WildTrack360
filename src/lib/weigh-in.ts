/**
 * Weigh-in round: one screen (and one Claude tool) for recording weight and
 * forearm for several animals at once.
 *
 * Everything here is pure and safe to import on the client. Database access is
 * in weigh-in-server.ts.
 *
 * The limits below only decide when to ask "are you sure?". They are typing and
 * mix-up checks, not clinical thresholds, and they never block a save.
 */

import { sydneyDate } from './feed-alerts';

export interface WeighInPoint {
  /** ISO timestamp. */
  date: string;
  weightGrams: number | null;
  armLengthMm: number | null;
}

export interface WeighInValues {
  weightGrams: number | null;
  armLengthMm: number | null;
}

export const MAX_WEIGHT_GRAMS = 100000;
export const MAX_FOREARM_MM = 1000;
/** Ask if weight fell by at least this share since the last weigh-in. */
const DROP_PERCENT = 5;
/** Ask if weight rose by more than this, or by this much per day if that is more. */
const GAIN_PERCENT = 15;
const GAIN_PERCENT_PER_DAY = 4;
/** Ask if forearm shrank by at least this much (1 mm is normal measuring error). */
const FOREARM_SHRINK_MM = 2;
const FOREARM_GROWTH_MM = 4;
const FOREARM_GROWTH_MM_PER_DAY = 2;
/** Highlighted on the screen as not weighed for a while. */
export const OVERDUE_DAYS = 7;

const DAY_MS = 86400000;

export function calendarDaysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(`${sydneyDate(new Date(fromIso))}T00:00:00Z`);
  const b = Date.parse(`${sydneyDate(new Date(toIso))}T00:00:00Z`);
  return Math.round((b - a) / DAY_MS);
}

/** "today", "yesterday", "6 days ago". */
export function agoWords(days: number): string {
  if (days <= 0) return 'today';
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

/** Latest point on or before `at` that has the field. */
export function latestWith(
  points: readonly WeighInPoint[],
  field: keyof WeighInValues,
  at?: string
): WeighInPoint | null {
  const limit = at ? Date.parse(at) : Infinity;
  let best: WeighInPoint | null = null;
  for (const p of points) {
    const t = Date.parse(p.date);
    if (p[field] == null || t > limit) continue;
    if (!best || t >= Date.parse(best.date)) best = p;
  }
  return best;
}

/** Reads a typed number. Accepts "190", "190.5", "190g", "112 mm". */
export function parseMeasurement(input: string, max: number): number | null {
  const m = /^\s*(\d+(?:\.\d+)?)\s*(?:g|grams?|mm)?\s*$/i.exec(input);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 && n <= max ? n : null;
}

const trim = (n: number) => String(Math.round(n * 10) / 10);

/** Reasons to double-check an entry. Empty when nothing looks odd. */
export function checkWeighIn(
  entry: WeighInValues,
  history: readonly WeighInPoint[],
  at: string
): string[] {
  const warnings: string[] = [];
  const day = sydneyDate(new Date(at));

  const sameDay = history.filter(
    (p) =>
      sydneyDate(new Date(p.date)) === day && (p.weightGrams != null || p.armLengthMm != null)
  );
  if (sameDay.length > 0) {
    const p = sameDay[sameDay.length - 1];
    const what = [
      p.weightGrams != null ? `${trim(p.weightGrams)} g` : null,
      p.armLengthMm != null ? `${trim(p.armLengthMm)} mm` : null,
    ].filter(Boolean);
    warnings.push(`Already recorded for this day: ${what.join(', ')}`);
  }

  if (entry.weightGrams != null) {
    const last = latestWith(history, 'weightGrams', at);
    if (last?.weightGrams) {
      const days = Math.max(1, calendarDaysBetween(last.date, at));
      const change = entry.weightGrams - last.weightGrams;
      const percent = (change / last.weightGrams) * 100;
      const since = `since ${trim(last.weightGrams)} g`;
      if (percent <= -DROP_PERCENT) {
        warnings.push(`Weight is down ${trim(-change)} g (${Math.round(-percent)}%) ${since}`);
      } else if (percent > Math.max(GAIN_PERCENT, GAIN_PERCENT_PER_DAY * days)) {
        warnings.push(`Weight is up ${trim(change)} g (${Math.round(percent)}%) ${since}`);
      }
    }
  }

  if (entry.armLengthMm != null) {
    const last = latestWith(history, 'armLengthMm', at);
    if (last?.armLengthMm) {
      const days = Math.max(1, calendarDaysBetween(last.date, at));
      const change = entry.armLengthMm - last.armLengthMm;
      if (change <= -FOREARM_SHRINK_MM) {
        warnings.push(`Forearm is ${trim(-change)} mm shorter than last time (${trim(last.armLengthMm)} mm)`);
      } else if (change > Math.max(FOREARM_GROWTH_MM, FOREARM_GROWTH_MM_PER_DAY * days)) {
        warnings.push(`Forearm is ${trim(change)} mm longer than last time (${trim(last.armLengthMm)} mm)`);
      }
    }
  }
  return warnings;
}

/** Never weighed first, then longest since the last weigh-in, then by name. */
export function sortByDue<T extends { name: string; history: readonly WeighInPoint[] }>(
  animals: readonly T[]
): T[] {
  const last = (a: T) => {
    const p = latestWith(a.history, 'weightGrams');
    return p ? sydneyDate(new Date(p.date)) : '';
  };
  return [...animals].sort(
    (a, b) => last(a).localeCompare(last(b)) || a.name.localeCompare(b.name)
  );
}

// ── Spoken or pasted weigh-ins ─────────────────────────────────────────────

export interface SpokenResult {
  entries: { id: string; weightGrams: number | null; armLengthMm: number | null }[];
  /** Names heard that could not be used, with the reason. */
  problems: string[];
}

/** What a spoken round holds. 'both' expects the weight first, then the forearm. */
export type SpokenMode = 'both' | 'arm' | 'weight';

const ARM_WORD = /\b(?:fore ?|for |four )?arms?\b/;

/** Lower case, with the mistakes phones commonly make with colour names. */
function normaliseSpeech(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']s\b/g, '')
    .replace(/\bgray\b/g, 'grey')
    .replace(/(\d),(\d{3})\b/g, '$1$2')
    .replace(/(\d)\s+point\s+(\d)/g, '$1.$2')
    .replace(/\s+/g, ' ')
    .trim();
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const NUMBER =
  /(\d+(?:\.\d+)?)\s*(kilograms?|kilos?|kgs?|grams?|gms?|g|millimet(?:re|er)s?|mils?|mm|centimet(?:re|er)s?|cm)?(?!\w|\.\d)/g;

/**
 * Turns "Pink 190 forearm 112, Glitter Green 214 grams 117" into entries.
 *
 * Deliberately simple: after each animal's name, the first bare number is the
 * weight and the second is the forearm, unless a unit or the word "forearm" or
 * "weight" says otherwise. In a forearm-only or weight-only round every bare
 * number is that one thing. Starting with "forearms" before the first name does
 * the same. The result only fills in the boxes on screen, so a
 * person always sees it before anything is saved.
 */
export function parseSpokenWeighIns(
  text: string,
  animals: readonly { id: string; name: string }[],
  mode: SpokenMode = 'both'
): SpokenResult {
  const said = normaliseSpeech(text);
  const problems: string[] = [];
  const byName = new Map<string, { id: string; name: string }[]>();
  for (const a of animals) {
    const key = normaliseSpeech(a.name);
    if (key) byName.set(key, [...(byName.get(key) ?? []), a]);
  }
  // "Read" is how phones often hear "red". Only when there is no better match.
  const aliases = new Map<string, string>();
  for (const [heard, name] of [['read', 'red'], ['blew', 'blue']]) {
    if (byName.has(name) && !byName.has(heard)) aliases.set(heard, name);
  }

  const names = [...byName.keys(), ...aliases.keys()].sort((a, b) => b.length - a.length);
  if (names.length === 0 || !said) return { entries: [], problems };
  const nameRe = new RegExp(`(?<![\\w])(${names.map(escapeRe).join('|')})(?![\\w])`, 'g');
  const hits = [...said.matchAll(nameRe)].map((m) => ({
    key: aliases.get(m[1]) ?? m[1],
    start: m.index,
    end: m.index + m[0].length,
  }));

  if (hits.length === 0) {
    return { entries: [], problems: [`No animal names heard in "${text.trim()}"`] };
  }
  const before = said.slice(0, hits[0].start);
  const only: SpokenMode =
    mode !== 'both' ? mode : ARM_WORD.test(before) && !/weigh/.test(before) ? 'arm' : 'both';
  if (/\d/.test(before)) problems.push(`Not sure which animal "${before.trim()}" was for`);

  const entries = new Map<string, SpokenResult['entries'][number]>();
  hits.forEach((hit, i) => {
    const matches = byName.get(hit.key)!;
    const label = matches[0].name;
    const segment = said.slice(hit.end, hits[i + 1]?.start ?? said.length);
    const found = [...segment.matchAll(NUMBER)];
    if (found.length === 0) return;
    if (matches.length > 1) {
      problems.push(`There is more than one animal called ${label}`);
      return;
    }

    let weight: number | null = null;
    let arm: number | null = null;
    let previous: 'weight' | 'arm' | null = null;
    let cursor = 0;
    let extra = false;
    let clash: [number, number] | null = null;
    for (const m of found) {
      const lead = segment.slice(cursor, m.index);
      cursor = m.index + m[0].length;
      const unit = m[2] ?? '';
      let value = Number(m[1]);
      let field: 'weight' | 'arm';
      if (/\b(no|sorry|correction|actually|make that)\b/.test(lead) && previous && !ARM_WORD.test(lead) && !/\bweigh/.test(lead)) {
        field = previous;
      } else if (/^(mm|mil|cm|cent)/.test(unit) || ARM_WORD.test(lead)) {
        field = 'arm';
      } else if (/^(k|g)/.test(unit) || /\bweigh/.test(lead)) {
        field = 'weight';
      } else if (only !== 'both') {
        // Two different numbers for one measurement: never pick one silently.
        const already = only === 'arm' ? arm : weight;
        if (already != null && already !== Number(m[1])) clash = [already, Number(m[1])];
        field = only;
      } else if (weight == null) {
        field = 'weight';
      } else if (arm == null) {
        field = 'arm';
      } else {
        extra = true;
        continue;
      }
      if (/^k/.test(unit)) value *= 1000;
      if (/^c/.test(unit)) value *= 10;
      const max = field === 'weight' ? MAX_WEIGHT_GRAMS : MAX_FOREARM_MM;
      if (!(value > 0 && value <= max)) {
        problems.push(`${label}: "${m[0].trim()}" does not look right`);
        continue;
      }
      value = Math.round(value * 10) / 10;
      if (field === 'weight') weight = value;
      else arm = value;
      previous = field;
    }
    if (clash) {
      problems.push(
        `${label}: heard both ${clash[0]} and ${clash[1]} for the ${only === 'arm' ? 'forearm' : 'weight'}. Please type the right one`
      );
      if (only === 'arm') arm = null;
      else weight = null;
    }
    if (extra) problems.push(`${label}: heard more than two numbers, please check`);
    if (weight == null && arm == null) return;
    const id = matches[0].id;
    const already = entries.get(id);
    entries.set(id, {
      id,
      weightGrams: weight ?? already?.weightGrams ?? null,
      armLengthMm: arm ?? already?.armLengthMm ?? null,
    });
  });

  return { entries: [...entries.values()], problems };
}

/** "Pink, 190 grams, forearm 112 millimetres. Grey, 204 grams." */
export function readBackText(
  entries: readonly { name: string; weightGrams: number | null; armLengthMm: number | null }[]
): string {
  return entries
    .map((e) =>
      [
        e.name,
        e.weightGrams != null ? `${trim(e.weightGrams)} grams` : null,
        e.armLengthMm != null ? `forearm ${trim(e.armLengthMm)} millimetres` : null,
      ]
        .filter(Boolean)
        .join(', ')
    )
    .join('. ');
}
