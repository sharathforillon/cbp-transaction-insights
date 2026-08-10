import { describe, expect, it } from 'vitest';
import { LEDGER, SPEND, BUDGET, MONTH_KEYS } from '../ledger';
import type { Category } from '../../types';

const inMonth = (mk: string) => SPEND.filter((t) => t.date.startsWith(mk));
const sum = (rows: { amount: number }[]) => Math.round(rows.reduce((a, b) => a + b.amount, 0) * 100) / 100;
const cat = (mk: string, c: Category) => inMonth(mk).filter((t) => t.category === c);

describe('ledger integrity', () => {
  it('has a realistic row count', () => {
    expect(LEDGER.length).toBeGreaterThanOrEqual(900);
    expect(LEDGER.length).toBeLessThanOrEqual(1200);
  });

  it('every bucket sums exactly to its declared budget', () => {
    for (const mk of MONTH_KEYS) {
      for (const c of Object.keys(BUDGET[mk]) as Category[]) {
        const b = BUDGET[mk][c]!;
        expect(`${mk}/${c}=${sum(cat(mk, c))}`).toBe(`${mk}/${c}=${b.total}`);
        expect(`${mk}/${c}#${cat(mk, c).length}`).toBe(`${mk}/${c}#${b.count}`);
      }
    }
  });

  it('has no negative or zero amounts', () => {
    expect(LEDGER.every((t) => t.amount > 0)).toBe(true);
  });
});

describe('demo narrative numbers', () => {
  it('July 2026 Shopping is AED 5,248 against a 6-month average of AED 2,618', () => {
    expect(sum(cat('2026-07', 'Shopping'))).toBe(5248);
    const base = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06']
      .map((mk) => sum(cat(mk, 'Shopping')));
    expect(base.reduce((a, b) => a + b, 0) / 6).toBe(2618);
  });

  it('August month-to-date total is AED 23,412 with Transport at ~22%', () => {
    const total = sum(inMonth('2026-08'));
    expect(total).toBe(23412);
    const transport = sum(cat('2026-08', 'Transport'));
    expect(Math.round((transport / total) * 1000) / 10).toBe(22);
  });

  it('Dining this month is 24 transactions totalling AED 3,200, up 28% on the 6-month average', () => {
    const d = cat('2026-08', 'Dining');
    expect(d.length).toBe(24);
    expect(sum(d)).toBe(3200);
    const base = ['2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07']
      .map((mk) => sum(cat(mk, 'Dining')));
    const avg = base.reduce((a, b) => a + b, 0) / 6;
    expect(avg).toBe(2500);
    expect(Math.round(((3200 - avg) / avg) * 100)).toBe(28);
  });

  it('Groceries this month is 9 transactions totalling AED 1,850, six of them on debit', () => {
    const g = cat('2026-08', 'Groceries');
    expect(g.length).toBe(9);
    expect(sum(g)).toBe(1850);
    expect(g.filter((t) => t.instrument === 'debit').length).toBe(6);
    expect(g.filter((t) => t.instrument === 'credit').length).toBe(3);
    expect(g.some((t) => t.cardLast4 === '6193')).toBe(false); // never on the cashback card
  });

  it('Carrefour was visited 11 times this month', () => {
    expect(inMonth('2026-08').filter((t) => t.merchantKey === 'carrefour').length).toBe(11);
  });

  it('has exactly one duplicate pair this month', () => {
    const seen = new Map<string, number>();
    for (const t of inMonth('2026-08')) {
      const k = `${t.merchantKey}|${t.date}|${t.amount.toFixed(2)}`;
      seen.set(k, (seen.get(k) ?? 0) + 1);
    }
    const dupes = [...seen.entries()].filter(([, c]) => c > 1);
    expect(dupes.length).toBe(1);
    expect(dupes[0][1]).toBe(2);
  });

  it('has a subscription that creeps from AED 39 to AED 55', () => {
    const nf = SPEND.filter((t) => t.merchantKey === 'netflix');
    expect(nf.some((t) => t.amount === 39)).toBe(true);
    expect(nf.some((t) => t.amount === 55)).toBe(true);
  });

  it('the July Shopping drivers leave AED 2,890 behind', () => {
    const drivers = cat('2026-07', 'Shopping').filter(
      (t) => (t.merchantKey === 'amazon' && t.amount > 600) || (t.merchantKey === 'noon' && t.date === '2026-07-31'),
    );
    expect(sum(drivers)).toBe(2358);
    expect(5248 - 2358).toBe(2890);
  });

  it('has 8 Talabat orders this month', () => {
    expect(inMonth('2026-08').filter((t) => t.merchantKey === 'talabat').length).toBe(8);
  });
});
