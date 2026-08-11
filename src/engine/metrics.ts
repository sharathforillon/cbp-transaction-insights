/* ------------------------------------------------------------------ *
 * metrics.ts — derived figures, computed once.
 *
 * The health score, the briefing and the personality read from here.
 * Nothing recalculates a savings rate or a spend pace locally, and no
 * renderer does arithmetic of its own.
 *
 * Every figure composes from primitives that already exist: the ledger,
 * idlecash.ts for surplus, savings.ts for rewards capture, recurrence.ts
 * for subscription load.
 * ------------------------------------------------------------------ */

import type { Customer } from '../types';
import { INCOME, SPEND } from './ledger';
import { TODAY } from './customer';
import { addMonths, baselineMonths, lastDayOf, monthKey } from './time';
import { buildIdleCashPlan } from './idlecash';
import { monthlySubscriptionCost } from './recurrence';

const r2 = (n: number) => Math.round(n * 100) / 100;
const sumOf = (rows: { amount: number }[]) => r2(rows.reduce((a, b) => a + b.amount, 0));
const inMonth = (mk: string) => SPEND.filter((t) => t.date.startsWith(mk));

function shiftDays(iso: string, delta: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export interface Metrics {
  monthlyIncome: number;
  /** average monthly surplus over the trailing complete months */
  monthlySurplus: number;
  savingsRatePct: number;
  /** spend so far this month, and what the same point in a normal month looks like */
  monthToDate: number;
  /** rolling seven days, and what seven typical days look like */
  lastSevenDays: number;
  /** the shape of those seven days, oldest first */
  weekSeries: { label: string; value: number }[];
  pacedBaseline: number;
  pacePct: number;
  /** set when the week is more than double a normal one — "3.7x" reads
   *  honestly where "273% ahead" reads like a broken calculation */
  paceMultiple?: number;
  paceDirection: 'ahead' | 'behind' | 'level';
  subscriptionMonthly: number;
  subscriptionSharePct: number;
}

export function buildMetrics(customer: Customer): Metrics {
  const thisMonth = monthKey(TODAY);
  const months = baselineMonths(thisMonth, 6);

  const monthlyIncome = r2(
    months.map((m) => sumOf(INCOME.filter((t) => t.date.startsWith(m)))).reduce((a, b) => a + b, 0) / months.length,
  );

  const idle = buildIdleCashPlan(customer);
  const monthlySurplus = idle.monthlySurplus;
  const savingsRatePct = monthlyIncome > 0 ? r2((monthlySurplus / monthlyIncome) * 100) : 0;

  // Pace is a rolling seven days against seven typical days. Month-to-date
  // against a partial month is the comparison people reach for and it is
  // useless this early: nine days of August would read as 200% "ahead".
  const monthToDate = sumOf(inMonth(thisMonth));
  const typicalMonth = r2(
    months.map((m) => sumOf(inMonth(m))).reduce((a, b) => a + b, 0) / months.length,
  );
  const weekFrom = shiftDays(TODAY, -6);
  const lastSevenDays = sumOf(SPEND.filter((t) => t.date >= weekFrom && t.date <= TODAY));
  const weekSeries = Array.from({ length: 7 }, (_, idx) => {
    const day = shiftDays(weekFrom, idx);
    return { label: day, value: sumOf(SPEND.filter((t) => t.date === day)) };
  });
  const pacedBaseline = r2((typicalMonth / lastDayOf(thisMonth)) * 7);
  const pacePct = pacedBaseline > 0 ? r2(((lastSevenDays - pacedBaseline) / pacedBaseline) * 100) : 0;

  const subscriptionMonthly = monthlySubscriptionCost();
  const subscriptionSharePct = monthlyIncome > 0 ? r2((subscriptionMonthly / monthlyIncome) * 100) : 0;

  return {
    monthlyIncome,
    monthlySurplus,
    savingsRatePct,
    monthToDate,
    lastSevenDays,
    weekSeries,
    pacedBaseline,
    pacePct,
    paceMultiple: pacedBaseline > 0 && lastSevenDays / pacedBaseline >= 2
      ? r2(lastSevenDays / pacedBaseline)
      : undefined,
    paceDirection: Math.abs(pacePct) < 3 ? 'level' : pacePct > 0 ? 'ahead' : 'behind',
    subscriptionMonthly,
    subscriptionSharePct,
  };
}

/* ------------------------------ health score ------------------------------ */

export interface HealthPillar {
  key: 'saving' | 'pace' | 'rewards' | 'subscriptions';
  label: string;
  /** 0-100 */
  score: number;
  detail: string;
}

export interface HealthScore {
  score: number;
  band: 'strong' | 'steady' | 'stretched';
  pillars: HealthPillar[];
  best: HealthPillar;
  worst: HealthPillar;
}

/** Scored against thresholds that are stated, not felt. */
export const HEALTH_BANDS = {
  savingsRateStrong: 25,
  paceTolerancePct: 10,
  subscriptionShareStrong: 3,
  rewardsCaptureStrong: 60,
} as const;

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function buildHealthScore(customer: Customer, capturedPct: number): HealthScore {
  const m = buildMetrics(customer);

  const saving: HealthPillar = {
    key: 'saving',
    label: 'Saving',
    score: clamp((m.savingsRatePct / HEALTH_BANDS.savingsRateStrong) * 100),
    detail: `You keep ${Math.round(m.savingsRatePct)}% of what you earn`,
  };
  const pace: HealthPillar = {
    key: 'pace',
    label: 'Spending pace',
    score: clamp(100 - (Math.abs(m.pacePct) / HEALTH_BANDS.paceTolerancePct) * 40),
    detail: m.paceDirection === 'level'
      ? 'Spending is steady month to month'
      : `Running ${Math.abs(Math.round(m.pacePct))}% ${m.paceDirection} of your usual pace`,
  };
  const rewards: HealthPillar = {
    key: 'rewards',
    label: 'Rewards captured',
    score: clamp((capturedPct / HEALTH_BANDS.rewardsCaptureStrong) * 100),
    detail: `You earn back ${Math.round(capturedPct)}% of what your spending could return`,
  };
  const subs: HealthPillar = {
    key: 'subscriptions',
    label: 'Subscriptions',
    score: clamp(100 - (m.subscriptionSharePct / HEALTH_BANDS.subscriptionShareStrong) * 50),
    detail: `Subscriptions take ${m.subscriptionSharePct.toFixed(1)}% of your income`,
  };

  const pillars = [saving, pace, rewards, subs];
  const score = clamp(pillars.reduce((a, b) => a + b.score, 0) / pillars.length);
  const ranked = [...pillars].sort((a, b) => b.score - a.score);

  return {
    score,
    band: score >= 70 ? 'strong' : score >= 45 ? 'steady' : 'stretched',
    pillars,
    best: ranked[0],
    worst: ranked[ranked.length - 1],
  };
}

/* ------------------------------- personality ------------------------------- */

export interface Trait {
  key: 'planner' | 'loyalist' | 'weekender' | 'saver';
  label: string;
  /** 0-100 */
  score: number;
}

export interface Personality {
  archetype: string;
  summary: string;
  traits: Trait[];
  strongest: Trait;
  weakest: Trait;
  streak: string;
}

/**
 * Traits are read off behaviour the engine already measures — recurring
 * commitments, merchant concentration, weekend share, surplus months. No new
 * behavioural feature is computed here.
 */
export function buildPersonality(customer: Customer): Personality {
  const thisMonth = monthKey(TODAY);
  const months = baselineMonths(thisMonth, 6);
  const idle = buildIdleCashPlan(customer);

  const recent = SPEND.filter((t) => t.date >= `${addMonths(thisMonth, -3)}-01`);
  const weekendSpend = sumOf(recent.filter((t) => {
    const d = new Date(t.date + 'T00:00:00Z').getUTCDay();
    return d === 0 || d === 6;
  }));
  const weekendSharePct = recent.length ? r2((weekendSpend / sumOf(recent)) * 100) : 0;

  const byMerchant = new Map<string, number>();
  for (const t of recent) byMerchant.set(t.merchantKey, (byMerchant.get(t.merchantKey) ?? 0) + t.amount);
  const top3 = [...byMerchant.values()].sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0);
  const loyaltyPct = recent.length ? r2((top3 / sumOf(recent)) * 100) : 0;

  const plannerPct = r2(Math.min(100, (monthlySubscriptionCost() > 0 ? 60 : 0) + idle.surplusMonths * 6));
  const saverPct = clamp((idle.surplusMonths / months.length) * 100);

  const traits: Trait[] = [
    { key: 'planner', label: 'Planner', score: clamp(plannerPct) },
    { key: 'loyalist', label: 'Loyalist', score: clamp(loyaltyPct * 2) },
    { key: 'weekender', label: 'Weekender', score: clamp(weekendSharePct * 2) },
    { key: 'saver', label: 'Saver', score: saverPct },
  ];
  const ranked = [...traits].sort((a, b) => b.score - a.score);
  const strongest = ranked[0];

  const ARCHETYPE: Record<Trait['key'], { name: string; line: string }> = {
    planner: { name: 'The Steady Planner', line: 'Your money moves on a schedule — same commitments, same days, very few surprises.' },
    loyalist: { name: 'The Loyalist', line: 'You go back to the places you like rather than spreading spend around.' },
    weekender: { name: 'The Weekender', line: 'Your spending clusters into Saturdays and Sundays more than most.' },
    saver: { name: 'The Quiet Saver', line: 'Month after month you finish ahead, without making a project of it.' },
  };

  return {
    archetype: ARCHETYPE[strongest.key].name,
    summary: ARCHETYPE[strongest.key].line,
    traits,
    strongest,
    weakest: ranked[ranked.length - 1],
    streak: `${idle.surplusMonths} months running where you finished ahead`,
  };
}
