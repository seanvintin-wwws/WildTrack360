import { SPECIES_NOT_LISTED, composeNotesForSpecies } from './nsw-species';

const FULL_SPECIES_NAME_LINE = /^Full species name: [^\n]*(?:\n|$)/;

type SavedAnimal = {
  species: string;
  status: string;
  notes: string | null;
  carerId: string | null;
  outcomeDate?: Date | string | null;
  vicFateCode?: string | null;
};

type EditPayload = {
  species: string;
  status: string;
  notes: string | null;
  carerId: string | null;
  outcomeDate?: Date | null;
};

const OUTCOME_FIELDS = [
  'dateReleased', 'outcomeDate', 'outcome', 'releaseLocation', 'releaseCoordinates',
  'releaseAddress', 'releaseSuburb', 'releasePostcode', 'releaseNotes',
] as const;

/** Same value once it reaches the server: blank is null and dates are text. */
const sameValue = (a: unknown, b: unknown) =>
  JSON.stringify(a === '' ? null : a ?? null) === JSON.stringify(b === '' ? null : b ?? null);

/**
 * The Edit Animal form fills in some fields it never shows: notes, and the
 * release and outcome details. Sending those on an edit wipes what is saved, so
 * leave them out unless the edit really changes them. A field that is left out
 * stays as it is in the database.
 *
 * Anything nobody changed is left out too. Otherwise a form opened before a
 * transfer or handover would put the old status, fate or carer back.
 */
export function keepUnseenFields<T extends EditPayload>(
  payload: T,
  saved: SavedAnimal,
  form: { carer?: string; fullSpeciesName?: string }
): Omit<T, 'notes'> & { notes?: string | null } {
  const result: Record<string, unknown> & EditPayload = { ...payload };

  // Notes only carry a species name line when the species is "not listed".
  if (payload.species === SPECIES_NOT_LISTED || saved.species === SPECIES_NOT_LISTED) {
    const ownNotes =
      saved.species === SPECIES_NOT_LISTED
        ? (saved.notes ?? '').replace(FULL_SPECIES_NAME_LINE, '')
        : saved.notes;
    result.notes = composeNotesForSpecies({
      species: payload.species,
      fullSpeciesName: form.fullSpeciesName,
      userNotes: ownNotes,
    });
  } else {
    delete (result as Partial<EditPayload>).notes;
  }

  if (payload.status === saved.status) {
    for (const field of OUTCOME_FIELDS) delete result[field];
    // The form does show the date of death, so that one can be corrected. Only
    // send a changed one, or it could undo someone else's correction.
    const savedTime = saved.outcomeDate ? new Date(saved.outcomeDate).getTime() : null;
    if (payload.status === 'DECEASED' && payload.outcomeDate && payload.outcomeDate.getTime() !== savedTime) {
      result.outcomeDate = payload.outcomeDate;
    }
  }

  // The form blanks a carer who isn't in its list. Keep them if nobody changed it.
  if (!payload.carerId && saved.carerId && form.carer === saved.carerId) {
    result.carerId = saved.carerId;
  }

  const before = saved as Record<string, unknown>;
  for (const field of Object.keys(result)) {
    if (field in before && sameValue(result[field], before[field])) delete result[field];
  }

  return result as unknown as Omit<T, 'notes'> & { notes?: string | null };
}
