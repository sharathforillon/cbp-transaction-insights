/* ------------------------------------------------------------------ *
 * savings.ts — "how can I save money on what I spend?"
 *
 * The question has two honest answers and this service computes both,
 * in priority order:
 *
 *   1. EARN MORE ON THE SAME SPEND. Route each category to the card that
 *      pays best on it, priced from the customer's own rows. This is the
 *      cross-sell, and it is the larger number — because it asks the
 *      customer to change nothing about their life.
 *
 *   2. SPEND LESS WHERE YOU DRIFTED. Categories running above the
 *      customer's own six-month norm, with the gap quantified. Not a
 *      budget lecture: only where they are above *their own* baseline.
 *
 * Every figure is computed. The card recommendations fall out of the
 * arithmetic — no card is ever "featured".
 * ------------------------------------------------------------------ */

import type {
  CardId, Category, Customer, Move, SavingsCardStep, SavingsPlan, SavingsRoute, SpendDrift, Transaction,
} from '../types';
import { CARDS, CARD_ELIGIBLE_CATEGORIES, type CardProduct } from './products';
import { cardEligibleRows, matchWindow, priceRows, verifiedMonthlySalary } from './cardmatch';
import { CARD_LAST4 } from './customer';
import { SPEND } from './ledger';
import { addMonths, baselineMonths, monthKey, monthLabel } from './time';
import { buildIdleCashPlan } from './idlecash';
import { TODAY } from './customer';

const r2 = (n: number) => Math.round(n * 100) / 100;
const sum = (rows: Transaction[]) => r2(rows.reduce((a, b) => a + b.amount, 0));

/** The window is half a year, so annualising is a doubling. */
const annualise = (windowValue: number) => r2(windowValue * 2);

/** Categories where "spend less" is a fair suggestion. Rent-like obligations are not. */
const DISCRETIONARY: Category[] = ['Groceries', 'Dining', 'Transport', 'Shopping'];

/* ---------------------------- availability ---------------------------- */

interface Availability {
  available: boolean;
  reason?: string;
}

function availability(card: CardProduct, customer: Customer, salary: number): Availability {
  if (customer.holdings.includes(card.holding)) return { available: true };

  const failed = Object.entries(customer.eligibility).filter(([, v]) => !v).map(([k]) => k);
  if (failed.length) return { available: false, reason: `on hold — ${failed.join(' and ')} not met` };
  if (salary < card.minMonthlySalary) {
    return { available: false, reason: `needs a verified salary of ${card.minMonthlySalary.toLocaleString('en-AE')} a month` };
  }
  return { available: true };
}

/* ------------------------------- the plan ------------------------------- */

