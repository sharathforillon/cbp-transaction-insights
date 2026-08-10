/* ------------------------------------------------------------------ *
 * crosssell.ts — four archetypes, one offer per turn at most.
 *
 * Every amount here is computed from ledger rows and carried to the UI as
 * a token. No number is ever written into copy. Suppression rules are
 * evaluated first and are visible, by design, in the trace overlay.
 * ------------------------------------------------------------------ */

import type {
  Category, Customer, Interpretation, Offer, OfferDecision, ResultObject, SessionState, Transaction,
} from '../types';
import { PRODUCT_TERMS, CARD_LAST4 } from './customer';
import { INCOME, SPEND } from './ledger';
import { rowsFor } from './query';
import { addMonths, baselineMonths, monthKey } from './time';
import { money, num } from './format';
import { categoryAdjective, categoryLabel } from './strings';

const r2 = (n: number) => Math.round(n * 100) / 100;
const sumOf = (rows: { amount: number }[]) => r2(rows.reduce((a, b) => a + b.amount, 0));

/** Minimum monthly category spend before a card offer is worth making. */
export const OFFER_THRESHOLDS = {
  minCategorySpend: 1200,
  minSubOptimalShare: 0.33,
  minAbroadTransfers: 2,
  minSurplusMonths: 3,
} as const;

const ACCELERATED = PRODUCT_TERMS.cashbackCard.acceleratedCategories as readonly string[];

/** Intents that may ever carry an offer. Servicing and complaints never do. */
const OFFERABLE_INTENTS = new Set([
  'categorySpend', 'merchantSpend', 'topRanking', 'timeWindowSpend',
  'periodComparison', 'decomposition', 'frequency', 'discover', 'amountFilter',
]);

type Evals = OfferDecision['ruleEvaluations'];

/* ------------------------------ suppression ------------------------------ */

function suppressionReason(
  i: Interpretation,
  result: ResultObject,
  session: SessionState,
): string | null {
  if (i.intent === 'cardAdvice' || i.intent === 'saveMoney') {
    return 'NOT_AN_OFFER — the customer asked for a recommendation, so the comparison is the answer itself. '
      + 'It does not consume the session offer budget.';
  }
  if (session.complaintLock) return 'SUPPRESS_COMPLAINT_SESSION — a dispute was raised in this session';
  if (i.intent === 'complaint') return 'SUPPRESS_COMPLAINT_TURN — the utterance carries a dispute signal';
  if (!OFFERABLE_INTENTS.has(i.intent)) return `SUPPRESS_INTENT — "${i.intent}" is a servicing or boundary turn`;
  if (session.offerOnLastTurn) return 'SUPPRESS_CONSECUTIVE — an offer was shown on the previous turn';
  if (session.offersShown >= 2) return 'SUPPRESS_SESSION_CAP — two offers already shown this session';
  if (result.fallbackReason) return `SUPPRESS_NO_ANSWER — the turn could not be answered (${result.fallbackReason})`;
  return null;
}

/* -------------------------------- helpers -------------------------------- */

/** The category an offer should attach to: the one the customer focused on. */
function targetCategory(i: Interpretation, result: ResultObject): Category | null {
  if (result.scope.category && ACCELERATED.includes(result.scope.category)) return result.scope.category;
  if (i.intent === 'topRanking' && i.entities.variant === 'ranking' && result.ranking) {
    const hit = result.ranking.find((r) => ACCELERATED.includes(r.label));
    if (hit) return hit.label as Category;
  }
  return null;
}

function categoryRows(category: Category, result: ResultObject) {
  return rowsFor({ from: result.scope.period.from, to: result.scope.period.to, category });
}

function cashbackOn(rows: Transaction[]) {
  const eligible = rows.filter((t) => t.cardLast4 !== CARD_LAST4.cashback);
  const base = sumOf(eligible);
  const raw = base * PRODUCT_TERMS.cashbackCard.publishedRate;
  return {
    base,
    amount: r2(Math.min(raw, PRODUCT_TERMS.cashbackCard.publishedMonthlyCap)),
    capped: raw > PRODUCT_TERMS.cashbackCard.publishedMonthlyCap,
    ids: eligible.map((t) => t.id),
  };
}

/* --------------------------------- rules --------------------------------- */

