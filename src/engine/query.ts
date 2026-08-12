/* ------------------------------------------------------------------ *
 * query.ts — pure functions over the ledger.
 *
 * Every number the customer ever sees is produced here. These functions
 * return data, never prose: no sentence, no currency symbol, no locale
 * formatting. narrator.ts turns this into language.
 * ------------------------------------------------------------------ */

import type {
  Category, Comparison, Customer, Driver, Entities, Insight, Interpretation, RankRow, SessionState,
  ResultObject, SeriesPoint, Transaction,
} from '../types';
import { CARD_LAST4, CUSTOMER, TODAY } from './customer';
import { INCOME, SPEND } from './ledger';
import { collectInsights, measureConcentration, measureStreak, measureTiming, THRESHOLDS } from './insights';
import { matchCards } from './cardmatch';
import { buildSavingsPlan } from './savings';
import { buildHealthScore, buildMetrics, buildPersonality } from './metrics';
import { monthlySubscriptionCost, overlappingServices, subscriptions } from './recurrence';
import { buildIdleCashPlan } from './idlecash';
import {
  addMonths, baselineMonths, dayOfWeek, formatDay, monthKey, monthLabel,
  shortMonthLabel, trailingMonths,
} from './time';

const r2 = (n: number) => Math.round(n * 100) / 100;
const sum = (rows: Transaction[]) => r2(rows.reduce((a, b) => a + b.amount, 0));

const ROW_CAP = 4;

interface Filter {
  from: string;
  to: string;
  category?: Category;
  merchantKey?: string;
  amountMin?: number;
  amountMax?: number;
  accountId?: string;
}

export function rowsFor(f: Filter): Transaction[] {
  return SPEND.filter((t) => {
    if (t.date < f.from || t.date > f.to) return false;
    if (f.category && t.category !== f.category) return false;
    if (f.merchantKey && t.merchantKey !== f.merchantKey) return false;
    if (f.amountMin !== undefined && t.amount <= f.amountMin) return false;
    if (f.amountMax !== undefined && t.amount >= f.amountMax) return false;
    if (f.accountId && t.accountId !== f.accountId) return false;
    return true;
  });
}

function monthRows(mk: string, category?: Category, merchantKey?: string): Transaction[] {
  return rowsFor({ from: `${mk}-01`, to: `${mk}-31`, category, merchantKey });
}

/* ------------------------------ comparisons ------------------------------ */

function monthlyBaseline(mk: string, category?: Category, merchantKey?: string, n = 6): Comparison {
  const months = baselineMonths(mk, n);
  const totals = months.map((m) => sum(monthRows(m, category, merchantKey)));
  const baselineValue = r2(totals.reduce((a, b) => a + b, 0) / n);
  return {
    baselineLabel: `${n}-month average`,
    baselineValue,
    deltaPct: 0,
    deltaAbsPct: 0,
    direction: 'flat',
  };
}

function withDelta(total: number, base: Comparison): Comparison {
  const deltaPct = base.baselineValue === 0 ? 0 : r2(((total - base.baselineValue) / base.baselineValue) * 100);
  return {
    ...base,
    deltaPct,
    deltaAbsPct: r2(Math.abs(deltaPct)),
    multiple: base.baselineValue ? r2(total / base.baselineValue) : undefined,
    direction: Math.abs(deltaPct) < 2 ? 'flat' : deltaPct > 0 ? 'up' : 'down',
  };
}

/** Weekend scope compares against the previous four weekends. */
function weekendBaseline(from: string, category?: Category, merchantKey?: string): Comparison {
  const totals: number[] = [];
  for (let w = 1; w <= 4; w++) {
    const sat = shiftDays(from, -7 * w);
    const sun = shiftDays(sat, 1);
    totals.push(sum(rowsFor({ from: sat, to: sun, category, merchantKey })));
  }
  return {
    baselineLabel: 'last 4 weekends',
    baselineValue: r2(totals.reduce((a, b) => a + b, 0) / 4),
    deltaPct: 0, deltaAbsPct: 0, direction: 'flat',
  };
}

