import { SPECIES_NOT_LISTED } from './nsw-species';
import { formatVicDate, vicIsoDate } from './vic-date';
import { lookupVicCauseLabel, lookupVicInjuryLabel } from './vic-picklists';
import { threatenedInVictoria, type ThreatenedMatch } from './vic-threatened-species';

/** What the notification needs to know about an animal. */
export interface NotifiableAnimal {
  species: string;
  orgAnimalId?: string | null;
  sex?: string | null;
  age?: string | null;
  dateFound: Date | string;
  notes?: string | null;
  rescueSuburb?: string | null;
  rescuePostcode?: string | null;
  vicInjuryCode?: string | null;
  vicCauseCode?: string | null;
  wildlifeVictoriaRef?: string | null;
}

/** The species name, using the one typed in when it wasn't in the list. */
export function notifiableSpeciesName(animal: Pick<NotifiableAnimal, 'species' | 'notes'>): string {
  if (animal.species !== SPECIES_NOT_LISTED) return animal.species;
  return animal.notes?.match(/^Full species name: ([^\n]+)/)?.[1].trim() || animal.species;
}

export function threatenedMatchForAnimal(animal: Pick<NotifiableAnimal, 'species' | 'notes'>): ThreatenedMatch | null {
  const name = notifiableSpeciesName(animal);
  // A typed-in name can be the scientific one.
  return threatenedInVictoria(name, animal.species === SPECIES_NOT_LISTED ? name : undefined);
}

/**
 * A draft for the carer to check and send. Anything not recorded is left out
 * rather than guessed. No carer names, and only the suburb it was found in, as
 * the street address can be a member of the public's home.
 */
export function draftDeecaEmail(
  animal: NotifiableAnimal,
  match: ThreatenedMatch,
  shelterName?: string | null
): { subject: string; body: string } {
  const species = notifiableSpeciesName(animal);
  const found = [animal.rescueSuburb, animal.rescuePostcode].filter(Boolean).join(' ');
  const details: [string, string | null | undefined][] = [
    ['Species', species],
    [
      match.certain ? 'Threatened list' : 'Possibly on the threatened list as',
      match.taxa.map((t) => `${t.name} (${t.status})`).join(', '),
    ],
    ['Our animal ID', animal.orgAnimalId],
    ['Wildlife Victoria reference', animal.wildlifeVictoriaRef],
    ['Date found', formatVicDate(animal.dateFound)],
    ['Found at', found],
    ['Sex', animal.sex],
    ['Age', animal.age],
    ['Injury', animal.vicInjuryCode && lookupVicInjuryLabel(animal.vicInjuryCode)],
    ['Cause', animal.vicCauseCode && lookupVicCauseLabel(animal.vicCauseCode)],
  ];
  const lines = [
    'Hello,',
    '',
    match.certain
      ? 'We have received an animal listed as threatened under the Flora and Fauna Guarantee Act 1988, and are notifying you as our authorisation requires (Condition 13).'
      : 'We have received an animal that may be listed as threatened under the Flora and Fauna Guarantee Act 1988, and are letting you know in case our authorisation requires it (Condition 13).',
    '',
    ...details.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`),
    '',
    'Please let us know if you need anything else.',
    '',
    'Regards,',
    ...(shelterName ? [shelterName] : []),
  ];
  const subject = [
    match.certain ? 'Threatened species received' : 'Possible threatened species received',
    species,
    animal.orgAnimalId,
  ].filter(Boolean).join(' - ');
  return { subject, body: lines.join('\n') };
}

/** Opens in the person's own email program. The recipient is left for them to fill in. */
export function mailtoLink(email: { subject: string; body: string }): string {
  const body = email.body.replace(/\n/g, '\r\n');
  return `mailto:?subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(body)}`;
}

/** Reads a date, refusing ones that don't exist (JavaScript turns 30 February into 2 March). */
export function parseRealDate(value: unknown): Date | null {
  const [, year, month, day] = String(value).match(/^(\d{4})-(\d{2})-(\d{2})(?:T|$)/) ?? [];
  if (!year || Number(day) < 1 || Number(day) > new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate()) return null;
  const date = new Date(String(value));
  return Number.isNaN(date.valueOf()) ? null : date;
}

/** The notes say DEECA was told but the date was not kept, e.g. "DEECA notified, date not recorded". */
export function notifiedWithoutDate(notes: string | null | undefined): boolean {
  return /\bDEECA notified\b[^.?\n]*\bdate not recorded\b/i.test(notes ?? '');
}

/** Why a "DEECA notified" date can't be saved, or null when it is fine. */
export function deecaNotifiedProblem(notifiedAt: Date, dateFound: Date | string, now?: Date): string | null {
  const day = vicIsoDate(notifiedAt);
  if (!day) return 'Enter the date DEECA was notified.';
  if (day > vicIsoDate(now)) return 'The date DEECA was notified cannot be in the future.';
  if (day < vicIsoDate(dateFound)) return 'DEECA cannot have been notified before the animal was found.';
  return null;
}
