/* ------------------------------------------------------------------ *
 * ledger.ts — deterministic mock transaction data.
 *
 * The ledger is built from an explicit month x category budget matrix.
 * Every bucket total and row count is declared, then split into
 * individual rows whose amounts sum EXACTLY to the bucket total. That is
 * what lets the demo headline figures (AED 5,248 / AED 23,412 / AED 1,850
 * / AED 3,200 / 11 Carrefour visits) be *computed* by query.ts rather
 * than written into copy anywhere.
 *
 * Seeded: every run of the app produces byte-identical data.
 * ------------------------------------------------------------------ */

import type { Category, Instrument, Transaction } from '../types';
import { CARD_LAST4, TODAY } from './customer';
import { MERCHANT_BY_KEY, MERCHANTS } from './merchants';

/* ------------------------------- prng ------------------------------- */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(0x4d415348); // "MASH"

/* ---------------------------- budget matrix ---------------------------- */

type Bucket = { total: number; count: number };
type MonthBudget = Partial<Record<Category, Bucket>>;

const DEFAULT_COUNTS: Record<string, number> = {
  Groceries: 10,
  Dining: 19,
  Transport: 20,
  Shopping: 13,
  Utilities: 12,
  'Cash withdrawal': 2,
  'Local transfers': 3,
  'International transfer': 2,
};

function m(
  G: number, D: number, T: number, S: number, U: number, C: number, L: number, I: number,
  counts: Partial<Record<Category, number>> = {},
): MonthBudget {
  const c = (k: Category) => counts[k] ?? DEFAULT_COUNTS[k];
  return {
    Groceries: { total: G, count: c('Groceries') },
    Dining: { total: D, count: c('Dining') },
    Transport: { total: T, count: c('Transport') },
    Shopping: { total: S, count: c('Shopping') },
    Utilities: { total: U, count: c('Utilities') },
    'Cash withdrawal': { total: C, count: c('Cash withdrawal') },
    'Local transfers': { total: L, count: c('Local transfers') },
    'International transfer': { total: I, count: c('International transfer') },
  };
}

/**
 * Pinned so the demo narrative is exact:
 *   Shopping Jan–Jun 2026 average = 2,618   →  July 5,248 is a 2.0x spike
 *   Dining   Feb–Jul 2026 average = 2,500   →  August 3,200 is +28%
 *   Groceries Feb–Jul 2026 average = 2,150
 *   August 2026 (1–9 Aug) total    = 23,412 with Transport at 22%
 */
export const BUDGET: Record<string, MonthBudget> = {
  '2025-07': m(2050, 2260, 3480, 2260, 1780, 1500, 3800, 5200),
  '2025-08': m(1980, 2320, 3620, 2540, 1810, 2000, 4100, 4800),
  '2025-09': m(2120, 2180, 3390, 2380, 1750, 1500, 3600, 5400),
  '2025-10': m(2240, 2410, 3710, 2960, 1880, 2000, 4200, 5100),
  '2025-11': m(2060, 2290, 3550, 3180, 1830, 1500, 3900, 5600),
  '2025-12': m(2380, 2620, 3860, 3640, 1920, 2500, 4600, 6200),
  '2026-01': m(2190, 2280, 3520, 2410, 1860, 1500, 3700, 5300),
  '2026-02': m(2180, 2380, 3480, 2880, 1790, 1500, 3900, 5000),
  '2026-03': m(2090, 2540, 3640, 2190, 1870, 2000, 4100, 5500),
  '2026-04': m(2240, 2610, 3720, 3120, 1900, 1500, 4300, 5200),
  '2026-05': m(2110, 2450, 3580, 2640, 1840, 2000, 4000, 5700),
  '2026-06': m(2160, 2390, 3660, 2468, 1910, 1500, 4200, 5400),
  '2026-07': m(2120, 2630, 4180, 5248, 1960, 2000, 5400, 7497, { Shopping: 22 }),
  '2026-08': m(1850, 3200, 5150, 2980, 1420, 1500, 3200, 4112, {
    Groceries: 9, Dining: 24, Transport: 26, Shopping: 11, Utilities: 8,
    'Cash withdrawal': 2, 'Local transfers': 3, 'International transfer': 2,
  }),
};

export const MONTH_KEYS = Object.keys(BUDGET);
export const CURRENT_MONTH = '2026-08';
export const SALARY_AMOUNT = 32000;