function shiftDays(iso: string, delta: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
}

/* -------------------------------- series -------------------------------- */

function monthSeries(mk: string, category?: Category, merchantKey?: string): SeriesPoint[] {
  return trailingMonths(mk, 6).map((m) => ({
    label: shortMonthLabel(m),
    value: sum(monthRows(m, category, merchantKey)),
    focus: m === mk,
  }));
}

function daySeries(from: string, to: string, category?: Category, merchantKey?: string): SeriesPoint[] {
  const out: SeriesPoint[] = [];
  const n = Math.min(daysBetween(from, to), 6);
  let cursor = n === daysBetween(from, to) ? from : shiftDays(to, -(n - 1));
  for (let i = 0; i < n; i++) {
    out.push({
      label: formatDay(cursor),
      value: sum(rowsFor({ from: cursor, to: cursor, category, merchantKey })),
      focus: cursor === to,
    });
    cursor = shiftDays(cursor, 1);
  }
  return out;
}

/* ---------------------------- instrument split ---------------------------- */

/**
 * How the queried spend was paid for. `eligibleTotal` is the spend that did
 * NOT go through the Cashback Card — the base the RECOVER/UPGRADE rules price.
 */
function instrumentSplit(rows: Transaction[]) {
  const onCashback = rows.filter((t) => t.cardLast4 === CARD_LAST4.cashback);
  const eligible = rows.filter((t) => t.cardLast4 !== CARD_LAST4.cashback);
  const debit = rows.filter((t) => t.instrument === 'debit');
  const credit = rows.filter((t) => t.instrument === 'credit');
  return {
    debitCount: debit.length,
    creditCount: credit.length,
    debitTotal: sum(debit),
    creditTotal: sum(credit),
    onCashbackCardTotal: sum(onCashback),
    eligibleTotal: sum(eligible),
    eligibleTxnIds: eligible.map((t) => t.id),
  };
}

/* --------------------------------- base --------------------------------- */

function baseResult(i: Interpretation): ResultObject {
  const p = i.entities.period!;
  return {
    intent: i.intent,
    scope: {
      category: i.entities.category,
      merchant: i.entities.merchant,
      period: { label: p.label, from: p.from, to: p.to, partial: p.partial, kind: p.kind },
      accountId: i.entities.accountId,
      amountMin: i.entities.amountMin,
      amountMax: i.entities.amountMax,
    },
    total: 0,
    count: 0,
    average: 0,
    language: i.language,
    dataAsOf: TODAY,
  };
}

function attachTrend(res: ResultObject, e: Entities, rows: Transaction[]) {
  const p = e.period!;
  res.total = sum(rows);
  res.count = rows.length;
  res.average = rows.length ? r2(res.total / rows.length) : 0;
  res.instrumentSplit = instrumentSplit(rows);

  if (p.kind === 'month') {
    const mk = monthKey(p.from);
    const baseline = monthlyBaseline(mk, e.category, e.merchantKey);
    // A zero baseline means there is no history for this scope — say nothing
    // rather than claiming an average of nil.
    if (baseline.baselineValue > 0) res.comparison = withDelta(res.total, baseline);
    res.series = monthSeries(mk, e.category, e.merchantKey);
  } else if (p.kind === 'weekend') {
    const wk = weekendBaseline(p.from, e.category, e.merchantKey);
    if (wk.baselineValue > 0) res.comparison = withDelta(res.total, wk);
    res.series = daySeries(p.from, p.to, e.category, e.merchantKey);
  } else if (daysBetween(p.from, p.to) <= 10) {
    res.series = daySeries(p.from, p.to, e.category, e.merchantKey);
  } else {
    const mk = monthKey(p.to);
    res.series = monthSeries(mk, e.category, e.merchantKey);
  }
}

/* ------------------------------- queries ------------------------------- */