function recover(i: Interpretation, result: ResultObject, customer: Customer, evals: Evals): Offer | null {
  const id = 'RECOVER_CASHBACK_UNUSED';
  const category = targetCategory(i, result);
  if (!category) {
    evals.push({ ruleId: id, archetype: 'RECOVER', passed: false, reason: 'no accelerated category in scope' });
    return null;
  }
  if (!customer.holdings.includes('cashback_card')) {
    evals.push({ ruleId: id, archetype: 'RECOVER', passed: false, reason: 'customer does not hold cashback_card' });
    return null;
  }
  const rows = categoryRows(category, result);
  const subOptimal = rows.filter((t) => t.instrument === 'debit');
  const share = rows.length ? subOptimal.length / rows.length : 0;
  if (share < OFFER_THRESHOLDS.minSubOptimalShare) {
    evals.push({ ruleId: id, archetype: 'RECOVER', passed: false, reason: `sub-optimal instrument share ${Math.round(share * 100)}% < ${Math.round(OFFER_THRESHOLDS.minSubOptimalShare * 100)}%` });
    return null;
  }
  const cb = cashbackOn(rows);
  if (cb.amount <= 0) {
    evals.push({ ruleId: id, archetype: 'RECOVER', passed: false, reason: 'nothing left to recover' });
    return null;
  }
  evals.push({ ruleId: id, archetype: 'RECOVER', passed: true, reason: `${subOptimal.length}/${rows.length} on debit; ${PRODUCT_TERMS.cashbackCard.publishedRate * 100}% of ${cb.base}${cb.capped ? ' capped' : ''}` });
  return {
    id,
    archetype: 'RECOVER',
    badge: 'WORTH KNOWING',
    product: PRODUCT_TERMS.cashbackCard.name,
    body: '{{debitCount}} of those {{count}} {{categoryLower}} payments went on your debit card. Across the {{base}} you spent, your {{product}} would have returned {{amount}}.',
    tokens: {
      debitCount: num(subOptimal.length),
      count: num(rows.length),
      categoryLower: categoryAdjective(result.language, category),
      base: money(cb.base, result.language),
      product: PRODUCT_TERMS.cashbackCard.name,
      amount: money(cb.amount, result.language),
    },
    amount: cb.amount,
    primaryCta: 'Make it my default',
    category,
    ruleId: id,
    evidenceTxnIds: cb.ids,
  };
}

function upgrade(i: Interpretation, result: ResultObject, customer: Customer, evals: Evals): Offer | null {
  const id = 'UPGRADE_CASHBACK_PREAPPROVED';
  const category = targetCategory(i, result);
  if (!category) {
    evals.push({ ruleId: id, archetype: 'UPGRADE', passed: false, reason: 'no accelerated category in scope' });
    return null;
  }
  if (customer.holdings.includes('cashback_card')) {
    evals.push({ ruleId: id, archetype: 'UPGRADE', passed: false, reason: 'customer already holds cashback_card' });
    return null;
  }
  const rows = categoryRows(category, result);
  const total = sumOf(rows);
  if (total < OFFER_THRESHOLDS.minCategorySpend) {
    evals.push({ ruleId: id, archetype: 'UPGRADE', passed: false, reason: `category spend ${total} < ${OFFER_THRESHOLDS.minCategorySpend}` });
    return null;
  }
  const e = customer.eligibility;
  const failed = Object.entries(e).filter(([, v]) => !v).map(([k]) => k);
  if (failed.length) {
    evals.push({ ruleId: id, archetype: 'UPGRADE', passed: false, reason: `eligibility failed: ${failed.join(', ')}` });
    return null;
  }
  const cb = cashbackOn(rows);
  evals.push({ ruleId: id, archetype: 'UPGRADE', passed: true, reason: `pre-qualified; ${PRODUCT_TERMS.cashbackCard.publishedRate * 100}% of ${cb.base}${cb.capped ? ' capped' : ''}` });
  return {
    id,
    archetype: 'UPGRADE',
    badge: 'PRE-APPROVED',
    product: PRODUCT_TERMS.cashbackCard.name,
    body: 'You spent {{base}} on {{categoryLower}} across {{count}} payments. On the {{product}} that would have returned {{amount}}. You already qualify.',
    tokens: {
      base: money(cb.base, result.language),
      categoryLower: categoryLabel(result.language, category),
      count: num(rows.length),
      product: PRODUCT_TERMS.cashbackCard.name,
      amount: money(cb.amount, result.language),
    },
    amount: cb.amount,
    primaryCta: 'See the card',
    category,
    ruleId: id,
    evidenceTxnIds: cb.ids,
  };
}

