/* ------------------------------------------------------------------ *
 * cardmatch.ts — which card is worth the most to THIS customer.
 *
 * Row-level valuation. Every transaction in the modelling window is
 * priced against every card's published earn table, monthly caps are
 * applied month by month rather than annualised away, the annual fee is
 * subtracted, and the cards are ranked on what is actually left over.
 *
 * Nothing here is a marketing claim: each figure traces back to a set of
 * ledger rows. Non-cash perks are listed but never added to the number —
 * a lounge visit is not cashback and we do not pretend otherwise.
 * ------------------------------------------------------------------ */

import type {
  CardId, CardEarnLine, CardMatch, CardValuation, Category, Customer, Transaction,
} from '../types';
import { CARDS, CARD_ELIGIBLE_CATEGORIES, MATCH_WINDOW_MONTHS, type CardProduct } from './products';
import { INCOME, SPEND } from './ledger';
import { TODAY } from './customer';
import { baselineMonths, monthKey, monthLabel } from './time';

const r2 = (n: number) => Math.round(n * 100) / 100;
const sum = (rows: Transaction[]) => r2(rows.reduce((a, b) => a + b.amount, 0));
/** The modelling window is half a year, so annualising is a doubling. */
const annualise = (windowValue: number) => r2(windowValue * 2);

/** The complete months the model runs over, most recent last. */
export function matchWindow(): string[] {
  return baselineMonths(monthKey(TODAY), MATCH_WINDOW_MONTHS);
}

export function cardEligibleRows(months: string[]): Transaction[] {
  return SPEND.filter(
    (t) => months.some((m) => t.date.startsWith(m)) && CARD_ELIGIBLE_CATEGORIES.includes(t.category),
  );
}

/** The salary the bank has actually seen land, not a self-declared figure. */
export function verifiedMonthlySalary(): number {
  const credits = INCOME.filter((t) => t.date >= `${matchWindow()[0]}-01`);
  if (credits.length === 0) return 0;
  return r2(credits.reduce((a, b) => a + b.amount, 0) / credits.length);
}

/* ------------------------------- valuation ------------------------------- */

interface Bucket {
  label: string;
  ratePct: number;
  spend: number;
  earned: number;
  accelerated: boolean;
  capped: boolean;
}

/** Prices one card against a set of rows, applying its monthly cap month by month. */
export function priceRows(card: CardProduct, months: string[], rows: Transaction[]): {
  lines: CardEarnLine[];
  rewardsWindow: number;
  byCategory: Partial<Record<Category, number>>;
} {
  const buckets = new Map<string, Bucket>();
  const byCategory: Partial<Record<Category, number>> = {};
  let rewardsWindow = 0;

  const rateFor = (t: Transaction): { key: string; label: string; rate: number; accelerated: boolean } => {
    if (card.merchantEarn && t.merchantKey === card.merchantEarn.merchantKey) {
      return { key: `m:${card.merchantEarn.merchantKey}`, label: card.merchantEarn.label, rate: card.merchantEarn.rate, accelerated: true };
    }
    const catRate = card.earn.categories[t.category];
    if (catRate !== undefined) {
      return { key: `c:${t.category}`, label: t.category, rate: catRate, accelerated: true };
    }
    return { key: 'base', label: 'Everything else', rate: card.earn.base, accelerated: false };
  };

  for (const month of months) {
    const monthRows = rows.filter((t) => t.date.startsWith(month));
    let acceleratedThisMonth = 0;
    const cap = card.earn.monthlyCapAccelerated;

    // Accelerated tiers first so the cap bites where the customer earns most.
    const priced = monthRows
      .map((t) => ({ t, ...rateFor(t) }))
      .sort((a, b) => Number(b.accelerated) - Number(a.accelerated) || b.rate - a.rate);

    for (const p of priced) {
      const raw = p.t.amount * p.rate;
      let earned = raw;
      let capped = false;

      if (p.accelerated && cap !== null) {
        const room = Math.max(0, cap - acceleratedThisMonth);
        earned = Math.min(raw, room);
        capped = earned < raw;
        acceleratedThisMonth += earned;
      }

      const b = buckets.get(p.key) ?? {
        label: p.label, ratePct: r2(p.rate * 100), spend: 0, earned: 0, accelerated: p.accelerated, capped: false,
      };
      b.spend += p.t.amount;
      b.earned += earned;
      b.capped = b.capped || capped;
      buckets.set(p.key, b);

      // Accumulate at full precision — rounding every row would compound the
      // error and make the same figure disagree between two views of it.
      byCategory[p.t.category] = (byCategory[p.t.category] ?? 0) + earned;
      rewardsWindow += earned;
    }
  }

  const lines: CardEarnLine[] = [...buckets.values()]
    .map((b) => ({ label: b.label, ratePct: b.ratePct, spend: b.spend, earned: b.earned, capped: b.capped }))
    .sort((a, b) => b.earned - a.earned);

  // Unrounded throughout; every caller rounds once, at the point of display.
  return { lines, rewardsWindow, byCategory };
}

