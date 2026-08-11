import { describe, expect, it } from 'vitest';
import { INITIAL_SESSION, respond } from '../index';
import { makeCustomer } from '../customer';
import { homeInsight } from '../insights';
import { respondToInsight } from '../index';

/**
 * The assistant must never offer a chip it cannot answer. Every quick reply it
 * emits is fed straight back in, and none of them may fall through to the
 * unknown/clarify fallback.
 */
const SEEDS = [
  'How much did I spend on groceries this month?',
  'Where did my money go this month?',
  'Where did I spend the most this month?',
  'Show my Talabat orders',
  'Anything interesting this month?',
  'Why was July so expensive?',
  'How can I save more money on my spending?',
  'Which card suits my spending?',
  "What's the best card for dining?",
  "What's my balance?",
  'I never made this transaction',
  'Should I invest in gold?',
  'Show transactions above AED 500',
  'How many times did I visit Carrefour?',
  'What did I spend on the weekend?',
  'Compare this month with last month',
  'do you like pineapple on pizza',
];

describe('every chip the assistant offers is answerable', () => {
  it.each(SEEDS)('chips offered after "%s"', (seed) => {
    const customer = makeCustomer();
    const turn = respond(seed, INITIAL_SESSION, customer);
    const chips = turn.blocks.flatMap((b) => (b.type === 'chips' ? b.chips : []));
    expect(chips.length).toBeGreaterThan(0);

    for (const chip of chips) {
      const reply = respond(chip, turn.session, customer);
      expect(
        ['unknown', 'clarify'].includes(reply.trace.intent) ? `${chip} -> ${reply.trace.intent}` : 'ok',
      ).toBe('ok');
    }
  });

  it('chips offered by the tap-through turn are answerable too', () => {
    const customer = makeCustomer();
    const turn = respondToInsight(homeInsight().id, INITIAL_SESSION);
    const chips = turn.blocks.flatMap((b) => (b.type === 'chips' ? b.chips : []));
    for (const chip of chips) {
      const reply = respond(chip, turn.session, customer);
      expect(
        ['unknown', 'clarify'].includes(reply.trace.intent) ? `${chip} -> ${reply.trace.intent}` : 'ok',
      ).toBe('ok');
    }
  });
});

describe('the two chips that used to dead-end', () => {
  const customer = makeCustomer();

  it('"Show those transactions" lists the rows behind the last answer', () => {
    const first = respond('How much did I spend on groceries this month?', INITIAL_SESSION, customer);
    const second = respond('Show those transactions', first.session, customer);
    expect(second.trace.intent).toBe('listTransactions');
    expect(second.trace.entities.category).toBe('Groceries');
    expect(second.trace.result.rowsTotal).toBe(9);
    expect(second.blocks.some((b) => b.type === 'txnList')).toBe(true);
  });

  it('"Which merchants?" breaks the current scope down by merchant', () => {
    const first = respond('Why was July so expensive?', INITIAL_SESSION, customer);
    const second = respond('Which merchants?', first.session, customer);
    expect(second.trace.intent).toBe('topRanking');
    expect(second.trace.entities.variant).toBe('merchants');
    expect(second.trace.entities.category).toBe('Shopping');
    expect(second.trace.result.total).toBe(5248);
    expect(second.trace.result.ranking?.[0].label).toBe('Amazon.ae');
  });
});

describe('follow-ups are contextual and keep moving', () => {
  const customer = makeCustomer();

  it('names the category the answer actually surfaced', () => {
    const turn = respond('Where did my money go this month?', INITIAL_SESSION, customer);
    const chips = turn.blocks.flatMap((b) => (b.type === 'chips' ? b.chips : []));
    // Transport is the computed top category, so the chip names it
    expect(chips.some((c) => c.includes('Transport'))).toBe(true);
  });

  it('never offers back a question the customer already asked', () => {
    let session = INITIAL_SESSION;
    const asked: string[] = [];
    for (const u of [
      'Where did my money go this month?',
      'Why is Transport so high?',
      'Which merchants?',
      'Show those transactions',
      'How can I save more money on my spending?',
    ]) {
      const turn = respond(u, session, customer);
      asked.push(u.toLowerCase());
      const chips = turn.blocks.flatMap((b) => (b.type === 'chips' ? b.chips : []));
      for (const chip of chips) expect(asked).not.toContain(chip.toLowerCase());
      session = turn.session;
    }
  });

  it('always offers at least two ways forward, however long the conversation runs', () => {
    let session = INITIAL_SESSION;
    for (const u of [
      'Where did my money go this month?',
      'Why is Transport so high?',
      'Which merchants?',
      'Show those transactions',
      'How can I save more money on my spending?',
      "What's my idle cash earning?",
      'Anything interesting this month?',
      'Which card suits my spending?',
    ]) {
      const turn = respond(u, session, customer);
      const chips = turn.blocks.flatMap((b) => (b.type === 'chips' ? b.chips : []));
      expect(`${u}: ${chips.length}`).toBe(`${u}: ${Math.max(2, chips.length)}`);
      session = turn.session;
    }
  });

  it('consecutive turns do not repeat the same chip set', () => {
    const first = respond('Where did my money go this month?', INITIAL_SESSION, customer);
    const second = respond('Why is Transport so high?', first.session, customer);
    const a = first.blocks.flatMap((b) => (b.type === 'chips' ? b.chips : []));
    const b = second.blocks.flatMap((b) => (b.type === 'chips' ? b.chips : []));
    expect(a.filter((c) => b.includes(c))).toEqual([]);
  });
});

describe('merchant rankings carry their brand marks', () => {
  const customer = makeCustomer();

  it('a merchant breakdown row knows which merchant it is', () => {
    const first = respond('Where did my money go this month?', INITIAL_SESSION, customer);
    const second = respond('Which merchants?', first.session, customer);
    const ranking = second.blocks.find((b) => b.type === 'ranking');
    if (!ranking || ranking.type !== 'ranking') throw new Error('no ranking block');
    expect(ranking.rows.length).toBeGreaterThan(0);
    expect(ranking.rows.every((r) => Boolean(r.merchantKey))).toBe(true);
    expect(ranking.rows[0].merchantKey).toBe('carrefour');
  });

  it('a category breakdown has no merchant to mark', () => {
    const turn = respond('Where did my money go this month?', INITIAL_SESSION, customer);
    const ranking = turn.blocks.find((b) => b.type === 'ranking');
    if (!ranking || ranking.type !== 'ranking') throw new Error('no ranking block');
    expect(ranking.rows.every((r) => r.merchantKey === undefined)).toBe(true);
  });
});