function anticipate(_i: Interpretation, result: ResultObject, customer: Customer, evals: Evals): Offer | null {
  const id = 'ANTICIPATE_MULTICURRENCY';
  const focused = result.scope.category === 'International transfer';
  if (!focused) {
    evals.push({ ruleId: id, archetype: 'ANTICIPATE', passed: false, reason: 'no cross-border spend in scope' });
    return null;
  }
  if (customer.holdings.includes('multicurrency_account')) {
    evals.push({ ruleId: id, archetype: 'ANTICIPATE', passed: false, reason: 'customer already holds multicurrency_account' });
    return null;
  }
  const mk = monthKey(result.scope.period.from);
  const months = [mk, addMonths(mk, -1), addMonths(mk, -2)];
  const perMonth = months.map((m) => SPEND.filter((t) => t.date.startsWith(m) && t.category === 'International transfer'));
  if (perMonth.some((rows) => rows.length < OFFER_THRESHOLDS.minAbroadTransfers)) {
    evals.push({ ruleId: id, archetype: 'ANTICIPATE', passed: false, reason: 'cross-border activity is not yet a pattern' });
    return null;
  }
  const rows = perMonth.flat();
  const total = sumOf(rows);
  const amount = r2(total * PRODUCT_TERMS.multiCurrency.fxMarginSaved);
  evals.push({ ruleId: id, archetype: 'ANTICIPATE', passed: true, reason: `${rows.length} transfers over 3 months totalling ${total}` });
  return {
    id,
    archetype: 'ANTICIPATE',
    badge: 'WORTH KNOWING',
    product: PRODUCT_TERMS.multiCurrency.name,
    body: 'You have sent money abroad {{count}} times over the last three months, {{base}} in all. A {{product}} holds the destination currency ahead of the transfer — on that volume, roughly {{amount}} in conversion cost.',
    tokens: {
      count: num(rows.length), base: money(total, result.language),
      product: PRODUCT_TERMS.multiCurrency.name, amount: money(amount, result.language),
    },
    amount,
    primaryCta: 'See multi-currency',
    category: 'International transfer',
    ruleId: id,
    evidenceTxnIds: rows.map((t) => t.id),
  };
}

function grow(i: Interpretation, result: ResultObject, customer: Customer, evals: Evals): Offer | null {
  const id = 'GROW_SAVINGS_GOAL';
  if (i.intent !== 'discover') {
    evals.push({ ruleId: id, archetype: 'GROW', passed: false, reason: 'surplus offers only surface on a Discover turn' });
    return null;
  }
  if (customer.holdings.includes('savings_goal')) {
    evals.push({ ruleId: id, archetype: 'GROW', passed: false, reason: 'customer already holds savings_goal' });
    return null;
  }
  const mk = monthKey(result.scope.period.from);
  const months = baselineMonths(mk, OFFER_THRESHOLDS.minSurplusMonths);
  const surpluses = months.map((m) => {
    const income = sumOf(INCOME.filter((t) => t.date.startsWith(m)));
    const spent = sumOf(SPEND.filter((t) => t.date.startsWith(m)));
    return r2(income - spent);
  });
  if (surpluses.some((s) => s <= 0)) {
    evals.push({ ruleId: id, archetype: 'GROW', passed: false, reason: 'surplus is not consistent across the window' });
    return null;
  }
  const totalSurplus = r2(surpluses.reduce((a, b) => a + b, 0));
  const avg = r2(totalSurplus / surpluses.length);
  const amount = r2(totalSurplus * PRODUCT_TERMS.savingsGoal.annualRate);
  evals.push({ ruleId: id, archetype: 'GROW', passed: true, reason: `${surpluses.length} consecutive surplus months averaging ${avg}` });
  return {
    id,
    archetype: 'GROW',
    badge: 'WORTH KNOWING',
    product: PRODUCT_TERMS.savingsGoal.name,
    body: 'Your income has covered your spending in each of the last {{months}} months, by {{avg}} on average. Held in a {{product}}, the {{base}} left over would earn about {{amount}} over a year.',
    tokens: {
      months: num(surpluses.length), avg: money(avg, result.language), product: PRODUCT_TERMS.savingsGoal.name,
      base: money(totalSurplus, result.language), amount: money(amount, result.language),
    },
    amount,
    primaryCta: 'Start a goal',
    ruleId: id,
    evidenceTxnIds: [],
  };
}

/* --------------------------------- decide --------------------------------- */

export function decideOffer(
  i: Interpretation,
  result: ResultObject,
  customer: Customer,
  session: SessionState,
): OfferDecision {
  const ruleEvaluations: Evals = [];

  const suppressed = suppressionReason(i, result, session);
  if (suppressed) return { offer: null, ruleEvaluations, suppressedBy: suppressed };

  for (const rule of [recover, upgrade, anticipate, grow]) {
    const offer = rule(i, result, customer, ruleEvaluations);
    if (!offer) continue;
    if (offer.category && session.dismissedCategories.includes(offer.category)) {
      return {
        offer: null,
        ruleEvaluations,
        suppressedBy: `SUPPRESS_DISMISSED — ${offer.category} was dismissed earlier in this session`,
      };
    }
    return { offer, ruleEvaluations };
  }

  return { offer: null, ruleEvaluations, suppressedBy: 'NO_RULE_FIRED — no archetype matched this turn' };
}
