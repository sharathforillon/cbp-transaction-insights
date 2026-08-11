/* ------------------------------------------------------------------ *
 * recurrence.ts — what recurs, and when it is next due.
 *
 * ONE detector. Subscriptions, upcoming bills and the price-creep insight
 * all read from here. The modal-price test used to live inline inside
 * insights.ts/priceCreep; it now lives here and priceCreep consumes it,
 * so "is this a recurring charge?" is answered in exactly one place.
 *
 * The distinction that matters: a charge that repeats at the same amount
 * on the same day is a subscription. A merchant visited every month is a
 * habit. Carrefour appears in 14 months and 71 transactions and is not a
 * subscription; Spotify appears 14 times at 21.99 and is.
 * ------------------------------------------------------------------ */

import type { Transaction } from '../types';
import { SPEND } from './ledger';
import { MERCHANT_BY_KEY, type ServiceKind } from './merchants';
import { TODAY } from './customer';
import { addMonths, monthKey } from './time';

const r2 = (n: number) => Math.round(n * 100) / 100;

export const RECURRENCE = {
  /** distinct months a charge must appear in before we call it recurring */
  minMonths: 4,
  /** share of charges that must sit at the same amount */
  modalShare: 0.5,
  /** how far back to look */
  lookbackMonths: 12,
  /**
   * A subscription is only *live* if it has billed within roughly one cycle.
   * Recurrence is inferred from payments, so a cancelled service would keep
   * looking active for as long as we kept counting its history. It drops off
   * after a missed cycle instead.
   */
  staleAfterDays: 45,
} as const;

export interface Recurring {
  merchantKey: string;
  merchant: string;
  service?: ServiceKind;
  /** the amount it charges most of the time */
  amount: number;
  /** day of month it lands on */
  day: number;
  months: number;
  /** most recent charge */
  lastCharged: string;
  /** the next date it is expected, derived from the cadence */
  nextDue: string;
  /** the amount it used to charge, when that differs from `amount` */
  previousAmount?: number;
  increasePct?: number;
  txnIds: string[];
}

const modeOf = (values: number[]): { value: number; share: number } => {
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  const [value, count] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return { value, share: count / values.length };
};

/** Every recurring charge on the ledger, most expensive first. */
export function detectRecurring(asOf: string = TODAY): Recurring[] {
  const from = `${addMonths(monthKey(asOf), -RECURRENCE.lookbackMonths)}-01`;
  const byMerchant = new Map<string, Transaction[]>();
  for (const t of SPEND) {
    if (t.date < from || t.date > asOf) continue;
    byMerchant.set(t.merchantKey, [...(byMerchant.get(t.merchantKey) ?? []), t]);
  }

  const out: Recurring[] = [];
  for (const [key, rows] of byMerchant) {
    const months = new Set(rows.map((t) => t.date.slice(0, 7)));
    if (months.size < RECURRENCE.minMonths) continue;

    const amounts = rows.map((t) => t.amount);
    const current = modeOf(amounts.slice(-6));
    if (current.share < RECURRENCE.modalShare) continue;

    // Same day every month is the other half of the signal.
    const days = modeOf(rows.map((t) => Number(t.date.slice(8, 10))));
    if (days.share < RECURRENCE.modalShare) continue;

    const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
    const lastCharged = sorted[sorted.length - 1].date;

    // Stopped billing? Then it is not a subscription any more, whatever the
    // last twelve months say.
    if (daysBetween(lastCharged, asOf) > RECURRENCE.staleAfterDays) continue;
    const earlier = amounts.slice(0, -6);
    const previous = earlier.length >= 3 ? modeOf(earlier) : null;
    const rose = previous && previous.value > 0 && previous.value !== current.value;

    out.push({
      merchantKey: key,
      merchant: MERCHANT_BY_KEY[key]?.name ?? key,
      service: MERCHANT_BY_KEY[key]?.service,
      amount: r2(current.value),
      day: days.value,
      months: months.size,
      lastCharged,
      nextDue: nextDueAfter(asOf, days.value),
      previousAmount: rose ? r2(previous!.value) : undefined,
      increasePct: rose ? r2(((current.value - previous!.value) / previous!.value) * 100) : undefined,
      txnIds: sorted.map((t) => t.id),
    });
  }

  return out.sort((a, b) => b.amount - a.amount);
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}

/** The next time a given day-of-month falls, strictly after `asOf`. */
function nextDueAfter(asOf: string, day: number): string {
  const mk = monthKey(asOf);
  const thisMonth = `${mk}-${String(day).padStart(2, '0')}`;
  if (thisMonth > asOf) return thisMonth;
  return `${addMonths(mk, 1)}-${String(day).padStart(2, '0')}`;
}

/** Recurring charges falling due within the next `days` days. */
export function dueWithin(days: number, asOf: string = TODAY): Recurring[] {
  const limit = new Date(asOf + 'T00:00:00Z');
  limit.setUTCDate(limit.getUTCDate() + days);
  const until = limit.toISOString().slice(0, 10);
  return detectRecurring(asOf)
    .filter((r) => r.nextDue <= until)
    .sort((a, b) => a.nextDue.localeCompare(b.nextDue));
}

/** Only the ones that are actually services the customer subscribes to. */
export function subscriptions(asOf: string = TODAY): Recurring[] {
  return detectRecurring(asOf).filter((r) => r.service !== undefined);
}

/** Two subscriptions doing the same job — the clearest waste there is. */
export function overlappingServices(asOf: string = TODAY): { service: ServiceKind; items: Recurring[]; monthlyCost: number }[] {
  const byService = new Map<ServiceKind, Recurring[]>();
  for (const s of subscriptions(asOf)) {
    if (!s.service) continue;
    byService.set(s.service, [...(byService.get(s.service) ?? []), s]);
  }
  return [...byService.entries()]
    .filter(([, items]) => items.length > 1)
    .map(([service, items]) => ({
      service,
      items,
      monthlyCost: r2(items.reduce((a, b) => a + b.amount, 0)),
    }))
    .sort((a, b) => b.monthlyCost - a.monthlyCost);
}

export function monthlySubscriptionCost(asOf: string = TODAY): number {
  return r2(subscriptions(asOf).reduce((a, b) => a + b.amount, 0));
}
