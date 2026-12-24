import { SPECIES_NOT_LISTED, composeNotesForSpecies } from './nsw-species';

const FULL_SPECIES_NAME_LINE = /^Full species name: [^\n]*(?:\n|$)/;

type SavedAnimal = {
  species: string;
  status: string;
  notes: string | null;
  carerId: string | null;
  outcomeDate?: Date | string | null;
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

/**
 * The Edit Animal form fills in some fields it never shows: notes, and the
 * release and outcome details. Sending those on an edit wipes what is saved, so
 * leave them out unless the edit really changes them. A field that is left out
 * stays as it is in the database.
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

  return result as unknown as Omit<T, 'notes'> & { notes?: string | null };
}
