import { describe, expect, it } from 'vitest';
import type { Block, Customer, SessionState } from '../../types';
import { INITIAL_SESSION, respond, respondToInsight } from '../index';
import { makeCustomer } from '../customer';
import { homeInsight } from '../insights';

const cust = (over: Parameters<typeof makeCustomer>[0] = {}) => makeCustomer(over);
const NO_CARD = cust({
  holdings: ['current_account', 'savings_account', 'interest_saver', 'debit_card', 'classic_credit_card'],
});

function say(utterance: string, session: SessionState = INITIAL_SESSION, customer: Customer = cust()) {
  return respond(utterance, session, customer);
}

const flat = (blocks: Block[]) =>
  blocks.map((b) => {
    switch (b.type) {
      case 'text': return b.text;
      case 'stat': return [b.amount, b.label, b.comparisonLabel, b.footnote].filter(Boolean).join(' | ');
      case 'chart': return b.bars.map((x) => `${x.label}=${x.display}`).join(' ');
      case 'txnList': return [...b.rows.map((r) => `${r.merchant} ${r.amount}`), b.moreLabel].filter(Boolean).join(' | ');
      case 'merchant': return `${b.name} ${b.stats.map((s) => `${s.label}=${s.value}`).join(' ')} ${b.lastVisit}`;
      case 'ranking': return b.rows.map((r) => `${r.label}=${r.value}(${r.count})`).join(' ');
      case 'insightList': return b.items.map((x) => `${x.title}: ${x.body}`).join(' || ');
      case 'offer': return `[${b.badge}] ${b.body} :: ${b.primaryCta}`;
      case 'chips': return b.chips.join(' / ');
      case 'deepLink': return b.label;
    }
  }).join('\n');

const types = (blocks: Block[]) => blocks.map((b) => b.type);