/* --------------------------------- match --------------------------------- */

export function matchCards(customer: Customer, focusCategory?: Category): CardMatch {
  const months = matchWindow();
  const rows = cardEligibleRows(months);
  const eligibleSpend = sum(rows);
  const salary = verifiedMonthlySalary();

  const excluded: { name: string; reason: string }[] = [];
  const valuations: CardValuation[] = [];

  for (const card of CARDS) {
    const { lines, rewardsWindow, byCategory } = priceRows(card, months, rows);
    const rewardsAnnual = annualise(rewardsWindow); // the window is half a year
    const netAnnual = r2(rewardsAnnual - card.annualFee);
    const held = customer.holdings.includes(card.holding);

    const meetsSalary = salary >= card.minMonthlySalary;
    if (!meetsSalary) {
      excluded.push({
        name: card.shortName,
        reason: `needs a verified salary of ${card.minMonthlySalary.toLocaleString('en-AE')} a month`,
      });
      continue;
    }

    valuations.push({
      cardId: card.id,
      name: card.name,
      tagline: card.tagline,
      gradient: card.gradient,
      ink: card.ink,
      // Everything on the card face is annual, so the breakdown is too.
      lines: lines.map((l) => ({ ...l, spend: annualise(l.spend), earned: annualise(l.earned) })),
      rewardsWindow: r2(rewardsWindow),
      rewardsAnnual,
      feeAnnual: card.annualFee,
      netAnnual,
      focusAnnual: focusCategory ? annualise(byCategory[focusCategory] ?? 0) : undefined,
      deltaVsBest: 0,
      perks: card.perks,
      held,
      eligible: true,
    });
  }

  // When the customer asked about one category, rank on what that category
  // earns; otherwise rank on the whole wallet, net of the fee.
  const ranked = [...valuations].sort((a, b) =>
    focusCategory
      ? (b.focusAnnual ?? 0) - (a.focusAnnual ?? 0) || b.netAnnual - a.netAnnual
      : b.netAnnual - a.netAnnual);

  const best = ranked[0];
  const runnerUp = ranked[1];

  // Precompute each card's gap to the winner so the narrator never subtracts.
  const bestMeasure = focusCategory ? best.focusAnnual ?? 0 : best.netAnnual;
  for (const v of ranked) {
    const measure = focusCategory ? v.focusAnnual ?? 0 : v.netAnnual;
    v.deltaVsBest = r2(measure - bestMeasure);
  }
  const advantage = runnerUp
    ? r2(focusCategory
      ? (best.focusAnnual ?? 0) - (runnerUp.focusAnnual ?? 0)
      : best.netAnnual - runnerUp.netAnnual)
    : 0;

  return {
    focusCategory,
    months: months.length,
    windowLabel: `${monthLabel(months[0])} to ${monthLabel(months[months.length - 1])}`,
    eligibleSpend,
    eligibleSpendAnnual: r2(eligibleSpend * 2),
    verifiedMonthlySalary: salary,
    ranked,
    best,
    runnerUp,
    advantage,
    excluded,
  };
}

/** Used by the presenter panel and tests to name a card without importing the catalogue. */
export function cardName(id: CardId): string {
  return CARDS.find((c) => c.id === id)?.shortName ?? id;
}
