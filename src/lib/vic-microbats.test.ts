import path from 'node:path';
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { speciesSeedData } from '../../prisma/species-seed-data';
import { isBatSpecies } from './forearm';
import { VIC_RECORD_SHEET_TEMPLATE } from './vic-report-generator';
import { lookupVicSpeciesCode } from './vic-species-codes';

// Reads DEECA's own drop-down, so a bat missing from the app fails here.
const deeca = new Map<string, string>();
beforeAll(async () => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(path.join(process.cwd(), VIC_RECORD_SHEET_TEMPLATE));
  wb.getWorksheet('Lookup tables')!.eachRow((row) => {
    const name = String(row.getCell(1).value ?? '').trim();
    if (isBatSpecies(name)) deeca.set(name, String(row.getCell(2).value));
  });
});

describe("every bat in DEECA's record sheet", () => {
  it('finds all 32: 29 microbat entries and 3 flying-fox entries', () => {
    expect(deeca.size).toBe(32);
  });
  it('is in the default species list', () => {
    const ours = new Set(speciesSeedData.map((s) => s.name.toLowerCase().replace(/-/g, ' ')));
    expect([...deeca.keys()].filter((n) => !ours.has(n.toLowerCase().replace(/-/g, ' ')))).toEqual([]);
  });
  it("gets DEECA's code", () => {
    for (const [name, code] of deeca) expect(lookupVicSpeciesCode(name), name).toBe(code);
  });
});

it('gives an unidentified microbat the code for an unidentified bat', () => {
  expect(lookupVicSpeciesCode('Unidentified Microbat')).toBe('1840');
});

it('has no repeated names in the default list for bats', () => {
  const bats = speciesSeedData.map((s) => s.name.toLowerCase()).filter(isBatSpecies);
  expect(new Set(bats).size).toBe(bats.length);
});