/* --------------------------- injected story rows --------------------------- */

/** Rows written by hand because the *narrative* depends on their exact shape. */
interface Injected {
  month: string;
  category: Category;
  merchantKey: string;
  date: string;
  amount: number;
  instrument?: Instrument;
  cardLast4?: string;
}

const INJECTED: Injected[] = [
  // July Shopping spike: two Amazon orders + a run of Noon purchases on 31 July.
  { month: '2026-07', category: 'Shopping', merchantKey: 'amazon', date: '2026-07-28', amount: 1149.0, instrument: 'credit' },
  { month: '2026-07', category: 'Shopping', merchantKey: 'amazon', date: '2026-07-29', amount: 689.0, instrument: 'credit' },
  { month: '2026-07', category: 'Shopping', merchantKey: 'noon', date: '2026-07-31', amount: 149.0, instrument: 'credit' },
  { month: '2026-07', category: 'Shopping', merchantKey: 'noon', date: '2026-07-31', amount: 119.0, instrument: 'credit' },
  { month: '2026-07', category: 'Shopping', merchantKey: 'noon', date: '2026-07-31', amount: 96.0, instrument: 'credit' },
  { month: '2026-07', category: 'Shopping', merchantKey: 'noon', date: '2026-07-31', amount: 89.0, instrument: 'credit' },
  { month: '2026-07', category: 'Shopping', merchantKey: 'noon', date: '2026-07-31', amount: 67.0, instrument: 'credit' },

  // The duplicate pair — same merchant, same day, identical amount.
  { month: '2026-08', category: 'Dining', merchantKey: 'shakeshack', date: '2026-08-04', amount: 168.0, instrument: 'debit' },
  { month: '2026-08', category: 'Dining', merchantKey: 'shakeshack', date: '2026-08-04', amount: 168.0, instrument: 'debit' },
];

/**
 * Subscriptions: fixed amount, same day every month. They are written rather
 * than sampled so recurrence is a fact of the data, not an inference — and so
 * the two music services genuinely overlap.
 *
 * Netflix creeps from AED 39 to AED 55 in May 2026.
 */
const NETFLIX_PRICE: Record<string, number> = {};
for (const k of MONTH_KEYS) NETFLIX_PRICE[k] = k >= '2026-05' ? 55 : 39;

interface Subscription { key: string; amount: number; day: number }

const SUBSCRIPTIONS: Subscription[] = [
  { key: 'netflix', amount: 0, day: 3 },        // amount comes from NETFLIX_PRICE
  { key: 'spotify', amount: 21.99, day: 6 },
  { key: 'fitnessfirst', amount: 299, day: 10 },
  { key: 'prime', amount: 16, day: 11 },
  { key: 'anghami', amount: 19.99, day: 12 },
  { key: 'icloud', amount: 11.99, day: 14 },
  { key: 'careemplus', amount: 49, day: 15 },
];

/* ------------------------- merchant slot templates ------------------------- */

/** Explicit merchant sequences where the demo depends on visit counts. */
const SLOTS: Record<string, Partial<Record<Category, string[]>>> = {
  '2026-08': {
    // 9 grocery trips: 7 Carrefour + Lulu + Spinneys
    Groceries: ['carrefour', 'lulu', 'carrefour', 'carrefour', 'spinneys', 'carrefour', 'carrefour', 'carrefour', 'carrefour'],
    // 4 more Carrefour runs land in Shopping (household / non-food) => 11 visits in total
    Shopping: ['carrefour', 'amazon', 'noon', 'carrefour', 'sharafdg', 'carrefour', 'noon', 'ikea', 'carrefour', 'dkny', 'amazon'],
    // 24 dining rows, of which 8 Talabat; 2 of the 24 are the injected duplicate pair
    Dining: [
      'talabat', 'starbucks', 'talabat', 'deliveroo', 'brews', 'talabat', 'starbucks', 'zuma',
      'talabat', 'brews', 'talabat', 'starbucks', 'deliveroo', 'talabat', 'shakeshack', 'brews',
      'talabat', 'starbucks', 'zuma', 'deliveroo', 'talabat', 'shakeshack',
    ],
    'International transfer': ['tfr_pak', 'tfr_ind'],
  },
  '2026-07': {
    Shopping: ['amazon', 'noon', 'dkny', 'sharafdg', 'ikea', 'dkny', 'noon', 'sharafdg', 'dkny', 'amazon', 'ikea', 'noon', 'dkny', 'sharafdg', 'dkny'],
  },
};