export function categorySpend(i: Interpretation): ResultObject {
  const e = i.entities;
  const p = e.period!;
  const res = baseResult(i);
  const rows = rowsFor({ from: p.from, to: p.to, category: e.category });
  attachTrend(res, e, rows);
  res.rows = [...rows].sort((a, b) => b.amount - a.amount).slice(0, ROW_CAP);
  res.rowsTotal = rows.length;
  return res;
}

export function merchantSpend(i: Interpretation): ResultObject {
  const e = i.entities;
  const p = e.period!;
  const res = baseResult(i);
  const rows = rowsFor({ from: p.from, to: p.to, merchantKey: e.merchantKey });
  attachTrend(res, e, rows);
  const sorted = [...rows].sort((a, b) => b.date.localeCompare(a.date));
  res.rows = sorted.slice(0, ROW_CAP);
  res.rowsTotal = rows.length;
  if (rows.length) {
    res.merchantSummary = {
      name: e.merchant!,
      merchantKey: e.merchantKey!,
      visits: rows.length,
      total: res.total,
      average: res.average,
      lastVisit: sorted[0].date,
    };
  }
  return res;
}

export function timeWindowSpend(i: Interpretation): ResultObject {
  const e = i.entities;
  const p = e.period!;
  const res = baseResult(i);
  const rows = rowsFor({ from: p.from, to: p.to });
  attachTrend(res, e, rows);
  res.ranking = rankCategories(rows, res.total);
  res.rows = [...rows].sort((a, b) => b.amount - a.amount).slice(0, ROW_CAP);
  res.rowsTotal = rows.length;
  return res;
}

export function amountFilter(i: Interpretation): ResultObject {
  const e = i.entities;
  const p = e.period!;
  const res = baseResult(i);
  const rows = rowsFor({
    from: p.from, to: p.to, category: e.category, merchantKey: e.merchantKey,
    amountMin: e.amountMin, amountMax: e.amountMax,
  });
  res.total = sum(rows);
  res.count = rows.length;
  res.average = rows.length ? r2(res.total / rows.length) : 0;
  res.rows = [...rows].sort((a, b) => b.amount - a.amount).slice(0, ROW_CAP);
  res.rowsTotal = rows.length;
  res.instrumentSplit = instrumentSplit(rows);
  return res;
}

function rankCategories(rows: Transaction[], total: number): RankRow[] {
  const map = new Map<string, { value: number; count: number }>();
  for (const t of rows) {
    const cur = map.get(t.category) ?? { value: 0, count: 0 };
    cur.value += t.amount;
    cur.count += 1;
    map.set(t.category, cur);
  }
  return [...map.entries()]
    .map(([label, v]) => ({ label, value: r2(v.value), sharePct: total ? r2((v.value / total) * 100) : 0, count: v.count }))
    .sort((a, b) => b.value - a.value);
}

function rankMerchants(rows: Transaction[], total: number): RankRow[] {
  const map = new Map<string, { value: number; count: number; key: string }>();
  for (const t of rows) {
    const cur = map.get(t.merchant) ?? { value: 0, count: 0, key: t.merchantKey };
    cur.value += t.amount;
    cur.count += 1;
    map.set(t.merchant, cur);
  }
  return [...map.entries()]
    .map(([label, v]) => ({
      label,
      value: r2(v.value),
      sharePct: total ? r2((v.value / total) * 100) : 0,
      count: v.count,
      merchantKey: v.key,
    }))
    .sort((a, b) => b.value - a.value);
}

export function topRanking(i: Interpretation): ResultObject {
  const e = i.entities;
  const p = e.period!;
  const res = baseResult(i);
  // "Which merchants?" keeps whatever category the customer was already looking
  // at and breaks it down one level further.
  const byMerchant = e.variant === 'merchants';
  const rows = rowsFor({ from: p.from, to: p.to, category: byMerchant ? e.category : undefined });
  attachTrend(res, e, rows);
  res.ranking = byMerchant ? rankMerchants(rows, res.total) : rankCategories(rows, res.total);
  if (byMerchant) {
    res.rows = [...rows].sort((a, b) => b.amount - a.amount).slice(0, ROW_CAP);
    res.rowsTotal = rows.length;
  }
  return res;
}

