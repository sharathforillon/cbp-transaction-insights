import { describe, expect, it } from 'vitest';
import type { Block } from '../../types';
import { INITIAL_SESSION, respond } from '../index';
import { makeCustomer } from '../customer';
import { detectRecurring, overlappingServices } from '../recurrence';
import { buildMetrics } from '../metrics';
import { collectInsights, measureConcentration } from '../insights';

const cust = () => makeCustomer();
const CARDS = new Set([
  'stat', 'chart', 'txnList', 'merchant', 'ranking', 'insightList', 'offer', 'cardMatch',
  'savingsPlan', 'idleCash', 'moveList', 'accountList', 'briefingCard', 'billList',
  'alertList', 'subscriptionList', 'scoreCard', 'personalityCard',
]);

describe('one recurrence detector', () => {
  it('separates subscriptions from habits', () => {
    const keys = detectRecurring().map((r) => r.merchantKey);
    expect(keys).toContain('netflix');
    expect(keys).toContain('fitnessfirst');
    // visited every month, but not a recurring charge
    expect(keys).not.toContain('carrefour');
    expect(keys).not.toContain('careem');
    expect(keys).not.toContain('talabat');
  });


  it('is the only place price creep is detected', () => {
    const netflix = detectRecurring().find((r) => r.merchantKey === 'netflix')!;
    expect(netflix.previousAmount).toBe(39);
    expect(netflix.amount).toBe(55);
    // and the insight rule reads it rather than recomputing
    const { trace } = respond('Anything unusual?', INITIAL_SESSION, cust());
    const creep = trace.result.insights?.find((x) => x.kind === 'priceCreep');
    expect(creep?.body).toContain('AED 39');
    expect(creep?.body).toContain('AED 55');
  });

  it('finds two services doing the same job', () => {
    const overlap = overlappingServices();
    expect(overlap[0].service).toBe('music');
    expect(overlap[0].items.map((i) => i.merchantKey).sort()).toEqual(['anghami', 'spotify']);
  });

  it('a fixed monthly charge is never called an anomaly', () => {
    const { trace } = respond('Anything unusual?', INITIAL_SESSION, cust());
    const anomaly = trace.result.insights?.find((x) => x.kind === 'anomaly');
    const recurring = new Set(detectRecurring().map((r) => r.merchant));
    if (anomaly) expect([...recurring].some((m) => anomaly.body.includes(m))).toBe(false);
  });
});

describe('design law 1: one answer, one idea', () => {
  it.each([
    'Morning briefing',
    'Anything unusual?',
    'Analyse my subscriptions',
    'How am I doing?',
    "What's my money personality?",
  ])('"%s" stays within one text, two cards, one chip row', (utterance) => {
    const { blocks } = respond(utterance, INITIAL_SESSION, cust());
    const types = blocks.map((b) => b.type);
    expect(blocks.filter((b) => b.type === 'text' && b.tone !== 'muted').length).toBeLessThanOrEqual(1);
    expect(types.filter((x) => CARDS.has(x)).length).toBeLessThanOrEqual(2);
    expect(types.filter((x) => x === 'chips').length).toBeLessThanOrEqual(1);
  });

  it('the briefing card carries exactly three rows, never more', () => {
    const { blocks } = respond('Morning briefing', INITIAL_SESSION, cust());
    const card = blocks.find((b) => b.type === 'briefingCard');
    expect(card && card.type === 'briefingCard' && card.rows).toHaveLength(3);
  });


  it('alerts arrive collapsed, with their actions behind a tap', () => {
    const alerts = respond('Anything unusual?', INITIAL_SESSION, cust()).blocks
      .find((b) => b.type === 'alertList');
    if (!alerts || alerts.type !== 'alertList') throw new Error('no alert list');
    expect(alerts.rows.length).toBeLessThanOrEqual(3);
    expect(alerts.rows.every((r) => r.actions.length === 2)).toBe(true);
  });

  it('subscriptions lead with findings, not a nine-row inventory', () => {
    const subs = respond('Analyse my subscriptions', INITIAL_SESSION, cust()).blocks
      .find((b) => b.type === 'subscriptionList');
    if (!subs || subs.type !== 'subscriptionList') throw new Error('no subscription list');
    expect(subs.findings.length).toBeGreaterThan(0);
    expect(subs.findings.length).toBeLessThanOrEqual(2);
    expect(subs.moreLabel).toBeTruthy();
  });

  it('states a price rise once, on the subscription it belongs to', () => {
    const subs = respond('Analyse my subscriptions', INITIAL_SESSION, cust()).blocks
      .find((b) => b.type === 'subscriptionList');
    if (!subs || subs.type !== 'subscriptionList') throw new Error('no subscription list');
    // Netflix must not appear as a finding *and* a row
    expect(subs.findings.some((f) => f.title.includes('Netflix'))).toBe(false);
    const netflix = subs.allRows.find((r) => r.title === 'Netflix');
    expect(netflix?.sub).toContain('41%');
  });

  it('never offers an action the bank cannot actually perform', () => {
    const subs = respond('Analyse my subscriptions', INITIAL_SESSION, cust()).blocks
      .find((b) => b.type === 'subscriptionList');
    if (!subs || subs.type !== 'subscriptionList') throw new Error('no subscription list');
    const actions = subs.findings.flatMap((f) => f.actions);
    // a bank cannot cancel someone's Netflix, so it must not offer to
    expect(actions).not.toContain('Cancel');
    expect(actions).not.toContain('Pause');
    expect(actions.every((a) => a === 'See the payments' || a === 'Tell me if it rises again')).toBe(true);
    // and it says plainly where the limit is
    expect(subs.note).toContain('with the provider');
  });

  it('the score card shows exactly two drivers', () => {
    const card = respond('How am I doing?', INITIAL_SESSION, cust()).blocks
      .find((b) => b.type === 'scoreCard');
    if (!card || card.type !== 'scoreCard') throw new Error('no score card');
    expect(card.best.label).not.toBe(card.worst.label);
  });

  it('the personality card shows two bars, never four', () => {
    const card = respond("What's my money personality?", INITIAL_SESSION, cust()).blocks
      .find((b) => b.type === 'personalityCard');
    expect(card && card.type === 'personalityCard' && card.bars).toHaveLength(2);
  });
});

