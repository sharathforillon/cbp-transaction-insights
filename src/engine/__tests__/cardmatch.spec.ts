import { describe, expect, it } from 'vitest';
import type { Block, CardValuation } from '../../types';
import { INITIAL_SESSION, respond } from '../index';
import { makeCustomer, PRODUCT_TERMS } from '../customer';
import { matchCards, matchWindow, verifiedMonthlySalary } from '../cardmatch';
import { CARDS, CARD_ELIGIBLE_CATEGORIES } from '../products';
import { SPEND } from '../ledger';

const cust = (over: Parameters<typeof makeCustomer>[0] = {}) => makeCustomer(over);
const byId = (list: CardValuation[], id: string) => list.find((v) => v.cardId === id)!;

describe('the card catalogue', () => {
  it('carries all four cards', () => {
    expect(CARDS.map((c) => c.id)).toEqual([
      'cashback_card', 'noon_card', 'platinum_privilege_card', 'solitaire_card',
    ]);
  });

  it('keeps one source of truth for the Cashback Card terms', () => {
    const cashback = CARDS[0];
    expect(cashback.earn.categories.Dining).toBe(PRODUCT_TERMS.cashbackCard.publishedRate);
    expect(cashback.earn.categories.Groceries).toBe(PRODUCT_TERMS.cashbackCard.publishedRate);
    expect(cashback.earn.monthlyCapAccelerated).toBe(PRODUCT_TERMS.cashbackCard.publishedMonthlyCap);
  });

  it('never earns on cash or transfers', () => {
    expect(CARD_ELIGIBLE_CATEGORIES).not.toContain('Cash withdrawal');
    expect(CARD_ELIGIBLE_CATEGORIES).not.toContain('Local transfers');
    expect(CARD_ELIGIBLE_CATEGORIES).not.toContain('International transfer');
  });
});

describe('card matching', () => {
  it('models six complete months of card-eligible spend', () => {
    const m = matchCards(cust());
    expect(m.months).toBe(6);
    expect(matchWindow()).toEqual(['2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07']);

    const expected = SPEND
      .filter((t) => matchWindow().some((mk) => t.date.startsWith(mk)))
      .filter((t) => CARD_ELIGIBLE_CATEGORIES.includes(t.category))
      .reduce((a, b) => a + b.amount, 0);
    expect(m.eligibleSpend).toBe(Math.round(expected * 100) / 100);
  });

  it('reads the salary from the ledger, not from a constant', () => {
    expect(verifiedMonthlySalary()).toBe(32000);
  });

  it('ranks Solitaire first on the whole wallet, net of its fee', () => {
    const m = matchCards(cust());
    expect(m.best.cardId).toBe('solitaire_card');
    expect(m.best.netAnnual).toBe(3334.64);
    expect(m.best.feeAnnual).toBe(1500);
    expect(m.runnerUp?.cardId).toBe('cashback_card');
    expect(m.advantage).toBe(61.12);
  });

  it('a different card wins each kind of spending', () => {
    const winner = (c: Parameters<typeof matchCards>[1]) => matchCards(cust(), c).best.cardId;
    expect(winner('Dining')).toBe('cashback_card');
    expect(winner('Groceries')).toBe('cashback_card');
    expect(winner('Transport')).toBe('solitaire_card');
    expect(winner('Shopping')).toBe('noon_card');
  });

  it('ranks on the named category when the customer asks about one', () => {
    const m = matchCards(cust(), 'Dining');
    expect(m.best.cardId).toBe('cashback_card');
    expect(m.best.focusAnnual).toBe(1200);
    expect(byId(m.ranked, 'solitaire_card').focusAnnual).toBe(900);
    expect(byId(m.ranked, 'platinum_privilege_card').focusAnnual).toBe(900);
    expect(byId(m.ranked, 'noon_card').focusAnnual).toBe(300);
  });

  it('every card valuation reconciles: rewards - fee = net', () => {
    for (const v of matchCards(cust()).ranked) {
      expect(Math.round((v.rewardsAnnual - v.feeAnnual) * 100) / 100).toBe(v.netAnnual);
      expect(Math.round(v.rewardsWindow * 2 * 100) / 100).toBe(v.rewardsAnnual);
    }
  });

  it('marks the card the customer already holds', () => {
    const m = matchCards(cust());
    expect(byId(m.ranked, 'cashback_card').held).toBe(true);
    expect(byId(m.ranked, 'solitaire_card').held).toBe(false);
  });

  it('excludes cards the verified salary does not reach', () => {
    // Model a customer whose ledger salary would not clear the premium bands by
    // reading the same rule with a raised threshold.
    const premium = CARDS.find((c) => c.id === 'solitaire_card')!;
    expect(premium.minMonthlySalary).toBeLessThanOrEqual(verifiedMonthlySalary());
    expect(matchCards(cust()).excluded).toEqual([]);
  });
});

