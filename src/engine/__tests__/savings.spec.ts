import { describe, expect, it } from 'vitest';
import type { Block } from '../../types';
import { INITIAL_SESSION, respond } from '../index';
import { makeCustomer } from '../customer';
import { buildSavingsPlan } from '../savings';

const cust = (over: Parameters<typeof makeCustomer>[0] = {}) => makeCustomer(over);
const NO_CARDS = cust({ holdings: ['current_account', 'savings_account', 'debit_card'] });
const route = (p: ReturnType<typeof buildSavingsPlan>, c: string) => p.routes.find((r) => r.category === c)!;
const step = (p: ReturnType<typeof buildSavingsPlan>, id: string) => p.steps.find((s) => s.cardId === id)!;

describe('the savings plan', () => {
  it('leads with earning more, not spending less', () => {
    const p = buildSavingsPlan(cust());
    expect(p.netUpliftAnnual).toBe(4256.21);
    expect(p.netUpliftAnnual).toBeGreaterThan(p.driftTotal);
  });

  it('shows how little the current wallet earns', () => {
    // everyday spend runs on debit and a no-rewards credit card
    expect(buildSavingsPlan(cust()).currentEarnAnnual).toBe(8.28);
  });

  it('routes each category to the card that actually pays best on it', () => {
    const p = buildSavingsPlan(cust());
    expect(route(p, 'Dining').cardShortName).toBe('Cashback Card');
    expect(route(p, 'Dining').upliftAnnual).toBe(1200);
    expect(route(p, 'Groceries').cardShortName).toBe('Cashback Card');
    expect(route(p, 'Transport').cardShortName).toBe('Solitaire');
    expect(route(p, 'Transport').upliftAnnual).toBe(2226);
    expect(route(p, 'Shopping').cardShortName).toBe('noon Card');
  });

  it('quotes a blended rate where the card earns at more than one tier', () => {
    const p = buildSavingsPlan(cust());
    expect(route(p, 'Dining').ratePct).toBe(4); // single tier, exactly 4% of AED 30,000
    expect(route(p, 'Shopping').ratePct).toBeGreaterThan(2); // noon.com rows lift the blend
    expect(route(p, 'Shopping').ratePct).toBeLessThan(5);
  });

  it('names the win that needs no new product at all', () => {
    const p = buildSavingsPlan(cust());
    expect(p.noNewProductUpliftAnnual).toBe(2232);
    expect(step(p, 'cashback_card').alreadyHeld).toBe(true);
    expect(step(p, 'cashback_card').annualFee).toBe(0);
  });

  it('nets the annual fee off before recommending a paid card', () => {
    const p = buildSavingsPlan(cust());
    const s = step(p, 'solitaire_card');
    expect(s.annualFee).toBe(1500);
    expect(s.netUpliftAnnual).toBe(1168.52);
    expect(Math.round((s.grossUpliftAnnual - s.annualFee) * 100) / 100).toBe(s.netUpliftAnnual);
  });

  it('never recommends a card that costs more than it returns', () => {
    for (const s of buildSavingsPlan(cust()).steps) expect(s.netUpliftAnnual).toBeGreaterThan(0);
  });

  it('works for a customer holding no credit card at all', () => {
    const p = buildSavingsPlan(NO_CARDS);
    expect(p.currentEarnAnnual).toBe(0);
    expect(p.noNewProductUpliftAnnual).toBe(0);
    expect(p.steps.map((s) => s.cardId)).toContain('cashback_card');
    expect(p.steps.map((s) => s.cardId)).toContain('solitaire_card');
    expect(p.netUpliftAnnual).toBeGreaterThan(4000);
  });

  it('withdraws every new-card route when eligibility fails', () => {
    const blocked = cust({
      holdings: ['current_account', 'debit_card'],
      eligibility: { affordabilityPass: false },
    });
    const p = buildSavingsPlan(blocked);
    expect(p.steps).toEqual([]);
    expect(p.netUpliftAnnual).toBe(0);
    expect(p.unavailable.every((u) => /affordabilityPass/.test(u.reason))).toBe(true);
  });

  it('measures drift against the customer own norm, on discretionary spend only', () => {
    const p = buildSavingsPlan(cust());
    expect(p.driftPeriodLabel).toBe('July');
    expect(p.drift[0]).toMatchObject({ category: 'Shopping', actual: 5248, baseline: 2618, excess: 2630 });
    expect(p.drift.map((d) => d.category)).not.toContain('International transfer');
    expect(p.drift.map((d) => d.category)).not.toContain('Local transfers');
  });
});