/** The rows behind the answer the customer was just given. */
export function listTransactions(i: Interpretation): ResultObject {
  const e = i.entities;
  const p = e.period!;
  const res = baseResult(i);
  const rows = rowsFor({ from: p.from, to: p.to, category: e.category, merchantKey: e.merchantKey });
  res.total = sum(rows);
  res.count = rows.length;
  res.average = rows.length ? r2(res.total / rows.length) : 0;
  res.instrumentSplit = instrumentSplit(rows);
  res.rows = [...rows].sort((a, b) => b.amount - a.amount).slice(0, 6);
  res.rowsTotal = rows.length;
  return res;
}

export function periodComparison(i: Interpretation): ResultObject {
  const e = i.entities;
  const p = e.period!;
  const res = baseResult(i);
  const rows = rowsFor({ from: p.from, to: p.to, category: e.category, merchantKey: e.merchantKey });
  res.total = sum(rows);
  res.count = rows.length;
  res.average = rows.length ? r2(res.total / rows.length) : 0;

  const mk = monthKey(p.from);
  const prevMk = addMonths(mk, -1);
  const prevRows = monthRows(prevMk, e.category, e.merchantKey);
  const prevTotal = sum(prevRows);

  const cmpDelta = prevTotal ? r2(((res.total - prevTotal) / prevTotal) * 100) : 0;
  res.comparison = {
    baselineLabel: monthLabel(prevMk),
    baselineValue: prevTotal,
    deltaPct: cmpDelta,
    deltaAbsPct: r2(Math.abs(cmpDelta)),
    direction: prevTotal === 0 ? 'flat' : res.total > prevTotal ? 'up' : res.total < prevTotal ? 'down' : 'flat',
  };
  res.series = [
    { label: shortMonthLabel(prevMk), value: prevTotal },
    { label: shortMonthLabel(mk), value: res.total, focus: true },
  ];
  res.ranking = rankCategories(rows, res.total).slice(0, 4);
  res.compareSeries = rankCategories(prevRows, prevTotal)
    .filter((r) => res.ranking!.some((x) => x.label === r.label))
    .map((r) => ({ label: r.label, value: r.value }));
  res.instrumentSplit = instrumentSplit(rows);
  return res;
}

export function frequency(i: Interpretation): ResultObject {
  const e = i.entities;
  const p = e.period!;
  const res = baseResult(i);
  const rows = rowsFor({ from: p.from, to: p.to, merchantKey: e.merchantKey, category: e.merchantKey ? undefined : e.category });
  res.total = sum(rows);
  res.count = rows.length;
  res.average = rows.length ? r2(res.total / rows.length) : 0;
  res.instrumentSplit = instrumentSplit(rows);
  const sorted = [...rows].sort((a, b) => b.date.localeCompare(a.date));
  res.rows = sorted.slice(0, ROW_CAP);
  res.rowsTotal = rows.length;
  if (e.merchantKey && rows.length) {
    res.merchantSummary = {
      name: e.merchant!, merchantKey: e.merchantKey, visits: rows.length,
      total: res.total, average: res.average, lastVisit: sorted[0].date,
    };
  }
  if (p.kind === 'month') {
    const mk = monthKey(p.from);
    res.series = trailingMonths(mk, 6).map((m) => ({
      label: shortMonthLabel(m),
      value: monthRows(m, e.merchantKey ? undefined : e.category, e.merchantKey).length,
      focus: m === mk,
    }));
  }
  return res;
}

/**
 * Decomposition: which clusters of spend explain the period, and what the
 * period would have looked like without them.
 */
