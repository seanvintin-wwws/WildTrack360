import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Animal } from '@prisma/client';
import ExcelJS from 'exceljs';
import { lookupVicSpeciesCode } from './vic-species-codes';
import { VIC_FATE_CATEGORY } from './vic-picklists';

/**
 * Fills in DEECA's own Electronic Wildlife Shelter Record Sheet.
 *
 * Condition 23 of the Wildlife Rehabilitator Authorisation says records must
 * "be recorded on Conservation Regulator Wildlife Record Sheets or in a manner
 * approved in writing". So rather than drawing a lookalike, this opens the
 * official template and writes animals into it. The layout, colours,
 * drop-downs, "Detailed status descriptions" and "Lookup tables" sheets are
 * all DEECA's.
 *
 * The template is DEECA's .xls converted to .xlsx, otherwise unmodified:
 * https://www.vic.gov.au/sites/default/files/2020-12/Electronic-Wildlife-Shelter-Record-Sheet-Template.xls
 * To adopt a newer edition, replace the file in src/lib/templates.
 *
 * Deliberate departures from the blank form, all for legibility:
 *   - code formulas show blank rather than #N/A where nothing is selected
 *   - columns A, F, H and J are wider so the values are not cut off
 *   - codes, dates, sex and postcode are centred and wording is left-aligned,
 *     with headings to match; the blank form mixes left and right
 *   - dates are day/month/year, and printing covers every filled row
 */
export const VIC_RECORD_SHEET_TEMPLATE = 'src/lib/templates/deeca-record-sheet-template.xlsx';

const SHEET = 'Record sheet';
const LOOKUPS = 'Lookup tables';
const FIRST_ROW = 10;
/** Last ruled row on the official form. */
const TEMPLATE_LAST_ROW = 506;
const LAST_COLUMN = 16; // P
/** Short values (codes, dates, sex, postcode) are centred; wording is left-aligned. */
const CENTRED_COLUMNS = new Set(['C', 'D', 'E', 'G', 'I', 'K', 'L', 'M', 'O']);
const alignmentFor = (column: number) =>
  CENTRED_COLUMNS.has(String.fromCharCode(64 + column)) ? 'center' : 'left';
const DATE_FORMAT = 'dd/mm/yyyy';
const TIME_ZONE = 'Australia/Melbourne';

/** Where each drop-down's wording and code live on the 'Lookup tables' sheet. */
const LISTS = {
  species: { label: 1, code: 2, from: 2, to: 1305 },
  age: { label: 7, code: 8, from: 3, to: 11 },
  injury: { label: 10, code: 11, from: 2, to: 15 },
  cause: { label: 13, code: 14, from: 2, to: 29 },
  fate: { label: 16, code: 17, from: 2, to: 10 },
} as const;

type ListName = keyof typeof LISTS;
interface Choice {
  label: string;
  code: string | number;
}

export interface VicShelterRecordRow {
  caseNumber: string;
  species: string;
  dateIn: Date;
  sex: 'M' | 'F' | 'U';
  ageCode: string;
  injuryCode: string;
  causeCode: string;
  foundPostcode: string;
  dateOut?: Date;
  fateCode: string;
  notes: string;
}

export interface VicReportData {
  reportingPeriod: { startDate: Date; endDate: Date };
  organization: {
    /** OrganisationSettings.legalName */
    name?: string | null;
    /** OrganisationSettings.licenseNumber */
    authorisationNumber?: string | null;
  };
  records: VicShelterRecordRow[];
}

/**
 * The Victorian calendar day of a timestamp, as the UTC midnight Excel needs.
 * The app stores a Melbourne midnight as 13:00 or 14:00 UTC the day before, so
 * reading the date in the server's own time zone prints the wrong day.
 */