describe('the savings answer in conversation', () => {
  const flat = (blocks: Block[]) => JSON.stringify(blocks);

  it('answers crisply by default: the number and three ranked moves', () => {
    const { blocks, trace } = respond('how can i save more money on my spends?', INITIAL_SESSION, cust());
    expect(trace.intent).toBe('saveMoney');
    expect(blocks.some((b) => b.type === 'moveList')).toBe(true);
    // the long-form plan is held back until asked for
    expect(blocks.some((b) => b.type === 'savingsPlan')).toBe(false);

    const out = flat(blocks);
    expect(out).toContain('AED 8,024.78');   // cards + deposits, the whole prize
    expect(out).toContain('Interest Saver');
    expect(out).toContain('Cashback Card');
  });

  it('keeps the answer short — five blocks, not fifteen', () => {
    const { blocks } = respond('How can I save more money on my spending?', INITIAL_SESSION, cust());
    expect(blocks.length).toBeLessThanOrEqual(5);
  });

  it('ranks cards and deposits together and leads with the biggest', () => {
    const p = buildSavingsPlan(cust());
    expect(p.topMoves).toHaveLength(3);
    expect(p.topMoves[0].kind).toBe('deposit');
    expect(p.topMoves[0].amountAnnual).toBe(3768.57);
    expect(p.topMoves[1].amountAnnual).toBe(2232);
    expect(p.topMoves[2].amountAnnual).toBe(1168.52);
    // two of the three use something the customer already holds
    expect(p.topMovesOwned).toBe(2);
  });

  it('gives the full breakdown when it is actually asked for', () => {
    const { blocks, trace } = respond('Show me the full breakdown', INITIAL_SESSION, cust());
    expect(trace.intent).toBe('saveMoney');
    expect(trace.entities.variant).toBe('breakdown');
    expect(blocks.some((b) => b.type === 'savingsPlan')).toBe(true);
    expect(flat(blocks)).toContain('AED 4,256.21');
  });

  it.each([
    'How can I save more on my spending?',
    'how do i save money',
    'can I spend less each month?',
    'how do I get more back on what I spend',
  ])('recognises "%s"', (utterance) => {
    expect(respond(utterance, INITIAL_SESSION, cust()).trace.intent).toBe('saveMoney');
  });

  it('is an answer, not an unsolicited offer', () => {
    const first = respond('How can I save more money on my spending?', INITIAL_SESSION, cust());
    expect(first.trace.offerDecision.suppressedBy).toMatch(/NOT_AN_OFFER/);
    expect(first.session.offersShown).toBe(0);
  });
});

describe('the deposit side', () => {
  it('reads the salary-transfer condition off the ledger, not a declaration', () => {
    const p = buildSavingsPlan(cust()).idleCash;
    expect(p.salaryTransferVerified).toBe(true);
    expect(p.salaryCreditCount).toBe(6);
    expect(p.salaryMonthly).toBe(32000);
    expect(p.ratePct).toBe(6.25);
    expect(p.rateAltPct).toBe(5);
  });

  it('quotes 6.25%, never a rounded 6.3%', () => {
    const { blocks } = respond('How can I save more money on my spending?', INITIAL_SESSION, cust());
    const out = JSON.stringify(blocks);
    expect(out).toContain('6.25%');
    expect(out).not.toContain('6.3%');
  });

  it('prices only the balance that is genuinely idle, leaving the spending float alone', () => {
    const p = buildSavingsPlan(cust()).idleCash;
    expect(p.idleNow).toBe(18970.15);
    expect(p.float).toBe(7900);
    expect(p.alreadyEarning).toBe(21450);
    expect(p.idleNowInterestAnnual).toBe(1185.63);
  });

  it('values the salary-transfer uplift on its own', () => {
    expect(buildSavingsPlan(cust()).idleCash.rateAdvantageAnnual).toBe(753.71);
  });

  it('adds the deposit side to the spending side for one total', () => {
    const p = buildSavingsPlan(cust());
    expect(p.idleCash.totalInterestAnnual).toBe(3768.57);
    expect(p.totalOpportunityAnnual).toBe(8024.78);
    expect(Math.round((p.netUpliftAnnual + p.idleCash.totalInterestAnnual) * 100) / 100)
      .toBe(p.totalOpportunityAnnual);
  });

  it('answers "what is my idle cash earning?" on its own', () => {
    const { trace } = respond("What's my idle cash earning?", INITIAL_SESSION, cust());
    expect(trace.intent).toBe('growSavings');
    expect(trace.result.idleCash?.totalInterestAnnual).toBe(3768.57);
  });
});

describe('the crisp answer states each move honestly', () => {
  it('quotes what that category earns today, not the wallet total', () => {
    const p = buildSavingsPlan(cust());
    const groceriesDining = p.topMoves.find((m) => m.action.includes('Groceries'))!;
    // groceries and dining run on debit and a no-rewards card, so: nothing
    expect(groceriesDining.currentAnnual).toBe(0);
    expect(groceriesDining.baseAnnual).toBe(55800);

    // utilities do earn a little today — the two subscriptions on the cashback card
    const transportBills = p.topMoves.find((m) => m.action.includes('Transport'))!;
    expect(transportBills.currentAnnual).toBe(8.28);
  });
});

describe('every recommendation is actionable, and honest about what the action is', () => {
  it('offers Apply on products the customer does not hold', () => {
    const noCards = cust({ holdings: ['current_account', 'savings_account', 'debit_card'] });
    const { blocks } = respond('How can I save more money on my spending?', INITIAL_SESSION, noCards);
    const moves = blocks.find((b) => b.type === 'moveList');
    expect(moves && moves.type === 'moveList' && moves.moves.every((m) => m.cta === 'Apply now' || m.cta === 'Open the account')).toBe(true);
  });

  it('never asks the customer to apply for something they already hold', () => {
    const { blocks } = respond('How can I save more money on my spending?', INITIAL_SESSION, cust());
    const moves = blocks.find((b) => b.type === 'moveList');
    if (!moves || moves.type !== 'moveList') throw new Error('no move list');
    for (const m of moves.moves) {
      if (m.owned) {
        expect(m.ctaKind).not.toBe('apply');
        expect(m.cta).not.toBe('Apply now');
      } else {
        expect(m.ctaKind).toBe('apply');
      }
    }
  });

  it('the card comparison ends in an action', () => {
    const noCards = cust({ holdings: ['current_account', 'debit_card'] });
    const { blocks } = respond('Which card suits my spending?', INITIAL_SESSION, noCards);
    const match = blocks.find((b) => b.type === 'cardMatch');
    expect(match && match.type === 'cardMatch' && match.cta).toBe('Apply now');
    expect(match && match.type === 'cardMatch' && match.ctaKind).toBe('apply');
  });
});