export function buildSavingsPlan(customer: Customer): SavingsPlan {
  const months = matchWindow();
  const rows = cardEligibleRows(months);
  const salary = verifiedMonthlySalary();

  const usable = CARDS
    .map((card) => ({ card, ...availability(card, customer, salary) }))
    .filter((x) => x.available)
    .map((x) => x.card);

  const unavailable = CARDS
    .map((card) => ({ card, ...availability(card, customer, salary) }))
    .filter((x) => !x.available);

  /* ---- what today's wallet already earns --------------------------------- */

  const heldCashback = customer.holdings.includes('cashback_card')
    ? CARDS.find((c) => c.id === 'cashback_card')
    : undefined;

  const currentByCategory: Partial<Record<Category, number>> = {};
  let currentEarnWindow = 0;
  if (heldCashback) {
    // Only the rows actually routed to that card earn anything today. Debit and
    // the classic credit card carry no rewards programme.
    const onCard = rows.filter((t) => t.cardLast4 === CARD_LAST4.cashback);
    const priced = priceRows(heldCashback, months, onCard);
    currentEarnWindow = priced.rewardsWindow;
    for (const [cat, v] of Object.entries(priced.byCategory)) {
      currentByCategory[cat as Category] = v;
    }
  }

  /* ---- pass 1: which card wins each category ----------------------------- */

  const winner = new Map<Category, CardProduct>();
  for (const category of CARD_ELIGIBLE_CATEGORIES) {
    const categoryRows = rows.filter((t) => t.category === category);
    if (categoryRows.length === 0) continue;

    let best: { card: CardProduct; earned: number } | null = null;
    for (const card of usable) {
      const earned = priceRows(card, months, categoryRows).rewardsWindow;
      if (!best || earned > best.earned) best = { card, earned };
    }
    if (best) winner.set(category, best.card);
  }

  /* ---- pass 2: price each card over everything it was handed ------------- */
  /* Doing it in one pass per card keeps shared monthly caps exact.           */

  const routes: SavingsRoute[] = [];
  const steps: SavingsCardStep[] = [];

  for (const card of usable) {
    const assigned = [...winner.entries()].filter(([, c]) => c.id === card.id).map(([cat]) => cat);
    if (assigned.length === 0) continue;

    const cardRows = rows.filter((t) => assigned.includes(t.category));
    const priced = priceRows(card, months, cardRows);
    const held = customer.holdings.includes(card.holding);
    const grossUpliftAnnualParts: number[] = [];

    for (const category of assigned) {
      const categoryRows = cardRows.filter((t) => t.category === category);
      const earnAnnual = annualise(priced.byCategory[category] ?? 0);
      const currentAnnual = annualise(currentByCategory[category] ?? 0);
      const upliftAnnual = r2(earnAnnual - currentAnnual);
      grossUpliftAnnualParts.push(upliftAnnual);

      const spendWindow = sum(categoryRows);
      // The effective rate, not one tier's headline: a noon.com row earns 5%
      // while the rest of Shopping earns 2%, and the blend is the honest number.
      const effectiveRatePct = spendWindow > 0 ? r2((earnAnnual / annualise(spendWindow)) * 100) : 0;
      routes.push({
        category,
        spendWindow,
        spendAnnual: annualise(spendWindow),
        currentEarnAnnual: currentAnnual,
        cardId: card.id,
        cardName: card.name,
        cardShortName: card.shortName,
        gradient: card.gradient,
        ink: card.ink,
        ratePct: effectiveRatePct,
        earnAnnual,
        upliftAnnual,
        alreadyHeld: held,
      });
    }

    const grossUpliftAnnual = r2(grossUpliftAnnualParts.reduce((a, b) => a + b, 0));
    const annualFee = held ? 0 : card.annualFee;
    const netUpliftAnnual = r2(grossUpliftAnnual - annualFee);

    steps.push({
      cardId: card.id,
      name: card.name,
      shortName: card.shortName,
      gradient: card.gradient,
      ink: card.ink,
      categories: assigned,
      grossUpliftAnnual,
      annualFee,
      netUpliftAnnual,
      alreadyHeld: held,
      available: true,
      perks: card.perks,
    });
  }

  // A step that costs more than it returns is not a recommendation.
  const worthwhile = steps.filter((s) => s.netUpliftAnnual > 0).sort((a, b) => b.netUpliftAnnual - a.netUpliftAnnual);
  const keptCards = new Set<CardId>(worthwhile.map((s) => s.cardId));
  const keptRoutes = routes
    .filter((r) => keptCards.has(r.cardId))
    .sort((a, b) => b.upliftAnnual - a.upliftAnnual);

  const netUpliftAnnual = r2(worthwhile.reduce((a, b) => a + b.netUpliftAnnual, 0));
  const noNewProductUpliftAnnual = r2(
    worthwhile.filter((s) => s.alreadyHeld).reduce((a, b) => a + b.netUpliftAnnual, 0),
  );
  const totalFeesAnnual = r2(worthwhile.reduce((a, b) => a + b.annualFee, 0));
  const currentEarnAnnual = annualise(currentEarnWindow);
  const optimisedEarnAnnual = r2(keptRoutes.reduce((a, b) => a + b.earnAnnual, 0));

  /* ---- and if you also spent less ---------------------------------------- */

  const lastComplete = addMonths(monthKey(TODAY), -1);
  const drift: SpendDrift[] = [];
  for (const category of DISCRETIONARY) {
    const actual = sum(SPEND.filter((t) => t.date.startsWith(lastComplete) && t.category === category));
    const baselineMonthsList = baselineMonths(lastComplete, 6);
    const baseline = r2(
      baselineMonthsList
        .map((m) => sum(SPEND.filter((t) => t.date.startsWith(m) && t.category === category)))
        .reduce((a, b) => a + b, 0) / baselineMonthsList.length,
    );
    const excess = r2(actual - baseline);
    if (excess <= 0 || baseline === 0) continue;
    drift.push({
      category,
      actual,
      baseline,
      excess,
      excessPct: r2((excess / baseline) * 100),
    });
  }
  drift.sort((a, b) => b.excess - a.excess);
  const driftTop = drift.slice(0, 3);

  const idleCash = buildIdleCashPlan(customer);

  /* ---- the three biggest things to actually do --------------------------- */
  /* Cards and deposits compete on the same measure: dirhams a year.          */

  const allMoves: Move[] = [
    ...worthwhile.map((st) => ({
      kind: 'card' as const,
      action: st.categories.join(' and '),
      detail: st.shortName,
      amountAnnual: st.netUpliftAnnual,
      baseAnnual: r2(keptRoutes
        .filter((r) => st.categories.includes(r.category))
        .reduce((a, b) => a + b.spendAnnual, 0)),
      currentAnnual: r2(keptRoutes
        .filter((r) => st.categories.includes(r.category))
        .reduce((a, b) => a + b.currentEarnAnnual, 0)),
      productShortName: st.shortName,
      gradient: st.gradient,
      ink: st.ink,
      alreadyHeld: st.alreadyHeld,
    })),
  ];
  if (idleCash.totalInterestAnnual > 0) {
    allMoves.push({
      kind: 'deposit',
      action: 'idle cash',
      detail: idleCash.productShortName,
      amountAnnual: idleCash.totalInterestAnnual,
      baseAnnual: idleCash.idleNow,
      currentAnnual: 0,
      productShortName: idleCash.productShortName,
      gradient: idleCash.gradient,
      ink: idleCash.ink,
      alreadyHeld: idleCash.alreadyHeld,
    });
  }
  const topMoves = [...allMoves].sort((a, b) => b.amountAnnual - a.amountAnnual).slice(0, 3);

  return {
    topMoves,
    topMovesOwned: topMoves.filter((m) => m.alreadyHeld).length,
    topMovesTotalAnnual: r2(topMoves.reduce((a, b) => a + b.amountAnnual, 0)),
    idleCash,
    totalOpportunityAnnual: r2(netUpliftAnnual + idleCash.totalInterestAnnual),
    months: months.length,
    windowLabel: `${monthLabel(months[0])} to ${monthLabel(months[months.length - 1])}`,
    currentEarnAnnual,
    optimisedEarnAnnual,
    totalFeesAnnual,
    netUpliftAnnual,
    noNewProductUpliftAnnual,
    routes: keptRoutes,
    steps: worthwhile,
    unavailable: unavailable.map((u) => ({ name: u.card.shortName, reason: u.reason ?? 'not available' })),
    drift: driftTop,
    driftTotal: r2(driftTop.reduce((a, b) => a + b.excess, 0)),
    driftPeriodLabel: monthLabel(lastComplete),
  };
}
