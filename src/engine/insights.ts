/* ------------------------------------------------------------------ *
 * insights.ts — the Discover rule set.
 *
 * Each rule has an explicit trigger threshold and a plain-language
 * template. Rules score themselves deterministically; `discover` returns
 * the three highest scorers for the month. Nothing here is random and
 * nothing here is generated — the same ledger always yields the same
 * insights in the same order.
 * ------------------------------------------------------------------ */

import type { Category, Insight, InsightKind, Transaction } from '../types';
import { SPEND, INCOME } from './ledger';
import { money, num, pct } from './format';
import { addMonths, baselineMonths, formatDay, lastDayOf, monthKey, monthLabel, shortMonthLabel } from './time';
import { TODAY } from './customer';
import { detectRecurring } from './recurrence';

const r2 = (n: number) => Math.round(n * 100) / 100;
const sum = (rows: Transaction[]) => r2(rows.reduce((a, b) => a + b.amount, 0));
const inMonth = (mk: string, category?: Category) =>
  SPEND.filter((t) => t.date.startsWith(mk) && (!category || t.category === category));

/** Trigger thresholds, kept together so they can be reviewed as policy. */
export const THRESHOLDS = {
  concentrationSharePct: 40,
  timingWindowDays: 5,
  timingSharePct: 35,
  streakMonths: 3,
  loyaltyVisits: 6,
  anomalyMultiple: 4,
  duplicateTolerancePct: 1,
  priceCreepPct: 20,
  /** share of prior charges that must sit at the old price for it to count as recurring */
  recurringModalShare: 0.5,
  categorySpikePct: 25,
} as const;

const CATEGORIES_FOR_RULES: Category[] = [
  'Groceries', 'Dining', 'Transport', 'Shopping', 'Utilities',
  'Cash withdrawal', 'Local transfers', 'International transfer',
];

/* --------------------------------- rules --------------------------------- */