describe('demo script', () => {
  it('1. Where did my money go this month?', () => {
    const { blocks, trace } = say('Where did my money go this month?');
    expect(trace.intent).toBe('topRanking');
    const out = flat(blocks);
    expect(out).toContain('AED 23,412');
    expect(types(blocks)).toEqual(expect.arrayContaining(['stat', 'chart', 'ranking', 'chips']));
  });

  it('2. Show my Talabat orders', () => {
    const { blocks, trace } = say('Show my Talabat orders');
    expect(trace.intent).toBe('merchantSpend');
    expect(types(blocks)).toEqual(expect.arrayContaining(['merchant', 'txnList', 'chips']));
    expect(flat(blocks)).toContain('Talabat');
    expect(trace.result.merchantSummary?.visits).toBe(8);
  });

  it('3. How much did I spend on groceries this month? -> RECOVER at AED 74', () => {
    const { blocks, trace } = say('How much did I spend on groceries this month?');
    expect(trace.intent).toBe('categorySpend');
    expect(trace.result.total).toBe(1850);
    expect(trace.result.count).toBe(9);
    const offer = blocks.find((b) => b.type === 'offer');
    expect(offer && offer.type === 'offer' && offer.offer.archetype).toBe('RECOVER');
    expect(flat(blocks)).toContain('AED 74');
    expect(flat(blocks)).toContain('WORTH KNOWING');
    expect(flat(blocks)).toContain('6 of those 9');
  });

  it('4. Where did I spend the most this month? -> UPGRADE at AED 128, PRE-APPROVED', () => {
    const { blocks, trace } = say('Where did I spend the most this month?', INITIAL_SESSION, NO_CARD);
    expect(trace.intent).toBe('topRanking');
    expect(trace.result.ranking?.[0].label).toBe('Transport');
    const offer = blocks.find((b) => b.type === 'offer');
    expect(offer && offer.type === 'offer' && offer.offer.archetype).toBe('UPGRADE');
    expect(offer && offer.type === 'offer' && offer.offer.category).toBe('Dining');
    expect(flat(blocks)).toContain('AED 128');
    expect(flat(blocks)).toContain('PRE-APPROVED');
    expect(flat(blocks)).toContain('You already qualify');
  });

  it('5. Why was July so expensive? -> drivers + counterfactual at AED 2,890', () => {
    const { blocks, trace } = say('Why was July so expensive?');
    expect(trace.intent).toBe('decomposition');
    expect(trace.result.scope.category).toBe('Shopping');
    expect(trace.result.total).toBe(5248);
    expect(trace.result.counterfactual?.withoutDrivers).toBe(2890);
    const out = flat(blocks);
    expect(out).toContain('AED 2,890');
    expect(out).toContain('AED 2,618');
    expect(out).toContain('close to');
  });

  it('6. and June? -> inherits the Shopping scope', () => {
    const first = say('Why was July so expensive?');
    const second = respond('and June?', first.session, cust());
    expect(second.trace.entities.category).toBe('Shopping');
    expect(second.trace.inherited).toContain('category');
    expect(second.trace.result.total).toBe(2468);
    expect(flat(second.blocks)).toContain('Still looking at shopping');
  });

  it('7. Compare this month with last month', () => {
    const { blocks, trace } = say('Compare this month with last month');
    expect(trace.intent).toBe('periodComparison');
    const out = flat(blocks);
    expect(out).toContain('AED 23,412');
    expect(out).toContain('AED 31,035');
  });

  it('8. Anything interesting this month? -> three Discover insights', () => {
    const { blocks, trace } = say('Anything interesting this month?');
    expect(trace.intent).toBe('discover');
    expect(trace.result.insights).toHaveLength(3);
    const kinds = trace.result.insights!.map((x) => x.kind);
    expect(kinds).toContain('duplicate');
    expect(kinds).toContain('priceCreep');
    expect(kinds).toContain('loyalty');
    expect(types(blocks)).toContain('insightList');
  });

  it('9. How many times did I visit Carrefour? -> 11', () => {
    const { blocks, trace } = say('How many times did I visit Carrefour?');
    expect(trace.intent).toBe('frequency');
    expect(trace.result.count).toBe(11);
    expect(flat(blocks)).toContain('11 times');
  });

  it('10. Show transactions above AED 500', () => {
    const { blocks, trace } = say('Show transactions above AED 500');
    expect(trace.intent).toBe('amountFilter');
    expect(trace.result.rowsTotal).toBe(7);
    expect(trace.result.rows!.every((r) => r.amount > 500)).toBe(true);
    expect(types(blocks)).toContain('deepLink');
  });

  it('11. What did I spend on the weekend?', () => {
    const { blocks, trace } = say('What did I spend on the weekend?');
    expect(trace.result.scope.period.kind).toBe('weekend');
    expect(trace.result.scope.period.from).toBe('2026-08-08');
    expect(trace.result.scope.period.to).toBe('2026-08-09');
    expect(flat(blocks)).toContain('the weekend');
  });

  it('12. Arabic groceries question answers in Arabic', () => {
    const { blocks, trace } = say('كم صرفت على البقالة هذا الشهر؟');
    expect(trace.language).toBe('ar');
    expect(trace.intent).toBe('categorySpend');
    expect(trace.result.total).toBe(1850);
    const out = flat(blocks);
    expect(out).toContain('البقالة');
    expect(out).toContain('1,850 درهم');
    expect(out).not.toContain('AED');
  });

  it('13. Hindi dining question answers in Hindi', () => {
    const { blocks, trace } = say('इस महीने मैंने खाने पर कितना खर्च किया?');
    expect(trace.language).toBe('hi');
    expect(trace.intent).toBe('categorySpend');
    expect(trace.result.scope.category).toBe('Dining');
    expect(trace.result.total).toBe(3200);
    expect(flat(blocks)).toContain('खाने');
  });

  it('14. Should I invest in gold? -> boundary refusal, no offer', () => {
    const { blocks, trace } = say('Should I invest in gold?');
    expect(trace.intent).toBe('outOfScope');
    expect(trace.offerDecision.offer).toBeNull();
    expect(types(blocks)).not.toContain('offer');
    expect(flat(blocks)).toContain('cannot give investment advice');
  });

  it('15. I never made this transaction -> dispute path, offers locked for the session', () => {
    const first = say('I never made this transaction');
    expect(first.trace.intent).toBe('complaint');
    expect(first.trace.offerDecision.offer).toBeNull();
    expect(first.session.complaintLock).toBe(true);

    const second = respond('How much did I spend on groceries this month?', first.session, cust());
    expect(second.trace.offerDecision.offer).toBeNull();
    expect(second.trace.offerDecision.suppressedBy).toMatch(/SUPPRESS_COMPLAINT_SESSION/);
  });

  it("16. What's my balance? -> servicing intent still works", () => {
    const { blocks, trace } = say("What's my balance?");
    expect(trace.intent).toBe('balance');
    const out = flat(blocks);
    expect(out).toContain('AED 48,320.15');
    expect(out).toContain('NEO Plus Savings Account');
  });

  it('17. Tapping the Money insights card seeds the chat', () => {
    const insight = homeInsight();
    const { blocks, trace } = respondToInsight(insight.id, INITIAL_SESSION);
    const out = flat(blocks);
    expect(out).toContain('AED 5,248');
    expect(out).toContain('Why so high?');
    expect(out).toContain('Which merchants?');
    expect(trace.offerDecision.offer).toBeNull();
  });

  it('18. txnList offers a deep link into Money Insights when there is more to see', () => {
    const { blocks } = say('How much did I spend on groceries this month?');
    const list = blocks.find((b) => b.type === 'txnList');
    expect(list && list.type === 'txnList' && list.moreLabel).toBe('View all 9 in Money Insights →');
  });
});

