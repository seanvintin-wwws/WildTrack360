import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { VicReportGenerator, victorianDay } from './vic-report-generator';
import { recordSheetHolder } from './vic-record-sheet-holder';
import { lookupVicSpeciesCode } from './vic-species-codes';
import {
  VIC_CAUSE_CODES,
  VIC_FATE_CATEGORY,
  VIC_FATE_REQUIRES_APPROVAL,
  VIC_INJURY_CODES,
  getVicAgeCodesForGroup,
} from './vic-picklists';

// Minimal Animal-shaped fixture. The generator only reads a handful of
// columns, so we cast rather than construct the full Prisma model.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function animal(overrides: Record<string, unknown> = {}): any {
  return {
    id: 'cuid-1',
    name: 'Joey',
    species: 'Eastern Grey Kangaroo',
    sex: 'Female',
    orgAnimalId: '26/001',
    dateFound: new Date('2026-03-12'),
    dateAdmitted: null,
    outcomeDate: null,
    dateReleased: null,
    rescueLocation: 'Example Park',
    rescueAddress: null,
    rescueSuburb: 'Fairfield',
    rescuePostcode: '3078',
    releaseLocation: null,
    releaseAddress: null,
    releaseSuburb: null,
    releasePostcode: null,
    outcome: null,
    notes: null,
    vicAgeCode: 'P',
    vicInjuryCode: 'O',
    vicCauseCode: '40',
    vicFateCode: null,
    vicFoundRef: '-37.7930, 145.0100',
    ...overrides,
  };
}

describe('VIC species codes', () => {
  it('resolves known species to their Wildlife Code Book code', () => {
    expect(lookupVicSpeciesCode('Eastern Grey Kangaroo')).toBe('1265');
    expect(lookupVicSpeciesCode('Common Ringtail Possum')).toBe('1129');
    expect(lookupVicSpeciesCode('Grey-headed Flying-fox')).toBe('1280');
    expect(lookupVicSpeciesCode('Tiger Snake')).toBe('2681');
  });

  it('is case and whitespace insensitive', () => {
    expect(lookupVicSpeciesCode('  eastern grey kangaroo ')).toBe('1265');
  });

  it('returns undefined for species not in the code book', () => {
    expect(lookupVicSpeciesCode('Bilby')).toBeUndefined();
  });

  it('matches "Primary (Alternate)" names regardless of which name WildTrack360 seeded as primary', () => {
    // The Code Book transcription below lists this as
    // 'Australian Wood Duck (Maned Duck)', but the org's seeded species
    // master stores it the other way round as 'Maned duck (Australian
    // wood duck)'. Both must resolve to the same DEECA code (202) instead
    // of silently leaving the Species Code column blank on the record
    // sheet - see the Wood Duck intake case where this was first noticed.
    expect(lookupVicSpeciesCode('Australian Wood Duck (Maned Duck)')).toBe('202');
    expect(lookupVicSpeciesCode('Maned duck (Australian wood duck)')).toBe('202');
    expect(lookupVicSpeciesCode('maned duck (australian wood duck)')).toBe('202');

    // Same pattern affects other Code Book entries with an alternate name.
    expect(lookupVicSpeciesCode('Australian White Ibis (Sacred Ibis)')).toBe('179');
    expect(lookupVicSpeciesCode('Sacred Ibis (Australian White Ibis)')).toBe('179');
  });
});

describe('species DEECA lists under another name', () => {
  it('gives them the code and wording on the DEECA sheet', async () => {
    const wanted: [string, string, string][] = [
      ['Bare-nosed Wombat', '1165', 'Common Wombat'],
      ['Common wombat', '1165', 'Common Wombat'],
      ['Superb fairywren', '529', 'Superb Fairy-wren'],
      ['Eastern bluetongue', '2580', 'Common Blue-tongued Lizard'],
      ['Lace Monitor', '2283', 'Lace Goanna'],
      ['Eastern Barn Owl', '249', 'Barn Owl'],
      ['Fox', '1532', 'Red Fox'],
      ['Painted buttonquail', '14', 'Painted Button-quail'],
    ];
    const wb = await new VicReportGenerator({
      reportingPeriod: { startDate: new Date('2026-01-01'), endDate: new Date('2026-12-31') },
      organization: {},
      records: VicReportGenerator.rowsFromAnimals(
        wanted.map(([species], i) => animal({ species, orgAnimalId: String(i + 1) }))
      ),
    }).generateReport();
    const ws = wb.getWorksheet('Record sheet')!;
    wanted.forEach(([name, code, label], i) => {
      expect(lookupVicSpeciesCode(name), name).toBe(code);
      expect(ws.getCell(10 + i, 2).value, name).toBe(label);
      expect(String((ws.getCell(10 + i, 3).value as ExcelJS.CellFormulaValue).result), name).toBe(code);
    });
  });
});