describe('nothing is surfaced twice in a session', () => {
  it('the briefing claims a finding, and the next turn does not repeat it', () => {
    const first = respond('Morning briefing', INITIAL_SESSION, cust());
    const shown = first.trace.result.briefing?.worthALook?.id;
    expect(shown).toBeTruthy();
    expect(first.session.surfaced).toContain(shown);

    const second = respond('Anything interesting this month?', first.session, cust());
    expect(second.trace.result.insights?.map((x) => x.id)).not.toContain(shown);
    expect(second.trace.result.filteredAsSeen).toContain(shown);
  });

  it('asking for a finding by name overrides the filter', () => {
    const first = respond('Anything unusual?', INITIAL_SESSION, cust());
    const second = respond('Find duplicate charges', first.session, cust());
    const kinds = second.trace.result.insights?.map((x) => x.kind) ?? [];
    expect(kinds).toContain('duplicate');
  });

  it('says so plainly when filtering leaves nothing', () => {
    let session = INITIAL_SESSION;
    for (const q of ['Anything unusual?', 'Anything interesting this month?']) {
      session = respond(q, session, cust()).session;
    }
    const { blocks } = respond('Spending alerts', session, cust());
    const flat = JSON.stringify(blocks);
    if (!flat.includes('alertList')) expect(flat).toContain('Nothing new since we last looked');
  });
});

describe('one intent map', () => {
  it.each([
    'Anything unusual?',
    'Find duplicate charges',
    'Scan my transactions',
    'Spending alerts',
  ])('"%s" resolves to spendingAlerts', (utterance) => {
    expect(respond(utterance, INITIAL_SESSION, cust()).trace.intent).toBe('spendingAlerts');
  });

  it.each(['Morning briefing', 'Weekly recap', 'How was my week?'])(
    '"%s" resolves to briefing', (utterance) => {
      expect(respond(utterance, INITIAL_SESSION, cust()).trace.intent).toBe('briefing');
    },
  );
});

describe('roadmap honesty', () => {
  it('defers roadmap intents when previews are switched off', () => {
    const { blocks, trace, phase } = respond(
      'How am I doing?', INITIAL_SESSION, cust(), { showRoadmapPreviews: false },
    );
    expect(phase).toBe('PHASE 3');
    expect(JSON.stringify(blocks)).toContain('roadmap for');
    expect(blocks.some((b) => b.type === 'scoreCard')).toBe(false);
    expect(trace.offerDecision.suppressedBy).toMatch(/SUPPRESS_ROADMAP/);
  });

  it('answers them fully when previews are on', () => {
    const { blocks, phase } = respond('How am I doing?', INITIAL_SESSION, cust());
    expect(phase).toBe('PHASE 3');
    expect(blocks.some((b) => b.type === 'scoreCard')).toBe(true);
  });
});

