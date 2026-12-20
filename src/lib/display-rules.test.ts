import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Guards the record rules in CLAUDE.md: Victorian dates, and the shelter Animal ID
// (never the internal database id) on screens and exports.

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return sourceFiles(p);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : [];
  });
}

const files = sourceFiles(join(process.cwd(), 'src')).filter((f) => !f.endsWith(join('lib', 'vic-date.ts')));

function offenders(pattern: RegExp): string[] {
  return files.flatMap((f) =>
    readFileSync(f, 'utf8').split('\n').flatMap((line, i) => (pattern.test(line) ? [`${f.replace(process.cwd() + '/', '')}:${i + 1}: ${line.trim()}`] : [])),
  );
}

describe('record display rules (see CLAUDE.md)', () => {
  it('dates use the Victorian helpers, not the viewer\'s computer or UTC', () => {
    expect(offenders(/toLocaleDateString\(\s*\)|new Date\([^)]*\)\.toLocaleString\(\s*\)|toISOString\(\)\.split\(['"]T['"]\)\[0\]/)).toEqual([]);
  });

  it('dates are never shown in US month/day order', () => {
    expect(offenders(/toLocale(Date|Time)?String\(\s*['"]en-US['"]/)).toEqual([]);
  });

  it('screens never show a cut-down internal database id as if it were the Animal ID', () => {
    expect(offenders(/\banimal\.id\.(substring|slice)\(|\banimal\.id\.substr\(/)).toEqual([]);
  });
});