/* ------------------------------ helpers ------------------------------ */

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Splits `total` across `weights.length` rows so the rows sum exactly to `total`. */
function splitExact(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const out = weights.map((w) => r2((total * w) / sum));
  const drift = r2(total - out.reduce((a, b) => a + b, 0));
  let big = 0;
  for (let i = 1; i < out.length; i++) if (out[i] > out[big]) big = i;
  out[big] = r2(out[big] + drift);
  return out;
}

function daysInMonth(monthKey: string): number {
  const [y, mo] = monthKey.split('-').map(Number);
  return new Date(y, mo, 0).getDate();
}

function isWeekend(iso: string): boolean {
  const d = new Date(iso + 'T00:00:00Z').getUTCDay(); // 0 Sun .. 6 Sat
  return d === 0 || d === 6;
}

/** Categories that only ever land on working days (bills, payroll transfers, ATM runs). */
const WEEKDAY_ONLY: Category[] = ['Utilities', 'Local transfers', 'International transfer', 'Cash withdrawal'];
/** Categories with a genuine weekend skew. */
const WEEKEND_SKEWED: Category[] = ['Dining', 'Shopping'];

/** Spreads `count` dates across the month, respecting each category's day-of-week shape. */
function spreadDates(monthKey: string, count: number, lastDay: number, category: Category): string[] {
  const days: string[] = [];
  for (let d = 1; d <= lastDay; d++) days.push(`${monthKey}-${String(d).padStart(2, '0')}`);
  let pool = days;
  if (WEEKDAY_ONLY.includes(category)) {
    const weekdays = days.filter((d) => !isWeekend(d));
    pool = weekdays.length ? weekdays : days;
  }
  const weighted = WEEKEND_SKEWED.includes(category)
    ? pool.flatMap((d) => (isWeekend(d) ? [d, d] : [d]))
    : pool;
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const jitter = Math.floor(rand() * 3) - 1;
    const idx = Math.min(weighted.length - 1, Math.max(0, Math.round((i / Math.max(1, count - 1)) * (weighted.length - 1)) + jitter));
    out.push(weighted[idx]);
  }
  return out.sort();
}

function pickMerchant(category: Category): string {
  const pool = MERCHANTS.filter((mm) => mm.category === category && mm.pick > 0);
  const total = pool.reduce((a, b) => a + b.pick, 0);
  let t = rand() * total;
  for (const p of pool) {
    t -= p.pick;
    if (t <= 0) return p.key;
  }
  return pool[pool.length - 1].key;
}

/**
 * Instrument policy per category. The Cashback Card (…6193) is held but only
 * used for subscriptions — never for Groceries or Dining. That gap is the
 * evidence the RECOVER rule reads.
 */
function chooseInstrument(category: Category, month: string, index: number): { instrument: Instrument; cardLast4: string } {
  if (category === 'Groceries' && month === '2026-08') {
    // pinned: exactly 6 debit, 3 classic-credit
    const debitSlots = [0, 2, 3, 5, 6, 8];
    return debitSlots.includes(index)
      ? { instrument: 'debit', cardLast4: CARD_LAST4.debit }
      : { instrument: 'credit', cardLast4: CARD_LAST4.classicCredit };
  }
  if (category === 'Cash withdrawal') return { instrument: 'debit', cardLast4: CARD_LAST4.debit };
  if (category === 'Local transfers' || category === 'International transfer') {
    return { instrument: 'debit', cardLast4: '0112' };
  }
  const debitBias: Partial<Record<Category, number>> = {
    Groceries: 0.6, Dining: 0.45, Transport: 0.55, Shopping: 0.3, Utilities: 0.2,
  };
  const bias = debitBias[category] ?? 0.5;
  return rand() < bias
    ? { instrument: 'debit', cardLast4: CARD_LAST4.debit }
    : { instrument: 'credit', cardLast4: CARD_LAST4.classicCredit };
}

function accountFor(category: Category): string {
  if (category === 'International transfer') return 'acc-savings';
  return 'acc-current';
}

/* ------------------------------- build ------------------------------- */