describe('VIC picklists', () => {
  it('uses different age code sets per animal group', () => {
    expect(getVicAgeCodesForGroup('bird').map((c) => c.code)).toEqual(['C', 'J', 'M']);
    expect(getVicAgeCodesForGroup('mammal').map((c) => c.code)).toEqual(['P', 'D', 'S', 'A']);
    expect(getVicAgeCodesForGroup('reptile-amphibian').map((c) => c.code)).toEqual(['H', 'O']);
  });

  it('flags only the transfer fates that need prior DEECA approval', () => {
    expect(VIC_FATE_REQUIRES_APPROVAL.has('91')).toBe(true);
    expect(VIC_FATE_REQUIRES_APPROVAL.has('92')).toBe(true);
    expect(VIC_FATE_REQUIRES_APPROVAL.has('93')).toBe(true);
    expect(VIC_FATE_REQUIRES_APPROVAL.has('90')).toBe(false);
    expect(VIC_FATE_REQUIRES_APPROVAL.has('80')).toBe(false);
  });

  it('groups fate codes into died/released/transferred', () => {
    expect(VIC_FATE_CATEGORY['70']).toBe('died');
    expect(VIC_FATE_CATEGORY['80']).toBe('released');
    expect(VIC_FATE_CATEGORY['90']).toBe('transferred');
  });

  it('uses two-digit cause codes and single-letter injury codes', () => {
    expect(VIC_CAUSE_CODES.every((c) => /^\d{2}$/.test(c.code))).toBe(true);
    expect(VIC_INJURY_CODES.every((c) => /^[A-Z]$/.test(c.code))).toBe(true);
  });
});

describe('victorianDay', () => {
  it('reads a Melbourne midnight stored in UTC as the Melbourne day', () => {
    expect(victorianDay(new Date('2026-12-07T13:00:00Z'))).toEqual(new Date('2026-12-08'));
    expect(victorianDay(new Date('2026-07-31T14:00:00Z'))).toEqual(new Date('2026-08-01'));
    expect(victorianDay(new Date('2026-12-06T00:00:00Z'))).toEqual(new Date('2026-12-06'));
  });
});

describe('VicReportGenerator.rowsFromAnimals', () => {
  const row = (overrides = {}) => VicReportGenerator.rowsFromAnimals([animal(overrides)])[0];

  it('normalises sex to M/F/U', () => {
    expect(['Male', 'female', null, 'Unknown'].map((sex) => row({ sex }).sex)).toEqual([
      'M',
      'F',
      'U',
      'U',
    ]);
  });

  it('prefers dateAdmitted over dateFound for DATE IN', () => {
    expect(row({ dateAdmitted: new Date('2026-03-14') }).dateIn).toEqual(new Date('2026-03-14'));
  });

  it('falls back to the internal id when no case number is assigned', () => {
    expect(row({ orgAnimalId: null }).caseNumber).toBe('cuid-1');
  });

  it('finds the postcode in the address when it is not stored separately', () => {
    expect(
      row({ rescuePostcode: null, rescueLocation: '12345 Example Hwy, Sampletown VIC 3999 (Vet)' })
        .foundPostcode
    ).toBe('3999');
    expect(row({ rescuePostcode: null }).foundPostcode).toBe('');
  });

  it('orders by admission, then case number', () => {
    const rows = VicReportGenerator.rowsFromAnimals([
      animal({ orgAnimalId: 'B-10', dateFound: new Date('2026-05-02') }),
      animal({ orgAnimalId: 'B-9', dateFound: new Date('2026-05-02') }),
      animal({
        orgAnimalId: 'B-11',
        dateFound: new Date('2026-05-03'),
        dateAdmitted: new Date('2026-05-01'),
      }),
    ]);
    expect(rows.map((r) => r.caseNumber)).toEqual(['B-11', 'B-9', 'B-10']);
  });

  it('notes the suburb and postcode of a release away from where it was found', () => {
    const release = {
      releaseLocation: '2 Example Road, Gisborne VIC',
      releaseSuburb: 'Gisborne',
      releasePostcode: '3437',
    };
    expect(row({ vicFateCode: '81', ...release }).notes).toBe('Released: Gisborne 3437');
    expect(row({ vicFateCode: '80', ...release }).notes).toBe('');
    expect(row({ vicFateCode: '81', releaseLocation: 'Hill Reserve' }).notes).toBe(
      'Released: Hill Reserve'
    );
  });

  it('leaves NOTES blank for animals in care or died', () => {
    expect(row().notes).toBe('');
    expect(row({ vicFateCode: '71' }).notes).toBe('');
  });

  it('notes the suburb and postcode of a transfer, not who took the animal', () => {
    const transfer = {
      vicFateCode: '90',
      outcome: 'Transferred to other shelter (Pat, Hill Sanctuary)',
    };
    expect(
      row({
        ...transfer,
        releaseLocation: 'Hill Sanctuary',
        releaseSuburb: 'Sampletown',
        releasePostcode: '3999',
      }).notes
    ).toBe('Transferred: Sampletown 3999');
    expect(row(transfer).notes).toBe('');
  });

  it('says where the animal was found only when there is no postcode', () => {
    expect(row({ rescuePostcode: null, vicFoundRef: null }).notes).toBe('Found: Fairfield');
  });

  it("never copies the animal's own notes, which hold clinical and personal detail", () => {
    expect(row({ notes: 'Finder: Pat, 0400 000 000. Given meloxicam.' }).notes).not.toMatch(
      /Pat|0400|meloxicam/
    );
  });
});

