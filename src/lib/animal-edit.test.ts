import { describe, it, expect } from 'vitest';
import { keepUnseenFields } from './animal-edit';
import { SPECIES_NOT_LISTED } from './nsw-species';

const saved = {
  species: 'Grey-headed Flying Fox',
  status: 'IN_CARE',
  notes: 'Found alone on the ground.\nDEECA notified.',
  carerId: 'user_1',
};

// What the form sends: it has no notes box, so notes starts out blank.
const sent = {
  name: 'Test Bat',
  species: 'Grey-headed Flying Fox',
  status: 'IN_CARE',
  photo: 'new-photo.jpg',
  notes: null as string | null,
  carerId: 'user_1' as string | null,
  dateReleased: null as Date | null,
  outcomeDate: null as Date | null,
  outcome: null as string | null,
};

/** The fields that actually reach the server. */
const overTheWire = (value: unknown) => JSON.parse(JSON.stringify(value));

describe('keepUnseenFields', () => {
  it('does not send notes when only a photo was added', () => {
    const body = overTheWire(keepUnseenFields(sent, saved, { carer: 'user_1' }));
    expect(body).not.toHaveProperty('notes');
    expect(body.photo).toBe('new-photo.jpg');
    expect(body.name).toBe('Test Bat');
  });

  it('keeps release and outcome details when the status has not changed', () => {
    const body = overTheWire(
      keepUnseenFields(
        {
          ...sent,
          status: 'RELEASED',
          dateReleased: new Date(),
          outcomeDate: new Date(),
          outcome: 'Successfully released',
          releaseLocation: 'Rescue spot',
          releaseCoordinates: { lat: 1, lng: 2 },
          releaseAddress: null,
          releaseSuburb: null,
          releasePostcode: null,
          releaseNotes: 'Animal released',
        },
        { ...saved, status: 'RELEASED' },
        { carer: 'user_1' }
      )
    );
    for (const key of [
      'dateReleased', 'outcomeDate', 'outcome', 'releaseLocation', 'releaseCoordinates',
      'releaseAddress', 'releaseSuburb', 'releasePostcode', 'releaseNotes',
    ]) {
      expect(body).not.toHaveProperty(key);
    }
  });

  it('keeps the outcome of an animal that died', () => {
    const body = overTheWire(
      keepUnseenFields({ ...sent, status: 'DECEASED' }, { ...saved, status: 'DECEASED' }, { carer: 'user_1' })
    );
    expect(body).not.toHaveProperty('outcome');
    expect(body).not.toHaveProperty('outcomeDate');
  });

  it('sends a corrected date of death', () => {
    const died = new Date('2026-12-20T13:00:00Z');
    const result = keepUnseenFields(
      { ...sent, status: 'DECEASED', outcomeDate: died },
      { ...saved, status: 'DECEASED' },
      { carer: 'user_1' }
    );
    expect(result.outcomeDate).toBe(died);
    const unchanged = keepUnseenFields(
      { ...sent, status: 'DECEASED', outcomeDate: died },
      { ...saved, status: 'DECEASED', outcomeDate: died.toISOString() },
      { carer: 'user_1' }
    );
    expect(unchanged).not.toHaveProperty('outcomeDate');
    expect(result).not.toHaveProperty('outcome');
  });

  it('still sends release details when the animal is being released now', () => {
    const released = new Date('2026-12-17T07:00:00Z');
    const result = keepUnseenFields(
      { ...sent, status: 'RELEASED', dateReleased: released, outcome: 'Successfully released' },
      saved,
      { carer: 'user_1' }
    );
    expect(result.dateReleased).toBe(released);
    expect(result.outcome).toBe('Successfully released');
  });

  it('keeps a carer who is missing from the list, but still lets the carer be changed or cleared', () => {
    expect(keepUnseenFields({ ...sent, carerId: null }, saved, { carer: 'user_1' })).not.toHaveProperty('carerId');
    expect(keepUnseenFields({ ...sent, carerId: 'user_2' }, saved, { carer: 'user_2' }).carerId).toBe('user_2');
    expect(keepUnseenFields({ ...sent, carerId: null }, saved, { carer: '' }).carerId).toBeNull();
  });

  it('only sends what was changed, so an old form cannot undo a transfer or handover', () => {
    const found = new Date('2026-12-01T01:00:00Z');
    const opened = { ...saved, name: 'Old name', vicFateCode: null, dateFound: found.toISOString(), rescueSuburb: '' };
    const body = overTheWire(
      keepUnseenFields({ ...sent, vicFateCode: null, dateFound: found, rescueSuburb: null }, opened, { carer: 'user_1' })
    );
    expect(body.name).toBe('Test Bat');
    for (const key of ['status', 'carerId', 'vicFateCode', 'dateFound', 'rescueSuburb', 'species']) {
      expect(body).not.toHaveProperty(key);
    }
    const chosen = keepUnseenFields({ ...sent, vicFateCode: '90' }, { ...opened, vicFateCode: '91' }, { carer: 'user_1' });
    expect(chosen.vicFateCode).toBe('90');
    const cleared = keepUnseenFields({ ...sent, vicFateCode: null }, { ...opened, vicFateCode: '91' }, { carer: 'user_1' });
    expect(cleared.vicFateCode).toBeNull();
  });

  it('puts the full species name above the existing notes when the species becomes unlisted', () => {
    const result = keepUnseenFields(
      { ...sent, species: SPECIES_NOT_LISTED },
      saved,
      { carer: 'user_1', fullSpeciesName: 'Rare bat' }
    );
    expect(result.notes).toBe(`Full species name: Rare bat\n${saved.notes}`);
  });

  it('replaces or removes an old full species name without touching the rest', () => {
    const unlisted = { ...saved, species: SPECIES_NOT_LISTED, notes: 'Full species name: Old name\nKeep me' };
    expect(
      keepUnseenFields({ ...sent, species: SPECIES_NOT_LISTED }, unlisted, { carer: 'user_1', fullSpeciesName: 'New name' }).notes
    ).toBe('Full species name: New name\nKeep me');
    expect(keepUnseenFields(sent, unlisted, { carer: 'user_1' }).notes).toBe('Keep me');
  });
});
