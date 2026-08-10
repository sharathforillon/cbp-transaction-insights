import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));
const SOURCE = readFileSync(resolve(here, '../narrator.ts'), 'utf8');

/** Strip comments, string literals and regex literals so only code remains. */
function codeOnly(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .replace(/`(?:\\.|[^`\\])*`/g, '`STR`')
    .replace(/'(?:\\.|[^'\\])*'/g, "'STR'")
    .replace(/"(?:\\.|[^"\\])*"/g, '"STR"')
    .replace(/replace\(\/[\s\S]*?\/[gimsuy]*/g, 'replace(RE');
}

const NUMERIC_FIELDS = [
  'total', 'count', 'average', 'amount', 'value', 'deltaPct', 'deltaAbsPct',
  'sharePct', 'baselineValue', 'withoutDrivers', 'score', 'visits', 'multiple',
  'latencyMs', 'amountMin', 'amountMax',
].join('|');

describe('narrator narrates, it never calculates', () => {
  const code = codeOnly(SOURCE);

  it('states the rule at the top of the file', () => {
    expect(SOURCE.slice(0, 900)).toMatch(/FORMATS ONLY\. NEVER CALCULATES\./);
  });

  it('never reaches for Math', () => {
    expect(code).not.toMatch(/\bMath\s*\./);
  });

  it('never folds or sums a collection', () => {
    expect(code).not.toMatch(/\.reduce\s*\(/);
    expect(code).not.toMatch(/\.sort\s*\(\s*\(/); // no re-ranking either
  });

  it('never applies an arithmetic operator to a numeric result field', () => {
    const trailing = new RegExp(`\\.\\s*(${NUMERIC_FIELDS})\\s*[-+*/%]`, 'g');
    const leading = new RegExp(`[-+*/%]\\s*[A-Za-z_$][\\w$]*\\s*(?:\\?\\.)?\\.\\s*(${NUMERIC_FIELDS})\\b`, 'g');
    expect(code.match(trailing)).toBeNull();
    expect(code.match(leading)).toBeNull();
  });

  it('never declares a numeric literal to compute with', () => {
    // percentages, rates and multipliers all belong upstream
    expect(code).not.toMatch(/[-+*/]\s*100\b/);
    expect(code).not.toMatch(/\b0\.\d+\s*[*/]/);
  });
});