function build(): Transaction[] {
  const rows: Transaction[] = [];
  let n = 0;
  const id = () => `t${String(++n).padStart(4, '0')}`;

  for (const monthKey of MONTH_KEYS) {
    const isCurrent = monthKey === CURRENT_MONTH;
    const lastDay = isCurrent ? Number(TODAY.slice(8, 10)) : daysInMonth(monthKey);
    const budget = BUDGET[monthKey];

    for (const cat of Object.keys(budget) as Category[]) {
      const bucket = budget[cat]!;
      const injected = INJECTED.filter((x) => x.month === monthKey && x.category === cat);

      // Fixed-price subscriptions come out of the Utilities bucket first.
      const fixed: { key: string; amount: number; day: number; instrument: Instrument; last4: string }[] = [];
      if (cat === 'Utilities') {
        // Only the ones that have actually been billed by `lastDay`. In the
        // current month the rest are still to come — that is what makes the
        // upcoming-bills answer real rather than a replay of history.
        for (const sub of SUBSCRIPTIONS.filter((x) => x.day <= lastDay)) {
          fixed.push({
            key: sub.key,
            amount: sub.key === 'netflix' ? NETFLIX_PRICE[monthKey] : sub.amount,
            day: sub.day,
            instrument: 'credit',
            last4: CARD_LAST4.cashback,
          });
        }
      }

      const fixedSum = r2(injected.reduce((a, b) => a + b.amount, 0) + fixed.reduce((a, b) => a + b.amount, 0));
      const remainingCount = bucket.count - injected.length - fixed.length;
      const remainingTotal = r2(bucket.total - fixedSum);

      // injected rows
      for (const inj of injected) {
        const instrument = inj.instrument ?? 'credit';
        rows.push({
          id: id(),
          date: inj.date,
          merchant: MERCHANT_BY_KEY[inj.merchantKey].name,
          merchantKey: inj.merchantKey,
          category: cat,
          amount: r2(inj.amount),
          direction: 'out',
          accountId: accountFor(cat),
          cardLast4: inj.cardLast4 ?? (instrument === 'debit' ? CARD_LAST4.debit : CARD_LAST4.classicCredit),
          instrument,
        });
      }

      // fixed subscriptions
      for (const f of fixed) {
        if (f.day > lastDay) continue;
        rows.push({
          id: id(),
          date: `${monthKey}-${String(f.day).padStart(2, '0')}`,
          merchant: MERCHANT_BY_KEY[f.key].name,
          merchantKey: f.key,
          category: cat,
          amount: r2(f.amount),
          direction: 'out',
          accountId: accountFor(cat),
          cardLast4: f.last4,
          instrument: f.instrument,
        });
      }

      if (remainingCount <= 0) continue;

      // merchant slots
      const template = SLOTS[monthKey]?.[cat];
      const keys: string[] = [];
      for (let i = 0; i < remainingCount; i++) {
        keys.push(template && template[i] ? template[i] : pickMerchant(cat));
      }

      const weights = keys.map((k) => MERCHANT_BY_KEY[k].size * (0.75 + rand() * 0.6));
      const amounts = splitExact(remainingTotal, weights);
      const dates = spreadDates(monthKey, remainingCount, lastDay, cat);

      for (let i = 0; i < remainingCount; i++) {
        const { instrument, cardLast4 } = chooseInstrument(cat, monthKey, i);
        rows.push({
          id: id(),
          date: dates[i],
          merchant: MERCHANT_BY_KEY[keys[i]].name,
          merchantKey: keys[i],
          category: cat,
          amount: amounts[i],
          direction: 'out',
          accountId: accountFor(cat),
          cardLast4,
          instrument,
        });
      }
    }

    // Salary credit on the 25th — August's has not landed yet (today is the 9th).
    if (25 <= lastDay) {
      rows.push({
        id: id(),
        date: `${monthKey}-25`,
        merchant: 'Salary Credit',
        merchantKey: 'salary',
        category: 'Income',
        amount: SALARY_AMOUNT,
        direction: 'in',
        accountId: 'acc-current',
        cardLast4: '0112',
        instrument: 'debit',
      });
    }
  }

  rows.sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : a.date.localeCompare(b.date)));
  return rows;
}

export const LEDGER: Transaction[] = build();

export const SPEND = LEDGER.filter((t) => t.direction === 'out');
export const INCOME = LEDGER.filter((t) => t.direction === 'in');
export const DATA_AS_OF = TODAY;

export { isWeekend, daysInMonth, r2 };