export function victorianDay(date: Date): Date {
  const parts = new Intl.DateTimeFormat('en-AU', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return new Date(Date.UTC(get('year'), get('month') - 1, get('day')));
}

const clean = (value: string | null | undefined) => (value ?? '').trim();

const normaliseName = (name: string) =>
  name.toLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Join address parts, skipping any already contained in what came before.
 * A postcode follows a space, as it is written in an address.
 */
function joinPlace(...parts: (string | null | undefined)[]): string {
  return parts.map(clean).reduce((place, part) => {
    if (!part || place.toLowerCase().includes(part.toLowerCase())) return place;
    if (!place) return part;
    return /^\d{4}$/.test(part) ? `${place} ${part}` : `${place}, ${part}`;
  }, '');
}

/**
 * NOTES holds what DEECA's guide asks for there, the release location and
 * postcode, or who received a transferred animal. It is one line, so every row
 * keeps the official height. The animal's own notes are never copied in, as
 * they hold clinical detail and finders' names and numbers.
 */
function buildNotes(animal: Animal, foundPostcode: string): string {
  const destination = [
    animal.releaseLocation ?? animal.releaseAddress,
    animal.releaseSuburb,
    animal.releasePostcode,
  ];
  const category = VIC_FATE_CATEGORY[animal.vicFateCode ?? ''];
  // Outcomes are recorded as "Transferred to other shelter (Name)".
  const recipient =
    category === 'transferred' ? clean(animal.outcome).match(/\((.+)\)\s*$/)?.[1] : '';
  const wentTo =
    category === 'released' || category === 'transferred'
      ? joinPlace(recipient, ...destination)
      : '';
  // The Found column takes a postcode. Without one, say where here instead.
  const found = foundPostcode
    ? ''
    : joinPlace(
        animal.rescueLocation ?? animal.rescueAddress,
        animal.rescueSuburb,
        animal.vicFoundRef
      );
  return [found && `Found: ${found}`, wentTo].filter(Boolean).join('; ');
}

/**
 * Cells loaded from a file share style objects, so setting `cell.numFmt`
 * directly would reformat every cell that looks the same. Copy, then change.
 */
function restyle(cell: ExcelJS.Cell, changes: Partial<ExcelJS.Style>) {
  cell.style = { ...cell.style, ...changes };
}

export class VicReportGenerator {
  constructor(private readonly data: VicReportData) {}

  /**
   * Map Animal records onto the form, in order of admission. Animals with
   * codes missing still appear, so gaps are visible rather than omitted.
   */
  static rowsFromAnimals(animals: Animal[]): VicShelterRecordRow[] {
    return animals
      .map((animal): VicShelterRecordRow => {
        const sex = clean(animal.sex).toUpperCase();
        const dateOut = animal.outcomeDate ?? animal.dateReleased;
        const foundPostcode =
          clean(animal.rescuePostcode) ||
          (clean(animal.rescueLocation ?? animal.rescueAddress).match(
            /\b[38]\d{3}\b(?!.*\b[38]\d{3}\b)/
          )?.[0] ??
            '');
        return {
          caseNumber: animal.orgAnimalId ?? animal.id,
          species: animal.species,
          dateIn: victorianDay(animal.dateAdmitted ?? animal.dateFound),
          // DEECA's guide asks for U where sex cannot be determined, although
          // the template's drop-down only lists M and F.
          sex: sex.startsWith('M') ? 'M' : sex.startsWith('F') ? 'F' : 'U',
          ageCode: clean(animal.vicAgeCode),
          injuryCode: clean(animal.vicInjuryCode),
          causeCode: clean(animal.vicCauseCode),
          foundPostcode,
          dateOut: dateOut ? victorianDay(dateOut) : undefined,
          fateCode: clean(animal.vicFateCode),
          notes: buildNotes(animal, foundPostcode),
        };
      })
      .sort(
        (a, b) =>
          a.dateIn.getTime() - b.dateIn.getTime() ||
          a.caseNumber.localeCompare(b.caseNumber, 'en', { numeric: true })
      );
  }

  async generateReport(): Promise<ExcelJS.Workbook> {
    const wb = new ExcelJS.Workbook();
    const template = await readFile(path.join(process.cwd(), VIC_RECORD_SHEET_TEMPLATE));
    await wb.xlsx.load(template as unknown as ExcelJS.Buffer);
    const ws = wb.getWorksheet(SHEET)!;
    const lists = VicReportGenerator.readLists(wb.getWorksheet(LOOKUPS)!);

    // Cells in the template's default font lose it on saving unless it is named.
    for (const sheet of wb.worksheets) {
      sheet.eachRow((row) =>
        row.eachCell((cell) => {
          if (!cell.font) restyle(cell, { font: { name: 'Arial', size: 10 } });
        })
      );
    }

    const lastFilledRow = FIRST_ROW + this.data.records.length - 1;
    const lastRow = Math.max(TEMPLATE_LAST_ROW, lastFilledRow);

    this.fillHeading(ws);
    for (let c = 1; c <= LAST_COLUMN; c++) {
      restyle(ws.getCell(FIRST_ROW - 1, c), {
        alignment: { horizontal: alignmentFor(c), vertical: 'middle', wrapText: true },
      });
    }
    for (let r = FIRST_ROW; r <= lastRow; r++) {
      const row = ws.getRow(r);
      if (r > TEMPLATE_LAST_ROW) this.copyRowFormat(ws.getRow(FIRST_ROW), row);
      this.fillRow(row, this.data.records[r - FIRST_ROW], lists);
    }

    ws.getColumn('A').width = 15;
    ws.getColumn('F').width = 25;
    ws.getColumn('H').width = 23;
    ws.getColumn('J').width = 31;
    ws.views = [{ state: 'frozen', ySplit: FIRST_ROW - 1, showGridLines: true }];
    // ExcelJS anchors only the columns; without the $ the rows drift and blank
    // pages print.
    ws.pageSetup.printArea = `A$1:P$${Math.max(lastFilledRow, FIRST_ROW)}`;
    ws.pageSetup.printTitlesRow = `${FIRST_ROW - 1}:${FIRST_ROW - 1}`;
    ws.pageSetup.showGridLines = true;
    ws.pageSetup.fitToPage = true;
    ws.pageSetup.fitToWidth = 1;
    ws.pageSetup.fitToHeight = 0;
    return wb;
  }

  private static readLists(ws: ExcelJS.Worksheet): Record<ListName, Choice[]> {
    const read = ({ label, code, from, to }: (typeof LISTS)[ListName]) => {
      const choices: Choice[] = [];
      for (let r = from; r <= to; r++) {
        choices.push({
          label: String(ws.getCell(r, label).value),
          code: ws.getCell(r, code).value as string | number,
        });
      }
      return choices;
    };
    return {
      species: read(LISTS.species),
      age: read(LISTS.age),
      injury: read(LISTS.injury),
      cause: read(LISTS.cause),
      fate: read(LISTS.fate),
    };
  }

  private fillHeading(ws: ExcelJS.Worksheet) {
    // An obvious marker, not a blank or a plausible default: this identifies
    // the shelter on a document produced to an Authorised Officer.
    const orNotSet = (value: string | null | undefined) =>
      clean(value) || '[NOT SET - add in organisation settings]';

    ws.mergeCells('C6:E6');
    ws.getCell('C6').value = orNotSet(this.data.organization.name);
    restyle(ws.getCell('C6'), { alignment: { horizontal: 'left', shrinkToFit: true } });
    ws.mergeCells('H6:I6');
    ws.getCell('H6').value = orNotSet(this.data.organization.authorisationNumber);
    restyle(ws.getCell('H6'), { alignment: { horizontal: 'left', shrinkToFit: true } });

    const { startDate, endDate } = this.data.reportingPeriod;
    for (const [address, date] of [
      ['C7', startDate],
      ['E7', endDate],
    ] as const) {
      const cell = ws.getCell(address);
      cell.value = victorianDay(date);
      restyle(cell, {
        numFmt: DATE_FORMAT,
        alignment: { horizontal: 'left', shrinkToFit: true },
      });
    }
  }

  private fillRow(
    row: ExcelJS.Row,
    record: VicShelterRecordRow | undefined,
    lists: Record<ListName, Choice[]>
  ) {
    const byCode = (list: ListName, code: string | undefined) => {
      if (!code) return undefined;
      // The app stores causes as "01"; the template lists them as 1. Its
      // lookup table also codes paralysis E where its own status sheet, and
      // the app, use F.
      const wanted = list === 'injury' && code === 'F' ? 'E' : code.replace(/^0(?=\d)/, '');
      return lists[list].find((choice) => String(choice.code) === wanted);
    };
    // Drop-down cell plus the formula that looks its code up. An unrecognised
    // stored code is printed as-is so the problem can be seen.
    const choose = (list: ListName, column: string, codeColumn: string, code?: string) => {
      const choice = byCode(list, code);
      row.getCell(column).value = choice?.label ?? (code || null);
      this.setCodeFormula(row, list, column, codeColumn, choice);
    };

    const species = record && VicReportGenerator.matchSpecies(record.species, lists.species);
    row.getCell('B').value = species?.label ?? record?.species ?? null;
    this.setCodeFormula(row, 'species', 'B', 'C', species);
    choose('age', 'F', 'G', record?.ageCode);
    choose('injury', 'H', 'I', record?.injuryCode);
    choose('cause', 'J', 'K', record?.causeCode);
    choose('fate', 'N', 'O', record?.fateCode);
    restyle(row.getCell('D'), { numFmt: DATE_FORMAT });
    restyle(row.getCell('M'), { numFmt: DATE_FORMAT });
    for (let c = 1; c <= LAST_COLUMN; c++) {
      const isNotes = c === LAST_COLUMN;
      restyle(row.getCell(c), {
        alignment: { horizontal: alignmentFor(c), vertical: 'middle', shrinkToFit: isNotes },
      });
    }
    if (!record) return;

    row.getCell('A').value = record.caseNumber;
    row.getCell('D').value = record.dateIn;
    row.getCell('E').value = record.sex;
    row.getCell('L').value = /^\d+$/.test(record.foundPostcode)
      ? Number(record.foundPostcode)
      : record.foundPostcode || null;
    row.getCell('M').value = record.dateOut ?? null;
    row.getCell('P').value = record.notes || null;
  }

  /**
   * Same lookup as the official form, but blank instead of #N/A when there is
   * nothing to find. The result is stored too, because Protected View and
   * phone previews show saved results without recalculating.
   */
  private setCodeFormula(
    row: ExcelJS.Row,
    list: ListName,
    column: string,
    codeColumn: string,
    choice: Choice | undefined
  ) {
    const { label, code, from, to } = LISTS[list];
    const letter = (n: number) => String.fromCharCode(64 + n);
    const range = `'${LOOKUPS}'!$${letter(label)}$${from}:$${letter(code)}$${to}`;
    row.getCell(codeColumn).value = {
      formula: `IFERROR(VLOOKUP(${column}${row.number},${range},2,FALSE),"")`,
      result: choice?.code ?? '',
    };
  }

  /**
   * Find the template's wording for an app species name, so the drop-down and
   * species code both work: "Grey-headed Flying Fox" is "Grey-headed
   * Flying-fox" here, and "Maned duck (Australian wood duck)" is "Australian
   * Wood Duck". No match leaves the code blank, as DEECA's guide directs.
   */
  private static matchSpecies(name: string, species: Choice[]): Choice | undefined {
    const byName = (wanted: string) =>
      species.find((choice) => normaliseName(choice.label) === normaliseName(wanted));
    const exact = byName(name);
    if (exact) return exact;

    const code = lookupVicSpeciesCode(name);
    const byCode = code && species.find((choice) => String(choice.code) === code);
    if (byCode) return byCode;

    const [, primary, alternate] = name.match(/^(.*?)\s*\(([^()]+)\)\s*$/) ?? [];
    return primary ? (byName(primary) ?? byName(alternate)) : undefined;
  }

  private copyRowFormat(from: ExcelJS.Row, to: ExcelJS.Row) {
    to.height = from.height;
    for (let c = 1; c <= LAST_COLUMN; c++) {
      to.getCell(c).style = { ...from.getCell(c).style };
      const validation = from.getCell(c).dataValidation;
      if (validation) to.getCell(c).dataValidation = validation;
    }
  }
}