function concentration(mk: string): Insight | null {
  const rows = inMonth(mk);
  const total = sum(rows);
  if (!total) return null;
  const byMerchant = new Map<string, number>();
  for (const t of rows) byMerchant.set(t.merchant, (byMerchant.get(t.merchant) ?? 0) + t.amount);
  const top = [...byMerchant.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const share = r2((top.reduce((a, b) => a + b[1], 0) / total) * 100);
  if (share < THRESHOLDS.concentrationSharePct) return null;
  return {
    id: `${mk}-concentration`,
    kind: 'concentration',
    title: 'Three places take most of it',
    short: `${top.map((t) => t[0]).join(', ')} — ${pct(share)} of the month`,
    body: `${top.map((t) => t[0]).join(', ')} account for ${pct(share)} of your ${monthLabel(mk)} spending — ${money(r2(top.reduce((a, b) => a + b[1], 0)))} in total.`,
    score: r2(50 + share / 2),
    amount: r2(top.reduce((a, b) => a + b[1], 0)),
    period: mk,
    txnIds: rows.filter((t) => top.some(([n]) => n === t.merchant)).map((t) => t.id),
    followUps: ['Show those transactions', 'Where did my money go this month?'],
  };
}

function timing(mk: string): Insight | null {
  const salary = INCOME.find((t) => t.date.startsWith(mk));
  if (!salary) return null;
  const rows = inMonth(mk);
  const total = sum(rows);
  if (!total) return null;
  const windowEnd = new Date(salary.date + 'T00:00:00Z');
  windowEnd.setUTCDate(windowEnd.getUTCDate() + THRESHOLDS.timingWindowDays);
  const end = windowEnd.toISOString().slice(0, 10);
  const near = rows.filter((t) => t.date >= salary.date && t.date <= end);
  const share = r2((sum(near) / total) * 100);
  if (share < THRESHOLDS.timingSharePct) return null;
  return {
    id: `${mk}-timing`,
    kind: 'timing',
    title: 'Most of it goes in the first five days',
    short: `${pct(share)} within ${THRESHOLDS.timingWindowDays} days of payday`,
    body: `${pct(share)} of your ${monthLabel(mk)} spending — ${money(sum(near))} — landed within ${THRESHOLDS.timingWindowDays} days of your salary.`,
    score: r2(45 + share / 3),
    amount: sum(near),
    period: mk,
    txnIds: near.map((t) => t.id),
    followUps: ['Show those transactions', 'Compare this month with last month'],
  };
}

function streak(mk: string): Insight | null {
  let best: { category: Category; months: number; from: number; to: number } | null = null;
  for (const c of CATEGORIES_FOR_RULES) {
    const keys = [addMonths(mk, -3), addMonths(mk, -2), addMonths(mk, -1)];
    const vals = keys.map((k) => sum(inMonth(k, c)));
    const rising = vals.every((v, idx) => idx === 0 || v > vals[idx - 1]);
    if (rising && vals[0] > 0) {
      const growth = (vals[2] - vals[0]) / vals[0];
      if (!best || growth > (best.to - best.from) / best.from) {
        best = { category: c, months: THRESHOLDS.streakMonths, from: vals[0], to: vals[2] };
      }
    }
  }
  if (!best) return null;
  return {
    id: `${mk}-streak-${best.category}`,
    kind: 'streak',
    title: `${best.category} has risen ${best.months} months running`,
    short: `${best.category}, ${money(r2(best.from))} to ${money(r2(best.to))} over ${best.months} months`,
    body: `${best.category} went from ${money(r2(best.from))} to ${money(r2(best.to))} over the last ${best.months} months.`,
    score: r2(55 + best.months * 4),
    amount: r2(best.to),
    period: mk,
    txnIds: inMonth(addMonths(mk, -1), best.category).map((t) => t.id),
    followUps: [`How much did I spend on ${best.category.toLowerCase()} last month?`, 'Why was July so expensive?'],
  };
}

function loyalty(mk: string): Insight | null {
  const rows = inMonth(mk);
  const counts = new Map<string, { visits: number; total: number; name: string }>();
  for (const t of rows) {
    const cur = counts.get(t.merchantKey) ?? { visits: 0, total: 0, name: t.merchant };
    cur.visits += 1;
    cur.total += t.amount;
    counts.set(t.merchantKey, cur);
  }
  const top = [...counts.entries()].sort((a, b) => b[1].visits - a[1].visits)[0];
  if (!top || top[1].visits < THRESHOLDS.loyaltyVisits) return null;
  return {
    id: `${mk}-loyalty`,
    kind: 'loyalty',
    title: `${top[1].name} ${num(top[1].visits)} times this month`,
    short: `${top[1].name}, ${num(top[1].visits)} visits at ${money(r2(top[1].total / top[1].visits))} a time`,
    body: `You visited ${top[1].name} ${num(top[1].visits)} times in ${monthLabel(mk)}, spending ${money(r2(top[1].total))} — an average of ${money(r2(top[1].total / top[1].visits))} a visit.`,
    score: r2(60 + Math.min(15, top[1].visits)),
    amount: r2(top[1].total),
    period: mk,
    txnIds: rows.filter((t) => t.merchantKey === top[0]).map((t) => t.id),
    followUps: [`How many times did I visit ${top[1].name}?`, 'Show my groceries this month'],
  };
}

function anomalyRule(mk: string): Insight | null {
  // A charge that recurs at the same amount every month is the opposite of
  // unusual, however large it is. The gym fee is not an anomaly.
  const recurring = new Set(detectRecurring().map((r) => r.merchantKey));

  let best: { txn: Transaction; ratio: number } | null = null;
  for (const c of CATEGORIES_FOR_RULES) {
    const rows = inMonth(mk, c);
    if (rows.length < 4) continue;
    const avg = sum(rows) / rows.length;
    for (const t of rows) {
      if (recurring.has(t.merchantKey)) continue;
      const ratio = t.amount / avg;
      if (ratio >= THRESHOLDS.anomalyMultiple && (!best || ratio > best.ratio)) best = { txn: t, ratio };
    }
  }
  if (!best) return null;
  return {
    id: `${mk}-anomaly-${best.txn.id}`,
    kind: 'anomaly',
    title: 'One charge stands well above the rest',
    short: `${best.txn.merchant} on ${formatDay(best.txn.date)}, ${num(Math.round(best.ratio * 10) / 10)}x your usual`,
    body: `${best.txn.merchant} on ${formatDay(best.txn.date)} was ${money(best.txn.amount)} — about ${num(Math.round(best.ratio * 10) / 10)}x your typical ${best.txn.category.toLowerCase()} transaction that month.`,
    score: r2(65 + Math.min(15, best.ratio * 2)),
    amount: best.txn.amount,
    period: mk,
    txnIds: [best.txn.id],
    followUps: ['Why was July so expensive?', 'Show transactions above AED 500'],
  };
}

function duplicates(mk: string): Insight | null {
  const rows = inMonth(mk);
  const groups = new Map<string, Transaction[]>();
  for (const t of rows) {
    const k = `${t.merchantKey}|${t.date}`;
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const a = group[i], b = group[j];
        const diff = Math.abs(a.amount - b.amount) / Math.max(a.amount, b.amount) * 100;
        if (diff <= THRESHOLDS.duplicateTolerancePct) {
          return {
            id: `${mk}-duplicate-${a.id}`,
            kind: 'duplicate',
            title: 'A charge that looks doubled',
            short: `${a.merchant} charged ${money(a.amount)} twice on ${formatDay(a.date)}`,
            body: `${a.merchant} charged ${money(a.amount)} twice on ${formatDay(a.date)}. If that was not intentional, it is worth raising.`,
            score: r2(90 + Math.min(8, a.amount / 100)),
            amount: r2(a.amount * 2),
            period: mk,
            txnIds: [a.id, b.id],
            followUps: ['I never made this transaction', 'Show my dining this month'],
          };
        }
      }
    }
  }
  return null;
}