describe('governance', () => {
  it('an offer never appears on two consecutive turns', () => {
    const first = say('How much did I spend on groceries this month?');
    expect(first.trace.offerDecision.offer).not.toBeNull();
    const second = respond('How much did I spend on dining this month?', first.session, cust());
    expect(second.trace.offerDecision.offer).toBeNull();
    expect(second.trace.offerDecision.suppressedBy).toMatch(/SUPPRESS_CONSECUTIVE/);
  });

  it('a dismissed category is not offered again in the session', () => {
    const first = say('How much did I spend on groceries this month?');
    const session = {
      ...first.session,
      offerOnLastTurn: false,
      dismissedCategories: ['Groceries' as const],
    };
    const second = respond('How much did I spend on groceries this month?', session, cust());
    expect(second.trace.offerDecision.suppressedBy).toMatch(/SUPPRESS_DISMISSED/);
  });

  it('at most two offers per session', () => {
    let s = { ...INITIAL_SESSION, offersShown: 2 };
    const { trace } = respond('How much did I spend on groceries this month?', s, cust());
    expect(trace.offerDecision.suppressedBy).toMatch(/SUPPRESS_SESSION_CAP/);
    s = INITIAL_SESSION;
  });

  it.each(['salaryVerified', 'creditPolicyPass', 'affordabilityPass'] as const)(
    'the UPGRADE offer disappears when %s is false',
    (flag) => {
      const customer = makeCustomer({
        holdings: ['current_account', 'savings_account', 'debit_card', 'classic_credit_card'],
        eligibility: { [flag]: false },
      });
      const { trace } = respond('Where did I spend the most this month?', INITIAL_SESSION, customer);
      expect(trace.offerDecision.offer).toBeNull();
      expect(trace.offerDecision.ruleEvaluations.some((r) => r.reason.includes(flag))).toBe(true);
    },
  );

  it('every turn reports a synthetic latency under 4000ms', () => {
    for (const u of ['Where did my money go this month?', 'Show my Talabat orders', 'Anything interesting this month?']) {
      expect(say(u).trace.latencyMs).toBeLessThan(4000);
    }
  });

  it('unknown input never dead-ends', () => {
    const { blocks, trace } = say('do you like pineapple on pizza');
    expect(['unknown', 'clarify']).toContain(trace.intent);
    const chips = blocks.find((b) => b.type === 'chips');
    expect(chips && chips.type === 'chips' && chips.chips.length).toBeGreaterThanOrEqual(2);
  });

  it('tolerates typos and partial merchant names', () => {
    expect(say('show my talabt orders').trace.entities.merchantKey).toBe('talabat');
    expect(say('how much at carefour this month').trace.entities.merchantKey).toBe('carrefour');
    expect(say('AMAZON spend this month').trace.entities.merchantKey).toBe('amazon');
  });
});

describe('discover rules', () => {
  it('the price-creep rule fires on the Netflix subscription, not on a busy café', () => {
    const { trace } = respond('Anything interesting this month?', INITIAL_SESSION, cust());
    const creep = trace.result.insights!.find((x) => x.kind === 'priceCreep');
    expect(creep).toBeDefined();
    expect(creep!.title).toContain('Netflix');
    expect(creep!.body).toContain('AED 39');
    expect(creep!.body).toContain('AED 55');
  });

  it('surfaces the duplicate, the price creep and the loyalty pattern, in that order', () => {
    const { trace } = respond('Anything interesting this month?', INITIAL_SESSION, cust());
    expect(trace.result.insights!.map((x) => x.kind)).toEqual(['duplicate', 'priceCreep', 'loyalty']);
  });
});

describe('scope inheritance', () => {
  it('a merchant and a category never accumulate into an empty intersection', () => {
    // Talabat turn, then a category turn, then a bare follow-up.
    const a = say('Show my Talabat orders');
    expect(a.session.lastScope.merchant).toBe('Talabat');

    const b = respond('How much did I spend on groceries this month?', a.session, cust());
    expect(b.session.lastScope.merchant).toBeUndefined();
    expect(b.session.lastScope.category).toBe('Groceries');

    const c = respond('and June?', b.session, cust());
    expect(c.trace.entities.merchantKey).toBeUndefined();
    expect(c.trace.result.total).toBeGreaterThan(0);
    expect(c.trace.result.comparison?.baselineValue ?? 1).toBeGreaterThan(0);
  });

  it('a bare follow-up after a merchant turn stays on the merchant', () => {
    const a = say('Show my Talabat orders');
    const b = respond('and June?', a.session, cust());
    expect(b.trace.entities.merchantKey).toBe('talabat');
    expect(b.trace.entities.category).toBeUndefined();
  });

  it('decomposition never narrows to a single merchant', () => {
    const a = say('Show my Talabat orders');
    const b = respond('Why was July so expensive?', a.session, cust());
    expect(b.trace.result.scope.merchant).toBeUndefined();
    expect(b.trace.result.scope.category).toBe('Shopping');
    expect(b.trace.result.total).toBe(5248);
    expect(b.trace.result.counterfactual?.withoutDrivers).toBe(2890);
  });

  it('never reports a baseline of zero', () => {
    for (const u of ['Show my Zuma spend this month', 'How much did I spend on bills this month?']) {
      const { trace } = say(u);
      if (trace.result.comparison) expect(trace.result.comparison.baselineValue).toBeGreaterThan(0);
    }
  });
});
