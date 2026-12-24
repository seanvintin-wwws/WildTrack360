import { describe, expect, it } from 'vitest';
import { deecaNotifiedProblem, draftDeecaEmail, mailtoLink, notifiedWithoutDate, parseRealDate, threatenedMatchForAnimal } from './deeca-notification';

const animal = {
  species: 'Grey-headed Flying Fox',
  orgAnimalId: 'ORG-2026-0009',
  sex: 'Female',
  dateFound: new Date('2026-12-20T13:30:00Z'), // 21 December in Melbourne
  rescueSuburb: 'Sampletown',
  rescuePostcode: '3999',
};

describe('draftDeecaEmail', () => {
  it('fills in what is recorded and leaves out what is not', () => {
    const { subject, body } = draftDeecaEmail(animal, threatenedMatchForAnimal(animal)!, 'Sample Shelter');
    expect(subject).toBe('Threatened species received - Grey-headed Flying Fox - ORG-2026-0009');
    expect(body).toContain('Date found: 21/12/2026');
    expect(body).toContain('Found at: Sampletown 3999');
    expect(body).toContain('Vulnerable');
    expect(body).toContain('Sample Shelter');
    expect(body).not.toMatch(/Age:|Injury:|Cause:|undefined|null/);
  });

  it('does not claim an uncertain species is listed', () => {
    const skink = { ...animal, species: 'Southern water skink' };
    const { subject, body } = draftDeecaEmail(skink, threatenedMatchForAnimal(skink)!);
    expect(subject).toMatch(/^Possible/);
    expect(body).toContain('may be listed');
  });

  it('uses the typed-in name of a species that is not in the list', () => {
    const typed = { ...animal, species: 'Species not listed', notes: 'Full species name: Powerful Owl\nFound on road' };
    expect(draftDeecaEmail(typed, threatenedMatchForAnimal(typed)!).body).toContain('Species: Powerful Owl');
  });

  it('recognises a typed-in scientific name', () => {
    const match = threatenedMatchForAnimal({ species: 'Species not listed', notes: 'Full species name: Ninox strenua' });
    expect(match?.taxa[0].name).toBe('Powerful Owl');
  });

  it('is offered only for threatened species', () => {
    expect(threatenedMatchForAnimal({ species: 'Common wombat' })).toBeNull();
  });
});

it('makes an email link with the punctuation escaped and no recipient', () => {
  expect(mailtoLink({ subject: 'A & B', body: 'one\ntwo?' })).toBe('mailto:?subject=A%20%26%20B&body=one%0D%0Atwo%3F');
});

it('refuses dates that do not exist', () => {
  expect(parseRealDate('2026-12-24')).toEqual(new Date('2026-12-24'));
  expect(parseRealDate('2028-02-29T00:00:00.000Z')).toEqual(new Date('2028-02-29'));
  for (const bad of ['2026-02-30', '2026-13-01', '2026-02-29T00:00:00Z', 'nonsense', '']) expect(parseRealDate(bad)).toBeNull();
});

it('refuses impossible notified dates, by the Victorian day', () => {
  const now = new Date('2026-12-23T14:00:00Z'); // 24 December in Melbourne
  expect(deecaNotifiedProblem(new Date('2026-12-24'), animal.dateFound, now)).toBeNull();
  expect(deecaNotifiedProblem(new Date('2026-12-21'), animal.dateFound, now)).toBeNull();
  expect(deecaNotifiedProblem(new Date('2026-12-25'), animal.dateFound, now)).toMatch(/future/);
  expect(deecaNotifiedProblem(new Date('2026-12-20'), animal.dateFound, now)).toMatch(/before/);
  expect(deecaNotifiedProblem(new Date('nonsense'), animal.dateFound, now)).toMatch(/Enter/);
});

it('accepts a note that DEECA was notified without a date', () => {
  expect(notifiedWithoutDate('Fed well. DEECA notified (Condition 13), confirmed by the shelter 24/12/2026; notification date not recorded.')).toBe(true);
  expect(notifiedWithoutDate('DEECA notified, date not recorded')).toBe(true);
  expect(notifiedWithoutDate('DEECA to be notified. Intake date not recorded.')).toBe(false);
  expect(notifiedWithoutDate('DEECA notified? No. Weight date not recorded.')).toBe(false);
  expect(notifiedWithoutDate(null)).toBe(false);
});