describe('VicReportGenerator official template', () => {
  type Data = ConstructorParameters<typeof VicReportGenerator>[0];

  /** Generate, save and reopen, so the assertions see the delivered file. */
  async function build(
    animals: Parameters<typeof VicReportGenerator.rowsFromAnimals>[0],
    organization: Data['organization'] = { name: 'Test Shelter', authorisationNumber: '12345678' }
  ) {
    const generated = await new VicReportGenerator({
      reportingPeriod: { startDate: new Date('2026-07-01'), endDate: new Date('2026-08-31') },
      organization,
      records: VicReportGenerator.rowsFromAnimals(animals),
    }).generateReport();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await generated.xlsx.writeBuffer());
    return { wb, ws: wb.getWorksheet('Record sheet')! };
  }

  it("keeps DEECA's sheets, headings and colours", async () => {
    const { wb, ws } = await build([animal()]);
    expect(wb.worksheets.map((s) => s.name)).toEqual([
      'Record sheet',
      'Detailed status descriptions',
      'Lookup tables',
    ]);
    expect((ws.getRow(9).values as unknown[]).slice(1)).toEqual([
      'Case No',
      'Common Name',
      'Species Code',
      'Date IN',
      'Sex',
      'Age',
      'Age Code',
      'Injury',
      'Injury Code',
      'Cause',
      'Cause Code',
      'Found (Post Code)',
      'Date OUT',
      'Status/Fate',
      'Status Code',
      'Notes',
    ]);
    expect(ws.getCell('B10').fill).toMatchObject({ fgColor: { argb: 'FFFFFF99' } });
    expect(ws.getCell('C10').fill).toMatchObject({ fgColor: { argb: 'FFCCFFCC' } });
  });

  it('selects the official wording and shows the matching codes', async () => {
    const { ws } = await build([
      animal({
        species: 'Grey-headed Flying Fox',
        vicCauseCode: '05',
        vicFateCode: '80',
        outcomeDate: new Date('2026-04-01'),
      }),
    ]);
    const text = (c: string) => ws.getCell(`${c}10`).value;
    expect(['B', 'F', 'H', 'J', 'N'].map(text)).toEqual([
      'Grey-headed Flying-fox',
      'Pouch Young (Mammal)',
      'Orphaned',
      'Human (unnecessary rescue)',
      'Released at location found',
    ]);
    expect(['C', 'G', 'I', 'K', 'O'].map((c) => ws.getCell(`${c}10`).result)).toEqual([
      1280,
      'P',
      'O',
      5,
      80,
    ]);
    expect(text('D')).toEqual(new Date('2026-03-12'));
    expect(text('L')).toBe(3078);
  });

  it('resolves names the app spells differently, and leaves unknown species uncoded', async () => {
    const { ws } = await build([
      animal({ orgAnimalId: '1', species: 'Maned duck (Australian wood duck)' }),
      animal({ orgAnimalId: '2', species: 'small bat sp.' }),
    ]);
    expect(ws.getCell('B10').value).toBe('Australian Wood Duck');
    expect(ws.getCell('C10').result).toBe(202);
    expect(ws.getCell('B11').value).toBe('small bat sp.');
    expect(ws.getCell('C11').result ?? '').toBe('');
  });

  it('has an official option for every code the app can store', async () => {
    const codes = [
      ...(['bird', 'mammal', 'reptile-amphibian'] as const).flatMap((g) =>
        getVicAgeCodesForGroup(g).map((c) => ({ vicAgeCode: c.code }))
      ),
      ...VIC_INJURY_CODES.map((c) => ({ vicInjuryCode: c.code })),
      ...VIC_CAUSE_CODES.map((c) => ({ vicCauseCode: c.code })),
      ...Object.keys(VIC_FATE_CATEGORY).map((code) => ({ vicFateCode: code })),
    ];
    const { ws } = await build(codes.map((c) => animal({ vicFateCode: '70', ...c })));
    for (let r = 10; r < 10 + codes.length; r++) {
      for (const c of ['G', 'I', 'K', 'O'])
        expect(ws.getCell(`${c}${r}`).result ?? '').not.toBe('');
    }
  });

  it('keeps the drop-downs on filled and empty rows, with no #N/A', async () => {
    const { ws } = await build([animal()]);
    for (const r of [10, 11, 505]) {
      const lists = ['B', 'E', 'F', 'H', 'J', 'N'].map(
        (c) => ws.getCell(`${c}${r}`).dataValidation?.formulae?.[0]
      );
      expect(lists).toEqual([
        'taxacommonname',
        'Sex',
        'Age_Description',
        'INJURY',
        'CAUSE',
        'FATE',
      ]);
    }
    expect(ws.getCell('O10').result ?? '').toBe('');
    expect(ws.getCell('G300').result ?? '').toBe('');
  });

  it('carries the form on past its last ruled row', async () => {
    const { ws } = await build(
      Array.from({ length: 520 }, (_, i) => animal({ orgAnimalId: `T-${i}` }))
    );
    expect(ws.getCell('A529').value).toBe('T-519');
    expect(ws.getCell('B529').dataValidation?.formulae?.[0]).toBe('taxacommonname');
    expect(ws.getCell('C529').fill).toMatchObject({ fgColor: { argb: 'FFCCFFCC' } });
  });

  it('keeps the official row height on every row, filled, empty or added', async () => {
    const animals = Array.from({ length: 520 }, (_, i) =>
      animal({
        orgAnimalId: `T-${i}`,
        vicFateCode: '81',
        releaseLocation: 'A long release address that would not fit, '.repeat(i % 5),
      })
    );
    const full = (await build(animals)).ws;
    const sparse = (await build([animal()])).ws;
    for (let r = 10; r <= 529; r++) expect(full.getRow(r).height).toBe(12);
    for (let r = 10; r <= 506; r++) expect(sparse.getRow(r).height).toBe(12);
    expect(full.getRow(9).height).toBe(36);
  });

  it('centres every column from the headings down', async () => {
    const { ws } = await build([animal()]);
    for (const r of [9, 10, 11, 506]) {
      for (let c = 1; c <= 16; c++) {
        expect(ws.getCell(r, c).alignment?.horizontal).toBe('center');
      }
    }
  });

  it("leaves out the form's developer credit", async () => {
    const { wb } = await build([animal()]);
    for (const sheet of wb.worksheets) {
      sheet.eachRow((r) => expect(JSON.stringify(r.values)).not.toMatch(/Developed by|Myronuik/i));
    }
  });

  it('prints only as far as the last animal', async () => {
    const { ws } = await build([animal(), animal()]);
    expect(ws.pageSetup.printArea?.replace(/\$/g, '')).toBe('A1:P11');
  });

  it('prints the shelter and authorisation number, or says they are not set', async () => {
    const { ws } = await build([]);
    expect(ws.getCell('C6').value).toBe('Test Shelter');
    expect(ws.getCell('H6').value).toBe('12345678');
    const blank = await build([], { name: '  ', authorisationNumber: null });
    expect(String(blank.ws.getCell('C6').value)).toContain('NOT SET');
    expect(String(blank.ws.getCell('H6').value)).toContain('NOT SET');
  });
});

describe('recordSheetHolder', () => {
  it('names the person holding the authorisation, else the registered name', () => {
    expect(recordSheetHolder('org_3IdDKEYqHvK1KQYJVkVn2tZWS7H', 'A Shelter Inc')).toBe(
      'Sean Vintin'
    );
    expect(recordSheetHolder('org_other', 'A Shelter Inc')).toBe('A Shelter Inc');
  });
});