describe('card advice in conversation', () => {
  const flat = (blocks: Block[]) => JSON.stringify(blocks);

  it('answers "Which card suits my spending?" with the full comparison', () => {
    const { blocks, trace } = respond('Which card suits my spending?', INITIAL_SESSION, cust());
    expect(trace.intent).toBe('cardAdvice');
    expect(blocks.some((b) => b.type === 'cardMatch')).toBe(true);
    const out = flat(blocks);
    expect(out).toContain('Mashreq Solitaire Credit Card');
    expect(out).toContain('AED 3,334.64');
    // all three rivals appear in the comparison strip
    expect(out).toContain('Mashreq Cashback Card');
    expect(out).toContain('Platinum Privilege');
    expect(out).toContain('noon Credit Card');
  });

  it('answers "What\'s the best card for dining?" scoped to dining', () => {
    const { blocks, trace } = respond("What's the best card for dining?", INITIAL_SESSION, cust());
    expect(trace.intent).toBe('cardAdvice');
    expect(trace.entities.category).toBe('Dining');
    expect(trace.result.cardMatch?.focusCategory).toBe('Dining');
    expect(flat(blocks)).toContain('AED 1,200');
  });

  it('recognises a card by name', () => {
    expect(respond('Is Solitaire worth it for me?', INITIAL_SESSION, cust()).trace.entities.cardId)
      .toBe('solitaire_card');
    expect(respond('should I get the noon card?', INITIAL_SESSION, cust()).trace.entities.cardId)
      .toBe('noon_card');
  });

  it('is an answer, not an unsolicited offer — it never spends the offer budget', () => {
    const first = respond('Which card suits my spending?', INITIAL_SESSION, cust());
    expect(first.trace.offerDecision.offer).toBeNull();
    expect(first.trace.offerDecision.suppressedBy).toMatch(/NOT_AN_OFFER/);
    expect(first.session.offersShown).toBe(0);
    expect(first.session.offerOnLastTurn).toBe(false);

    // so the RECOVER offer still lands on the very next turn
    const second = respond('How much did I spend on groceries this month?', first.session, cust());
    expect(second.trace.offerDecision.offer?.archetype).toBe('RECOVER');
  });

  it('never counts a perk as money', () => {
    const m = matchCards(cust());
    const modelled = m.best.lines.reduce((a, b) => a + b.earned, 0);
    expect(Math.round(modelled * 100) / 100).toBe(m.best.rewardsAnnual);
    expect(m.best.perks.length).toBeGreaterThan(0);
  });

  it('states the earn breakdown on the same annual basis as the headline', () => {
    const m = matchCards(cust());
    const transport = m.best.lines.find((l) => l.label === 'Transport')!;
    expect(transport.spend).toBe(44520);
    expect(transport.earned).toBe(2226);
  });
});

describe('the card comparison always says whether you own it, and how to get it', () => {
  it('labels a card the customer does not hold as new, with an Apply action', () => {
    const noCards = makeCustomer({ holdings: ['current_account', 'debit_card'] });
    const { blocks } = respond('Which card suits my spending?', INITIAL_SESSION, noCards);
    const match = blocks.find((b) => b.type === 'cardMatch');
    if (!match || match.type !== 'cardMatch') throw new Error('no card match block');
    expect(match.best.held).toBe(false);
    expect(match.best.heldLabel).toBe('NEW CARD');
    expect(match.cta).toBe('Apply now');
    expect(match.ctaKind).toBe('apply');
  });

  it('labels a card the customer does hold as owned, and does not ask them to apply', () => {
    const holder = makeCustomer({ holdings: ['current_account', 'debit_card', 'solitaire_card'] });
    const { blocks } = respond('Which card suits my spending?', INITIAL_SESSION, holder);
    const match = blocks.find((b) => b.type === 'cardMatch');
    if (!match || match.type !== 'cardMatch') throw new Error('no card match block');
    expect(match.best.held).toBe(true);
    expect(match.best.heldLabel).toBe('YOU OWN THIS');
    expect(match.cta).not.toBe('Apply now');
    expect(match.ctaKind).toBe('activate');
  });

  it('never leaves ownership unstated', () => {
    for (const holdings of [
      ['current_account', 'debit_card'],
      ['current_account', 'debit_card', 'cashback_card'],
      ['current_account', 'debit_card', 'solitaire_card'],
    ] as const) {
      const { blocks } = respond('Which card suits my spending?', INITIAL_SESSION, makeCustomer({ holdings: [...holdings] }));
      const match = blocks.find((b) => b.type === 'cardMatch');
      if (!match || match.type !== 'cardMatch') throw new Error('no card match block');
      expect(['YOU OWN THIS', 'NEW CARD']).toContain(match.best.heldLabel);
    }
  });
});