describe('metrics are computed once and read everywhere', () => {
  it('paces a rolling week against seven typical days', () => {
    const m = buildMetrics(cust());
    expect(m.lastSevenDays).toBeGreaterThan(0);
    expect(m.pacedBaseline).toBeGreaterThan(0);
    // an exceptional week is stated as a multiple, not a runaway percentage
    expect(m.paceMultiple).toBeGreaterThan(2);
  });

  it('the briefing reads the same pace the health score does', () => {
    const m = buildMetrics(cust());
    const { trace } = respond('Morning briefing', INITIAL_SESSION, cust());
    expect(trace.result.briefing?.pacePct).toBe(m.pacePct);
    expect(trace.result.briefing?.spent).toBe(m.lastSevenDays);
  });
});

describe('the new answers render in Arabic', () => {
  const arabic = (blocks: Block[]) => JSON.stringify(blocks);

  it('alerts and the score card come back in Arabic', () => {
    const alerts = respond('تنبيهات الإنفاق', INITIAL_SESSION, cust());
    expect(alerts.trace.language).toBe('ar');
    expect(arabic(alerts.blocks)).toContain('فتح نزاع');

    const health = respond('كيف حالي ماليًا؟', INITIAL_SESSION, cust());
    expect(health.trace.language).toBe('ar');
    expect(health.blocks.some((b) => b.type === 'scoreCard')).toBe(true);
  });
});

describe('recurrence is inferred, so it expires', () => {
  it('drops a charge that has stopped billing', () => {
    const live = detectRecurring('2026-08-09').map((r) => r.merchantKey);
    expect(live).toContain('netflix');

    // Wind the clock on two months without touching the ledger: nothing has
    // billed since, so nothing should still be called a subscription.
    const later = detectRecurring('2026-10-25').map((r) => r.merchantKey);
    expect(later).not.toContain('netflix');
    expect(later).toHaveLength(0);
  });

  it('says what the detection is based on', () => {
    const subs = respond('Analyse my subscriptions', INITIAL_SESSION, cust()).blocks
      .find((b) => b.type === 'subscriptionList');
    if (!subs || subs.type !== 'subscriptionList') throw new Error('no subscription list');
    expect(subs.note).toContain('repeat at the same amount');
    expect(subs.note).toContain('drops off');
  });
});

describe('the briefing states facts, not forecasts', () => {
  it('reports the biggest charge it has actually seen', () => {
    const { trace } = respond('Morning briefing', INITIAL_SESSION, cust());
    const b = trace.result.briefing!;
    expect(b.biggest).toBeDefined();
    // it must be a charge that has already landed, not one predicted ahead
    expect(b.biggest!.date <= '2026-08-09').toBe(true);
  });

  it('makes no claim about what is due next', () => {
    const { blocks } = respond('Morning briefing', INITIAL_SESSION, cust());
    const flat = JSON.stringify(blocks);
    expect(flat).not.toContain('Coming up');
    expect(flat).not.toMatch(/due/i);
  });

  it('has no bills intent left to reach', () => {
    for (const q of ["What's due this week?", 'upcoming bills', 'what do I owe']) {
      expect(respond(q, INITIAL_SESSION, cust()).trace.intent).not.toBe('upcomingBills');
    }
  });
});

describe('subscriptions live inside spending', () => {
  it('is offered from the bills category rather than standing alone', () => {
    const { blocks } = respond('How much did I spend on bills this month?', INITIAL_SESSION, cust());
    const chips = blocks.find((b) => b.type === 'chips');
    expect(chips && chips.type === 'chips' && chips.chips).toContain('Analyse my subscriptions');
  });
});

describe('every insight can say itself in one specific line', () => {
  it('worth-a-look carries a merchant and a number, not a category label', () => {
    const { trace, blocks } = respond('Morning briefing', INITIAL_SESSION, cust());
    const look = trace.result.briefing?.worthALook;
    expect(look).toBeDefined();
    // the generic title is not what the row shows
    expect(look!.short).not.toBe(look!.title);
    expect(look!.short).toMatch(/\d/);

    const card = blocks.find((b) => b.type === 'briefingCard');
    if (!card || card.type !== 'briefingCard') throw new Error('no briefing card');
    const row = card.rows[2];
    expect(row.sub).toBe(look!.short);
    expect(row.value).toMatch(/AED/);
  });

  it('holds for every rule, not just the one that happens to surface', () => {
    for (const mk of ['2026-08', '2026-07', '2026-06']) {
      for (const insight of collectInsights(mk)) {
        expect(insight.short.length).toBeGreaterThan(0);
        expect(insight.short.length).toBeLessThan(70);
      }
    }
  });

  it('the briefing does not send people to subscriptions', () => {
    const { blocks } = respond('Morning briefing', INITIAL_SESSION, cust());
    const chips = blocks.find((b) => b.type === 'chips');
    expect(chips && chips.type === 'chips' && chips.chips).not.toContain('Analyse my subscriptions');
  });
});