export function decomposition(i: Interpretation): ResultObject {
  // Decomposition explains a category, not a single merchant.
  const e = { ...i.entities, merchant: undefined, merchantKey: undefined };
  const p = e.period!;
  const mk = monthKey(p.from);

  // With no category given, decompose the category that deviates most from its own baseline.
  if (!e.category) {
    let winner: Category | undefined;
    let winnerDelta = -Infinity;
    const cats = rankCategories(rowsFor({ from: p.from, to: p.to }), 1);
    for (const c of cats) {
      const cat = c.label as Category;
      const base = monthlyBaseline(mk, cat).baselineValue;
      const delta = c.value - base;
      if (delta > winnerDelta) { winnerDelta = delta; winner = cat; }
    }
    e.category = winner;
  }

  const res = baseResult({ ...i, entities: e });
  const rows = rowsFor({ from: p.from, to: p.to, category: e.category });
  attachTrend(res, e, rows);

  // Cluster by merchant + day: a five-order run at one merchant on one day is one story.
  const clusters = new Map<string, Transaction[]>();
  for (const t of rows) {
    const k = `${t.merchantKey}|${t.date}`;
    clusters.set(k, [...(clusters.get(k) ?? []), t]);
  }
  const ranked = [...clusters.values()]
    .map((group) => ({ group, value: sum(group) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 3);

  const drivers: Driver[] = ranked.map(({ group, value }) => ({
    label: group.length > 1
      ? `${group[0].merchant} — ${group.length} orders on ${formatDay(group[0].date)}`
      : `${group[0].merchant} — ${formatDay(group[0].date)}`,
    value,
    sharePct: res.total ? r2((value / res.total) * 100) : 0,
    merchantKey: group[0].merchantKey,
    txnIds: group.map((t) => t.id),
  }));

  const withoutDrivers = r2(res.total - drivers.reduce((a, b) => a + b.value, 0));
  const baselineValue = res.comparison?.baselineValue ?? 0;
  const gap = baselineValue ? ((withoutDrivers - baselineValue) / baselineValue) * 100 : 0;
  res.drivers = drivers;
  res.counterfactual = {
    withoutDrivers,
    baselineValue,
    verdict: Math.abs(gap) <= 15 ? 'closeToNormal' : gap > 15 ? 'stillHigh' : 'belowNormal',
  };
  res.rows = ranked.flatMap((r) => r.group).slice(0, ROW_CAP);
  res.rowsTotal = rows.length;
  return res;
}

export function anomaly(i: Interpretation, _c?: Customer, session?: SessionState): ResultObject {
  const e = i.entities;
  const p = e.period!;
  const res = baseResult(i);
  const rows = rowsFor({ from: p.from, to: p.to, category: e.category });
  res.total = sum(rows);
  res.count = rows.length;
  res.average = rows.length ? r2(res.total / rows.length) : 0;
  const alerts = collectInsights(monthKey(p.from)).filter((x) => x.kind === 'duplicate' || x.kind === 'anomaly' || x.kind === 'priceCreep');
  const { kept, filtered } = unseen(alerts, session, i.entities.namedFinding);
  res.insights = kept;
  res.filteredAsSeen = filtered;
  res.rows = res.insights.flatMap((x) => x.txnIds).map((id) => SPEND.find((t) => t.id === id)!).filter(Boolean).slice(0, ROW_CAP);
  res.rowsTotal = res.rows.length;
  return res;
}

/**
 * Findings already shown this session are filtered out. Asking for one by
 * name bypasses the filter — "find duplicate charges" should always show the
 * duplicate, even if the briefing mentioned it first.
 */
function unseen(list: Insight[], session: SessionState | undefined, named?: string): {
  kept: Insight[]; filtered: string[];
} {
  const seen = new Set(session?.surfaced ?? []);
  const filtered: string[] = [];
  const kept = list.filter((x) => {
    if (named && x.kind === named) return true;
    if (seen.has(x.id)) { filtered.push(x.id); return false; }
    return true;
  });
  return { kept, filtered };
}

export function discover(i: Interpretation, _c?: Customer, session?: SessionState): ResultObject {
  const e = i.entities;
  const p = e.period!;
  const res = baseResult(i);
  const rows = rowsFor({ from: p.from, to: p.to });
  res.total = sum(rows);
  res.count = rows.length;
  res.average = rows.length ? r2(res.total / rows.length) : 0;
  const all = collectInsights(monthKey(p.from));
  const { kept, filtered } = unseen(all, session, i.entities.namedFinding);
  res.insights = kept.slice(0, 3);
  res.filteredAsSeen = filtered;
  return res;
}

export function balance(i: Interpretation): ResultObject {
  const res = baseResult(i);
  const accounts = CUSTOMER.accounts;
  res.balances = {
    accounts,
    totalAvailable: r2(accounts.reduce((a, b) => a + b.availableBalance, 0)),
    totalCurrent: r2(accounts.reduce((a, b) => a + b.currentBalance, 0)),
  };
  res.total = res.balances.totalAvailable;
  res.count = accounts.length;
  return res;
}

/**
 * Which card is worth the most to this customer, priced from their own rows.
 * `customer` is threaded in because holdings and eligibility change the answer.
 */
export function cardAdvice(i: Interpretation, customer: Customer = CUSTOMER): ResultObject {
  const res = baseResult(i);
  const match = matchCards(customer, i.entities.category);
  res.cardMatch = match;
  res.total = match.best.netAnnual;
  res.count = match.ranked.length;
  res.average = match.eligibleSpendAnnual;
  return res;
}

/**
 * Two answers to "how can I save money?", in priority order: earn more on the
 * same spend (routing each category to the card that pays best on it), then
 * spend less where the customer has drifted above their own norm.
 */
export function saveMoney(i: Interpretation, customer: Customer = CUSTOMER): ResultObject {
  const res = baseResult(i);
  const plan = buildSavingsPlan(customer);
  res.savingsPlan = plan;
  res.total = plan.netUpliftAnnual;
  res.count = plan.steps.length;
  res.average = plan.noNewProductUpliftAnnual;
  return res;
}

/** The deposit side: what idle balances and the monthly surplus could earn. */
export function growSavings(i: Interpretation, customer: Customer = CUSTOMER): ResultObject {
  const res = baseResult(i);
  const plan = buildIdleCashPlan(customer);
  res.idleCash = plan;
  res.balances = {
    accounts: customer.accounts,
    totalAvailable: r2(customer.accounts.reduce((a, b) => a + b.availableBalance, 0)),
    totalCurrent: r2(customer.accounts.reduce((a, b) => a + b.currentBalance, 0)),
  };
  res.total = plan.totalInterestAnnual;
  res.count = plan.accounts.length;
  res.average = plan.idleNow;
  return res;
}

/* ------------------------- briefing, bills, subs, health ------------------------- */

/** A short read on where the customer stands, plus the one thing worth a look. */
export function briefing(i: Interpretation, customer: Customer = CUSTOMER, session?: SessionState): ResultObject {
  const res = baseResult(i);
  const cadence = i.entities.cadence ?? 'day';
  const m = buildMetrics(customer);

  // The biggest single charge of the week is something we can actually see.
  // A "next bill" would be a forecast dressed up as a fact: the bank sees card
  // charges land, it does not hold the merchant's billing calendar.
  const weekRows = rowsFor({ from: shiftDays(TODAY, -6), to: TODAY });
  const biggest = [...weekRows].sort((a, b) => b.amount - a.amount)[0];
  const { kept } = unseen(collectInsights(monthKey(TODAY)), session, i.entities.namedFinding);

  res.briefing = {
    cadence,
    periodLabel: 'the week',
    spent: m.lastSevenDays,
    pacedBaseline: m.pacedBaseline,
    pacePct: m.pacePct,
    paceMultiple: m.paceMultiple,
    paceDirection: m.paceDirection,
    biggest: biggest
      ? { merchant: biggest.merchant, merchantKey: biggest.merchantKey, amount: biggest.amount, date: biggest.date }
      : undefined,
    worthALook: kept[0],
    weekSeries: m.weekSeries,
  };
  res.insights = kept[0] ? [kept[0]] : [];
  res.total = res.briefing.spent;
  return res;
}

/** Findings first: what to do about the subscriptions, not an inventory. */
export function subscriptionsQuery(i: Interpretation, _c?: Customer, session?: SessionState): ResultObject {
  const res = baseResult(i);
  const all = subscriptions();
  const overlaps = overlappingServices();
  const seen = new Set(session?.surfaced ?? []);
  const filtered: string[] = [];

  const findings: NonNullable<ResultObject['subscriptionsView']>['findings'] = [];

  for (const o of overlaps) {
    const id = `subs-overlap-${o.service}`;
    if (seen.has(id) && !i.entities.namedFinding) { filtered.push(id); continue; }
    // The finding is not that they bill monthly — everything here does. It is
    // that one of the two is redundant, and what dropping it keeps.
    const cheapest = Math.min(...o.items.map((x) => x.amount));
    findings.push({
      id,
      kind: 'overlap',
      service: o.service,
      monthlyAmount: o.monthlyCost,
      savingAnnual: r2(cheapest * 12),
      items: o.items.map((x) => ({ merchant: x.merchant, merchantKey: x.merchantKey, amount: x.amount })),
    });
  }

  // A price rise is visible on the subscription's own row, so it is not
  // promoted to a finding as well — that listed Netflix twice. Findings are
  // for what the list cannot show you, and an overlap is exactly that.

  res.subscriptionsView = {
    monthlyTotal: monthlySubscriptionCost(),
    count: all.length,
    findings,
    all: all.map((x) => ({
      merchant: x.merchant,
      merchantKey: x.merchantKey,
      amount: x.amount,
      day: x.day,
      increasePct: x.increasePct,
      previousAmount: x.previousAmount,
    })),
  };
  res.filteredAsSeen = filtered;
  res.total = res.subscriptionsView.monthlyTotal;
  res.count = res.subscriptionsView.count;
  return res;
}

/**
 * A pattern, asked for directly. The threshold in insights.ts decides whether
 * we volunteer it unprompted; here the customer asked, so they get the
 * measurement either way — including "your spending is not concentrated".
 */
export function patterns(i: Interpretation): ResultObject {
  const res = baseResult(i);
  const kind = i.entities.patternKind ?? 'concentration';
  const thisMonth = monthKey(TODAY);

  if (kind === 'concentration') {
    const m = measureConcentration(thisMonth);
    if (m) {
      res.pattern = {
        kind,
        monthKey: thisMonth,
        monthLabel: monthLabel(thisMonth),
        notable: m.sharePct >= THRESHOLDS.concentrationSharePct,
        sharePct: m.sharePct,
        merchants: m.merchants,
      };
      res.total = m.topTotal;
      res.ranking = m.merchants.map((x) => ({
        label: x.merchant, value: x.amount, sharePct: x.sharePct, count: x.count, merchantKey: x.merchantKey,
      }));
    }
    return res;
  }

  if (kind === 'timing') {
    // Payday timing needs a month that actually contains a salary credit —
    // this early in August there is not one yet, so read the last complete month.
    for (const mk of [thisMonth, ...baselineMonths(thisMonth, 3).reverse()]) {
      const m = measureTiming(mk);
      if (!m) continue;
      res.pattern = {
        kind,
        monthKey: mk,
        monthLabel: monthLabel(mk),
        notable: m.sharePct >= THRESHOLDS.timingSharePct,
        sharePct: m.sharePct,
        windowDays: m.windowDays,
        nearTotal: m.nearTotal,
      };
      res.total = m.nearTotal;
      break;
    }
    return res;
  }

  const m = measureStreak(thisMonth);
  if (m) {
    res.pattern = {
      kind: 'streak',
      monthKey: thisMonth,
      monthLabel: monthLabel(thisMonth),
      notable: true,
      category: m.category,
      series: m.series.map((p, idx) => ({ ...p, focus: idx === m.series.length - 1 })),
      from: m.from,
      to: m.to,
      growthPct: m.growthPct,
    };
    res.total = m.to;
    res.series = res.pattern.series;
  }
  return res;
}

export function healthScore(i: Interpretation, customer: Customer = CUSTOMER): ResultObject {
  const res = baseResult(i);
  const plan = buildSavingsPlan(customer);
  const potential = plan.currentEarnAnnual + plan.netUpliftAnnual;
  const capturedPct = potential > 0 ? r2((plan.currentEarnAnnual / potential) * 100) : 0;
  const h = buildHealthScore(customer, capturedPct);
  res.health = {
    score: h.score,
    band: h.band,
    headline: h.band === 'strong' ? 'You are in good shape' : h.band === 'steady' ? 'Steady, with room to improve' : 'A few things are working against you',
    best: { label: h.best.label, detail: h.best.detail, score: h.best.score },
    worst: { label: h.worst.label, detail: h.worst.detail, score: h.worst.score },
  };
  res.total = h.score;
  return res;
}

export function personality(i: Interpretation, customer: Customer = CUSTOMER): ResultObject {
  const res = baseResult(i);
  const p = buildPersonality(customer);
  res.personality = {
    archetype: p.archetype,
    summary: p.summary,
    strongest: { label: p.strongest.label, score: p.strongest.score },
    weakest: { label: p.weakest.label, score: p.weakest.score },
    streak: p.streak,
  };
  return res;
}

export function greeting(i: Interpretation): ResultObject {
  return baseResult(i);
}

export function complaint(i: Interpretation): ResultObject {
  const res = baseResult(i);
  res.fallbackReason = 'complaint';
  const p = i.entities.period!;
  const rows = rowsFor({ from: p.from, to: p.to });
  res.rows = [...rows].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  res.rowsTotal = rows.length;
  return res;
}

export function outOfScope(i: Interpretation): ResultObject {
  const res = baseResult(i);
  res.fallbackReason = 'outOfScope';
  // The adjacent in-scope thing we *can* do: what is left over each month.
  const mk = monthKey(TODAY);
  const months = baselineMonths(mk, 3);
  const surplus = months.map((m) => {
    const income = INCOME.filter((t) => t.date.startsWith(m)).reduce((a, b) => a + b.amount, 0);
    const spent = sum(monthRows(m));
    return r2(income - spent);
  });
  res.total = r2(surplus.reduce((a, b) => a + b, 0) / surplus.length);
  res.series = months.map((m, idx) => ({ label: shortMonthLabel(m), value: surplus[idx], focus: idx === surplus.length - 1 }));
  return res;
}

export function clarify(i: Interpretation): ResultObject {
  const res = baseResult(i);
  res.fallbackReason = 'lowConfidence';
  return res;
}

export function unknown(i: Interpretation): ResultObject {
  const res = baseResult(i);
  res.fallbackReason = 'noData';
  return res;
}

/* ------------------------------- dispatch ------------------------------- */

export const QUERY_FNS = {
  categorySpend, merchantSpend, timeWindowSpend, amountFilter, topRanking,
  periodComparison, frequency, decomposition, discover, anomaly, balance,
  listTransactions, cardAdvice, saveMoney, growSavings, greeting, complaint, outOfScope, clarify, unknown,
  // "Find duplicate charges", "Anything unusual?" and "Scan my transactions"
  // all land on spendingAlerts, which is the existing anomaly query.
  briefing, spendingAlerts: anomaly, subscriptions: subscriptionsQuery, patterns,
  healthScore, personality,
} as const;

export function runQuery(
  i: Interpretation,
  customer: Customer = CUSTOMER,
  session?: SessionState,
): { result: ResultObject; fnName: string } {
  const fn = QUERY_FNS[i.intent as keyof typeof QUERY_FNS] ?? unknown;
  return { result: fn(i, customer, session), fnName: fn === unknown && !(i.intent in QUERY_FNS) ? 'unknown' : i.intent };
}

export { sum, r2, dayOfWeek };