/**
 * Price creep. The "is this recurring?" question is answered by
 * recurrence.ts — this rule only decides whether the increase is worth
 * mentioning and how to say it.
 */
function priceCreep(mk: string): Insight | null {
  const asOf = mk === monthKey(TODAY) ? TODAY : `${mk}-${String(lastDayOf(mk)).padStart(2, '0')}`;
  const risen = detectRecurring(asOf)
    .filter((r) => r.increasePct !== undefined && r.increasePct >= THRESHOLDS.priceCreepPct)
    .sort((a, b) => (b.increasePct ?? 0) - (a.increasePct ?? 0))[0];
  if (!risen) return null;

  return {
    id: `${mk}-pricecreep-${risen.merchantKey}`,
    kind: 'priceCreep',
    title: `${risen.merchant} costs ${pct(risen.increasePct!)} more than it used to`,
    short: `${risen.merchant}, ${money(risen.previousAmount!)} to ${money(risen.amount)} a month`,
    body: `Your ${risen.merchant} subscription moved from ${money(risen.previousAmount!)} to ${money(risen.amount)} a month. It has been at the higher price ever since.`,
    score: r2(82 + Math.min(8, risen.increasePct! / 10)),
    amount: risen.amount,
    period: mk,
    txnIds: risen.txnIds,
    followUps: ['Analyse my subscriptions', 'Show my bills this month'],
  };
}

function categorySpike(mk: string): Insight | null {
  let best: { category: Category; total: number; base: number; deltaPct: number } | null = null;
  for (const c of CATEGORIES_FOR_RULES) {
    const total = sum(inMonth(mk, c));
    const base = r2(baselineMonths(mk, 6).map((m) => sum(inMonth(m, c))).reduce((a, b) => a + b, 0) / 6);
    if (!base) continue;
    const deltaPct = r2(((total - base) / base) * 100);
    if (deltaPct < THRESHOLDS.categorySpikePct) continue;
    if (!best || deltaPct > best.deltaPct) best = { category: c, total, base, deltaPct };
  }
  if (!best) return null;
  return {
    id: `${mk}-spike-${best.category}`,
    kind: 'categorySpike',
    title: 'Category Spending Increase',
    short: `${best.category} up ${pct(best.deltaPct)} on your ${money(best.base)} average`,
    body: `Your total ${best.category} spending in ${monthLabel(mk)} was ${money(best.total)} which is higher than your ${money(best.base)} six-month average.`,
    score: r2(55 + Math.min(20, best.deltaPct / 5)),
    amount: best.total,
    period: mk,
    txnIds: inMonth(mk, best.category).map((t) => t.id),
    followUps: ['Why so high?', 'Which merchants?'],
  };
}

/* ------------------------------- collection ------------------------------- */

const RULES: ((mk: string) => Insight | null)[] = [
  duplicates, priceCreep, loyalty, anomalyRule, streak, concentration, timing, categorySpike,
];

const cache = new Map<string, Insight[]>();

export function collectInsights(mk: string): Insight[] {
  const hit = cache.get(mk);
  if (hit) return hit;
  const out = RULES.map((r) => r(mk)).filter((x): x is Insight => x !== null).sort((a, b) => b.score - a.score);
  cache.set(mk, out);
  return out;
}

export function findInsight(mk: string, kind: InsightKind): Insight | undefined {
  return collectInsights(mk).find((i) => i.kind === kind);
}

/** The insight shown on the home screen card — July's Shopping spike. */
export const HOME_INSIGHT_MONTH = '2026-07';
export const HOME_INSIGHT_PUBLISHED = '2026-08-03';

export function homeInsight(): Insight {
  return findInsight(HOME_INSIGHT_MONTH, 'categorySpike')!;
}

/** Six-month trailing series for the mini chart on the home card. */
export function homeInsightSeries(): { label: string; value: number; focus: boolean }[] {
  const category: Category = 'Shopping';
  const months = [
    addMonths(HOME_INSIGHT_MONTH, -4), addMonths(HOME_INSIGHT_MONTH, -3),
    addMonths(HOME_INSIGHT_MONTH, -2), addMonths(HOME_INSIGHT_MONTH, -1), HOME_INSIGHT_MONTH,
  ];
  return months.map((m) => ({ label: shortMonthLabel(m), value: sum(inMonth(m, category)), focus: m === HOME_INSIGHT_MONTH }));
}