describe('anything naming a merchant carries its mark', () => {
  it('the decomposition drivers do', () => {
    const { blocks } = respond('Why was July so expensive?', INITIAL_SESSION, cust());
    const ranking = blocks.find((b) => b.type === 'ranking');
    if (!ranking || ranking.type !== 'ranking') throw new Error('no drivers');
    expect(ranking.rows.every((r) => Boolean(r.merchantKey))).toBe(true);
  });

  it('so do the briefing and the subscription rows', () => {
    const subs = respond('Analyse my subscriptions', INITIAL_SESSION, cust()).blocks
      .find((b) => b.type === 'subscriptionList');
    if (!subs || subs.type !== 'subscriptionList') throw new Error('no subs');
    expect(subs.allRows.every((r) => Boolean(r.merchantKey))).toBe(true);
    expect(subs.findings.every((f) => f.items.every((i) => Boolean(i.merchantKey)))).toBe(true);
  });
});

describe('a finding has to say something the customer did not know', () => {
  it('the overlap states what dropping one is worth, not that it bills monthly', () => {
    const subs = respond('Analyse my subscriptions', INITIAL_SESSION, cust()).blocks
      .find((b) => b.type === 'subscriptionList');
    if (!subs || subs.type !== 'subscriptionList') throw new Error('no subs');
    const overlap = subs.findings[0];

    // "they bill you every month" is true of every subscription and so is worthless
    expect(overlap.detail).not.toMatch(/bill you every month/i);
    // it must carry the saving, and the annual figure is the one that lands
    expect(overlap.detail).toContain('AED 239.88');
  });

  it('prices the saving at the cheaper of the pair, not the pair', () => {
    const overlap = overlappingServices()[0];
    const cheapest = Math.min(...overlap.items.map((i) => i.amount));
    expect(cheapest).toBe(19.99);
    // 19.99 x 12 — dropping one keeps that, not the combined 41.98
    expect(Math.round(cheapest * 12 * 100) / 100).toBe(239.88);
  });
});

describe('spending patterns can be asked for, not only volunteered', () => {
  it('answers concentration even when it is below the alert threshold', () => {
    const { blocks, trace } = respond('Is my spending concentrated?', INITIAL_SESSION, cust());
    expect(trace.intent).toBe('patterns');
    expect(trace.entities.patternKind).toBe('concentration');
    const p = trace.result.pattern!;
    // 34.2% is under the 40% bar, so it is not volunteered — but it is a fact
    expect(p.notable).toBe(false);
    expect(p.merchants).toHaveLength(3);
    expect(JSON.stringify(blocks)).toContain('well spread');
  });

  it('reads payday timing from the last month that actually had a salary', () => {
    const { trace } = respond('When do I spend most?', INITIAL_SESSION, cust());
    const p = trace.result.pattern!;
    // August has no salary credit yet on the 9th, so July is the honest answer
    expect(p.monthKey).toBe('2026-07');
    expect(p.sharePct).toBeGreaterThan(0);
    expect(p.notable).toBe(false);
  });

  it('names what is creeping up, with the months behind it', () => {
    const { blocks, trace } = respond("What's creeping up?", INITIAL_SESSION, cust());
    const p = trace.result.pattern!;
    expect(p.kind).toBe('streak');
    expect(p.series).toHaveLength(3);
    expect(p.to).toBeGreaterThan(p.from!);
    expect(blocks.some((b) => b.type === 'chart')).toBe(true);
  });

  it('reuses the existing rules — the trigger is the measure plus a threshold', () => {
    for (const mk of ['2026-08', '2026-07', '2026-06', '2026-05']) {
      const measured = measureConcentration(mk);
      const fired = collectInsights(mk).some((x) => x.kind === 'concentration');
      // the rule fires exactly when the measurement clears 40% — never otherwise
      expect(fired).toBe(Boolean(measured && measured.sharePct >= 40));
    }
  });

  it('keeps each pattern within one text and one card', () => {
    for (const q of ['Is my spending concentrated?', 'When do I spend most?', "What's creeping up?"]) {
      const { blocks } = respond(q, INITIAL_SESSION, cust());
      expect(blocks.filter((b) => b.type === 'text' && b.tone !== 'muted').length).toBe(1);
      expect(blocks.filter((b) => CARDS.has(b.type)).length).toBe(1);
    }
  });
});
