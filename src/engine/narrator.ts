/* ==================================================================== *
 * narrator.ts — FORMATS ONLY. NEVER CALCULATES.
 *
 * HARD RULE, enforced by src/engine/__tests__/narrator.spec.ts:
 * this file must not perform arithmetic on any numeric field of a
 * ResultObject, an Offer or an Insight. No `+ - * /` on result values,
 * no `Math.*`, no re-derivation of totals, percentages or averages.
 *
 * If a number needs to exist, query.ts / crosssell.ts / insights.ts
 * computed it first. Everything here is: pick a template, substitute a
 * pre-computed value, choose a block. That is the whole job.
 *
 * This is the "the model narrates, the platform calculates" principle
 * expressed as a file boundary.
 *
 * ────────────────────────────────────────────────────────────────────
 * SIX DESIGN LAWS. These override every feature spec.
 *
 *  1. One answer, one idea. Per turn, at most: one text bubble, two
 *     cards, one chip row. More content goes behind a chip, never into
 *     the same message. `assertBlockBudget` below enforces this in dev.
 *  2. The verdict precedes the evidence. Every response opens with one
 *     sentence carrying the number and the conclusion. Cards support
 *     that sentence; they never replace it.
 *  3. Collapse by default. Lists over three items render three rows and
 *     "Show all N". Cards with more than four metrics show the two that
 *     matter, and a chip for the rest.
 *  4. One accent colour per message. Orange, or navy, or one semantic
 *     tint — never a stack of green, amber, blue and red.
 *  5. No emoji, anywhere. lucide-react only, strokeWidth 1.75, 16/20px.
 *  6. Chat is not a dashboard. Six metrics and three progress bars
 *     belong in Money Insights. Give the one number that answers the
 *     question and offer a deep link.
 * ──────────────────────────────────────────────────────────────────── */

import type {
  Block, CardMatch, CardMatchBlock, ChipsBlock, CtaKind, Customer, IdleCashCard, Insight, Interpretation,
  Language, MoveListBlock, Offer, OfferDecision, RankingBlock, ResultObject, SavingsPlan,
  SavingsPlanBlock, StatBlock, TxnListBlock,
} from '../types';
import { CUSTOMER, TODAY } from './customer';
import { buildMetrics } from './metrics';
import { collectInsights } from './insights';
import { money, num, pct, ratePct } from './format';
import { CATEGORY_LABELS, PERIOD_PHRASES, categoryLabel, t } from './strings';
import { MONTH_NAMES, formatDay, monthKey, monthLabel } from './time';

/* ------------------------------ label helpers ------------------------------ */

function localPeriod(res: ResultObject, lang: Language): string {
  const p = res.scope.period;
  if (p.kind === 'month') {
    const name = monthLabel(monthKey(p.from), lang);
    return p.partial ? `${name} ${t(lang, 'so_far')}` : name;
  }
  return PERIOD_PHRASES[lang][p.label] ?? p.label;
}

function localBaseline(label: string, lang: Language): string {
  if (label === '6-month average') return t(lang, 'chart_avg');
  const idx = MONTH_NAMES.en.indexOf(label);
  if (idx >= 0) return MONTH_NAMES[lang][idx];
  return PERIOD_PHRASES[lang][label] ?? label;
}

/** Ranking labels are Category values; fall back to the raw label if not. */
function safeCategoryLabel(lang: Language, label: string): string {
  const table = CATEGORY_LABELS[lang] as Record<string, string | undefined>;
  return table[label] ?? label;
}

function localCategory(res: ResultObject, lang: Language): string {
  return res.scope.category ? categoryLabel(lang, res.scope.category) : '';
}

/* ------------------------------ block helpers ------------------------------ */

const text = (s: string, tone: 'default' | 'muted' = 'default'): Block => ({ type: 'text', text: s, tone });
const chips = (list: string[]): ChipsBlock => ({ type: 'chips', chips: list });

function comparisonLine(res: ResultObject, lang: Language): string | undefined {
  const c = res.comparison;
  if (!c) return undefined;
  const params = {
    delta: pct(c.deltaAbsPct),
    baselineLabel: localBaseline(c.baselineLabel, lang),
    baselineValue: money(c.baselineValue, lang),
  };
  return t(lang, c.direction === 'up' ? 'cmp_up' : c.direction === 'down' ? 'cmp_down' : 'cmp_flat', params);
}

function statBlock(res: ResultObject, lang: Language, labelKey: 'stat_label' | 'stat_label_all'): StatBlock {
  const c = res.comparison;
  return {
    type: 'stat',
    amount: money(res.total, lang),
    label: t(lang, labelKey, { category: localCategory(res, lang), period: localPeriod(res, lang) }),
    comparisonLabel: c
      ? t(lang, c.direction === 'up' ? 'cmp_stat_up' : c.direction === 'down' ? 'cmp_stat_down' : 'cmp_stat_flat', {
        delta: pct(c.deltaAbsPct),
        baselineValue: money(c.baselineValue, lang),
        baselineLabel: localBaseline(c.baselineLabel, lang),
      })
      : undefined,
    comparisonDirection: c?.direction,
    comparisonDeltaLabel: c ? pct(c.deltaAbsPct) : undefined,
    footnote: res.scope.period.partial
      ? t(lang, 'partial_note', { from: formatDay(res.scope.period.from, lang), to: formatDay(res.scope.period.to, lang) })
      : undefined,
  };
}

function chartBlock(res: ResultObject, lang: Language): Block | null {
  if (!res.series || res.series.length < 2) return null;
  const focus = res.series.find((s) => s.focus);
  return {
    type: 'chart',
    bars: res.series.map((s) => ({ label: s.label, value: s.value, display: money(s.value, lang), focus: s.focus })),
    averageValue: res.comparison?.baselineValue,
    averageLabel: res.comparison ? localBaseline(res.comparison.baselineLabel, lang) : undefined,
    tooltip: focus ? money(focus.value, lang) : undefined,
  };
}

function txnListBlock(res: ResultObject, lang: Language): TxnListBlock | null {
  if (!res.rows || res.rows.length === 0) return null;
  return {
    type: 'txnList',
    rows: res.rows.map((r) => ({
      id: r.id,
      merchant: r.merchant,
      merchantKey: r.merchantKey,
      // ⁦…⁩ isolates the card number so it stays **1234 in RTL
      sub: `${formatDay(r.date, lang)} · ⁦**${r.cardLast4}⁩`,
      amount: money(r.amount, lang),
    })),
    moreLabel: res.rowsTotal && res.rowsTotal > res.rows.length
      ? t(lang, 'txn_more', { count: num(res.rowsTotal) })
      : undefined,
    moreCount: res.rowsTotal,
  };
}

function rankingBlock(res: ResultObject, lang: Language, limit = 5): RankingBlock | null {
  if (!res.ranking || res.ranking.length === 0) return null;
  return {
    type: 'ranking',
    rows: res.ranking.slice(0, limit).map((r) => ({
      label: safeCategoryLabel(lang, r.label),
      value: money(r.value, lang),
      sharePct: r.sharePct,
      count: num(r.count),
      merchantKey: r.merchantKey,
    })),
  };
}

function offerBlock(decision: OfferDecision, lang: Language): Block | null {
  const offer = decision.offer;
  if (!offer) return null;
  return {
    type: 'offer',
    offer,
    body: renderOfferBody(offer, lang),
    amountLabel: money(offer.amount, lang),
    badge: offer.badge,
    primaryCta: offer.primaryCta,
    dismissCta: t(lang, 'offer_dismiss'),
  };
}

export function renderOfferBody(offer: Offer, lang: Language): string {
  const template = t(lang, `offer_${offer.archetype}`);
  const filled = template === `offer_${offer.archetype}` ? offer.body : template;
  return filled.replace(/\{\{?(\w+)\}?\}/g, (_, k: string) => offer.tokens[k] ?? `{${k}}`);
}

function insightListBlock(insights: Insight[]): Block {
  return {
    type: 'insightList',
    items: insights.map((x) => ({ id: x.id, title: x.title, body: x.body, icon: x.kind })),
  };
}

function cardMatchBlock(match: CardMatch, lang: Language): CardMatchBlock {
  const best = match.best;
  const focus = match.focusCategory ? categoryLabel(lang, match.focusCategory) : '';

  return {
    type: 'cardMatch',
    headline: match.focusCategory
      ? t(lang, 'card_headline_focus', { category: focus })
      : t(lang, 'card_headline_all'),
    subhead: match.focusCategory
      ? t(lang, 'card_sub_focus', { amount: money(best.focusAnnual ?? 0, lang), category: focus })
      : t(lang, 'card_sub_all', { amount: money(best.netAnnual, lang) }),
    best: {
      cardId: best.cardId,
      name: best.name,
      tagline: best.tagline,
      gradient: best.gradient,
      ink: best.ink,
      // With a category in focus, the face leads with that category's number
      // and the whole-wallet figure moves to the supporting line.
      netAnnualLabel: match.focusCategory
        ? money(best.focusAnnual ?? 0, lang)
        : money(best.netAnnual, lang),
      rewardsAnnualLabel: match.focusCategory
        ? t(lang, 'card_all_wallet', { amount: money(best.netAnnual, lang) })
        : t(lang, 'card_rewards', { amount: money(best.rewardsAnnual, lang) }),
      feeLabel: best.feeAnnual > 0
        ? t(lang, 'card_fee', { amount: money(best.feeAnnual, lang) })
        : t(lang, 'card_fee_free'),
      // Always stated. "No badge" is not an answer to "do I have this card?"
      heldLabel: best.held ? t(lang, 'save_owned_badge') : t(lang, 'save_new_badge'),
      held: best.held,
    },
    earnLines: best.lines.map((l) => ({
      label: safeCategoryLabel(lang, l.label),
      rate: pct(l.ratePct),
      spend: money(l.spend, lang),
      earned: money(l.earned, lang),
      capped: l.capped,
    })),
    perks: best.perks,
    compare: match.ranked.slice(1).map((v) => ({
      name: v.name,
      netAnnualLabel: money(match.focusCategory ? v.focusAnnual ?? 0 : v.netAnnual, lang),
      deltaLabel: money(v.deltaVsBest, lang),
      held: v.held,
    })),
    excluded: match.excluded.map((e) => ({ name: e.name, reason: e.reason })),
    footnote: t(lang, 'card_footnote', {
      spend: money(match.eligibleSpend, lang),
      months: num(match.months),
      window: match.windowLabel,
    }),
    cta: best.held ? t(lang, 'cta_make_default') : t(lang, 'cta_apply'),
    ctaKind: (best.held ? 'activate' : 'apply') as CtaKind,
    ctaDone: best.held ? t(lang, 'cta_defaulted') : t(lang, 'cta_applied'),
  };
}

function idleCashCard(idle: SavingsPlan['idleCash'], lang: Language): IdleCashCard {
  return {
    head: t(lang, 'save_idle_head'),
    totalLabel: t(lang, 'save_idle_total', { amount: money(idle.totalInterestAnnual, lang) }),
    productName: idle.productName,
    gradient: idle.gradient,
    ink: idle.ink,
    rateLabel: ratePct(idle.ratePct),
    rateNote: idle.salaryTransferVerified
      ? t(lang, 'save_rate_verified', {
        rate: ratePct(idle.ratePct),
        rateAlt: ratePct(idle.rateAltPct),
        salary: money(idle.salaryMonthly, lang),
        months: num(idle.salaryCreditCount),
        amount: money(idle.rateAdvantageAnnual, lang),
      })
      : t(lang, 'save_rate_unverified', {
        rate: ratePct(idle.ratePct),
        rateAlt: ratePct(idle.rateAltPct),
        amount: money(idle.rateAdvantageAnnual, lang),
      }),
    heldLabel: idle.alreadyHeld ? t(lang, 'save_owned_badge') : t(lang, 'save_new_badge'),
    lines: [
      {
        label: t(lang, 'save_idle_balance', {
          amount: money(idle.idleNow, lang),
          account: idle.accounts.find((a) => a.role === 'idle')?.name ?? '',
        }),
        earns: t(lang, 'save_earns', { amount: money(idle.idleNowInterestAnnual, lang) }),
      },
      {
        label: t(lang, 'save_idle_surplus', {
          amount: money(idle.monthlySurplus, lang),
          months: num(idle.surplusMonths),
        }),
        earns: t(lang, 'save_earns', { amount: money(idle.surplusInterestAnnual, lang) }),
      },
    ],
    floatNote: t(lang, 'save_idle_float_note', { amount: money(idle.float, lang) }),
    // Holding the account means the action is moving money; not holding it
    // means opening one. Never ask someone to apply for what they already have.
    cta: idle.alreadyHeld ? t(lang, 'cta_move_money') : t(lang, 'cta_open_account'),
    ctaKind: idle.alreadyHeld ? 'move' : 'apply',
    ctaDone: idle.alreadyHeld ? t(lang, 'cta_moved') : t(lang, 'cta_opened'),
  };
}

function moveListBlock(plan: SavingsPlan, lang: Language): MoveListBlock {
  return {
    type: 'moveList',
    head: t(lang, 'moves_head'),
    moves: plan.topMoves.map((m, idx) => ({
      rank: num(idx + 1),
      action: m.kind === 'card'
        ? t(lang, 'move_card', { category: m.action, product: m.productShortName })
        : t(lang, 'move_deposit', { product: m.productShortName }),
      detail: m.kind === 'card'
        ? t(lang, 'move_detail_card', {
          spend: money(m.baseAnnual, lang),
          category: m.action.toLowerCase(),
          current: money(m.currentAnnual, lang),
        })
        : t(lang, 'move_detail_deposit', {
          amount: money(m.baseAnnual, lang),
          rate: ratePct(plan.idleCash.ratePct),
        }),
      amount: t(lang, 'move_amount', { amount: money(m.amountAnnual, lang) }),
      productShortName: m.productShortName,
      gradient: m.gradient,
      ink: m.ink,
      ownedLabel: m.alreadyHeld ? t(lang, 'move_owned') : t(lang, 'move_new'),
      owned: m.alreadyHeld,
      cta: m.alreadyHeld
        ? t(lang, m.kind === 'deposit' ? 'cta_move_money' : 'cta_make_default')
        : t(lang, m.kind === 'deposit' ? 'cta_open_account' : 'cta_apply'),
      ctaKind: (m.alreadyHeld ? (m.kind === 'deposit' ? 'move' : 'activate') : 'apply') as CtaKind,
      ctaDone: m.alreadyHeld
        ? t(lang, m.kind === 'deposit' ? 'cta_moved' : 'cta_defaulted')
        : t(lang, 'cta_applied'),
    })),
    note: plan.topMovesOwned > 0
      ? t(lang, 'moves_note_owned', { count: num(plan.topMovesOwned) })
      : t(lang, 'moves_note_none'),
  };
}

function savingsPlanBlock(plan: SavingsPlan, lang: Language): SavingsPlanBlock {
  return {
    type: 'savingsPlan',
    heroAmount: money(plan.totalOpportunityAnnual, lang),
    heroCaption: t(lang, 'save_hero_caption'),
    heroSub: t(lang, 'save_hero_sub', { amount: money(plan.currentEarnAnnual, lang) }),
    heroSplit: [
      { label: t(lang, 'save_hero_split_spend'), amount: money(plan.netUpliftAnnual, lang) },
      { label: t(lang, 'save_hero_split_keep'), amount: money(plan.idleCash.totalInterestAnnual, lang) },
    ],
    routesHead: t(lang, 'save_routes_head'),
    routes: plan.routes.map((r) => ({
      category: categoryLabel(lang, r.category),
      spendLabel: money(r.spendAnnual, lang),
      cardShortName: r.cardShortName,
      rateLabel: pct(r.ratePct),
      upliftLabel: t(lang, 'save_route_uplift', { amount: money(r.upliftAnnual, lang) }),
      gradient: r.gradient,
      ink: r.ink,
      held: r.alreadyHeld,
    })),
    stepsHead: t(lang, 'save_steps_head'),
    steps: plan.steps.map((st) => ({
      name: st.name,
      shortName: st.shortName,
      gradient: st.gradient,
      ink: st.ink,
      coversLabel: st.categories.map((c) => categoryLabel(lang, c)).join(' · '),
      netLabel: t(lang, 'save_step_net', { amount: money(st.netUpliftAnnual, lang) }),
      feeLabel: st.annualFee > 0
        ? t(lang, 'save_step_fee', { amount: money(st.annualFee, lang) })
        : t(lang, 'save_step_free'),
      held: st.alreadyHeld,
      heldLabel: st.alreadyHeld ? t(lang, 'save_owned_badge') : t(lang, 'save_new_badge'),
      cta: st.alreadyHeld ? t(lang, 'cta_make_default') : t(lang, 'cta_apply'),
      ctaKind: (st.alreadyHeld ? 'activate' : 'apply') as CtaKind,
      ctaDone: st.alreadyHeld ? t(lang, 'cta_defaulted') : t(lang, 'cta_applied'),
    })),
    ownedHead: t(lang, 'save_owned_head'),
    newHead: t(lang, 'save_new_head'),
    unavailable: plan.unavailable,
    driftHead: plan.drift.length > 0 ? t(lang, 'save_drift_head') : undefined,
    drift: plan.drift.map((d) => ({
      label: t(lang, 'save_drift_row', {
        category: categoryLabel(lang, d.category),
        period: monthLabelFor(plan.driftPeriodLabel, lang),
      }),
      amountLabel: money(d.excess, lang),
      note: t(lang, 'save_drift_note', {
        amount: money(d.excess, lang),
        baseline: money(d.baseline, lang),
      }),
    })),
    driftTotalLabel: plan.drift.length > 0
      ? t(lang, 'save_drift_total', {
        amount: money(plan.driftTotal, lang),
        period: monthLabelFor(plan.driftPeriodLabel, lang),
      })
      : undefined,
    idle: idleCashCard(plan.idleCash, lang),
    footnote: t(lang, 'save_footnote', {
      months: num(plan.months),
      window: plan.windowLabel,
    }),
  };
}

/** The plan carries English month names; swap for the reply language. */
function monthLabelFor(englishMonth: string, lang: Language): string {
  const idx = MONTH_NAMES.en.indexOf(englishMonth);
  return idx >= 0 ? MONTH_NAMES[lang][idx] : englishMonth;
}

function inheritedNote(i: Interpretation, res: ResultObject, lang: Language): Block | null {
  if (!i.inherited.includes('category') && !i.inherited.includes('merchant')) return null;
  const scope = res.scope.merchant ?? localCategory(res, lang);
  if (!scope) return null;
  return text(t(lang, 'inherited_note', { scope }), 'muted');
}

/* ----------------------------- opening brief ----------------------------- */

/**
 * The two lines the chat opens with, before it asks the customer anything.
 * Same numbers as the full briefing, read from metrics.ts — this only picks
 * the template and formats.
 */
export function openingBrief(customer: Customer, lang: Language): {
  headline: string;
  detail?: string;
  spark: { label: string; value: number }[];
} {
  const m = buildMetrics(customer);
  const pace = m.paceMultiple !== undefined
    ? t(lang, 'pace_multiple', { multiple: `${num(m.paceMultiple)}x` })
    : t(lang, m.paceDirection === 'level' ? 'pace_level' : m.paceDirection === 'ahead' ? 'pace_ahead' : 'pace_behind',
      { delta: pct(m.pacePct) });

  return {
    headline: t(lang, 'brief_strip', { amount: money(m.lastSevenDays, lang), pace }),
    detail: collectInsights(monthKey(TODAY))[0]?.short,
    // Seven days of shape. The component decides the pixels; the numbers
    // are the same ones behind the sentence.
    spark: m.weekSeries.map((d) => ({ label: formatDay(d.label, lang), value: d.value })),
  };
}

/* ------------------------------ block budget ------------------------------ */

const CARD_BLOCKS = new Set([
  'stat', 'chart', 'txnList', 'merchant', 'ranking', 'insightList', 'offer',
  'cardMatch', 'savingsPlan', 'idleCash', 'moveList', 'accountList',
  'briefingCard', 'billList', 'alertList', 'subscriptionList', 'scoreCard', 'personalityCard',
]);

export const BLOCK_BUDGET = { text: 1, cards: 2, chips: 1 } as const;

/**
 * Law 1, enforced. A turn that wants a third card wants two turns, or a
 * chip. Dev-only: this warns loudly rather than throwing, so a demo never
 * dies on a layout rule.
 */
export function assertBlockBudget(intent: string, blocks: Block[]): void {
  if (!import.meta.env?.DEV) return;
  const text = blocks.filter((b) => b.type === 'text' && b.tone !== 'muted').length;
  const cards = blocks.filter((b) => CARD_BLOCKS.has(b.type)).length;
  const chips = blocks.filter((b) => b.type === 'chips').length;
  if (text > BLOCK_BUDGET.text || cards > BLOCK_BUDGET.cards || chips > BLOCK_BUDGET.chips) {
    // eslint-disable-next-line no-console
    console.warn(
      `[design law 1] "${intent}" renders ${text} text / ${cards} cards / ${chips} chip rows `
      + `(budget ${BLOCK_BUDGET.text}/${BLOCK_BUDGET.cards}/${BLOCK_BUDGET.chips}). `
      + `Move something behind a chip.`,
      blocks.map((b) => b.type),
    );
  }
}

/* --------------------------------- narrate --------------------------------- */

export function narrate(
  i: Interpretation,
  res: ResultObject,
  decision: OfferDecision,
  followUps: string[] = [],
): Block[] {
  const lang = res.language;
  const period = localPeriod(res, lang);
  const out: Block[] = [];
  const push = (b: Block | null) => { if (b) out.push(b); };

  switch (res.intent) {
    case 'categorySpend': {
      push(text(t(lang, 'lead_category', {
        amount: money(res.total, lang),
        category: localCategory(res, lang),
        period,
        count: num(res.count),
      })));
      push(inheritedNote(i, res, lang));
      const line = comparisonLine(res, lang);
      if (line) push(text(line, 'muted'));
      push(statBlock(res, lang, 'stat_label'));
      push(txnListBlock(res, lang));
      push(offerBlock(decision, lang));
      break;
    }

    case 'merchantSpend': {
      if (res.count === 0) {
        push(text(t(lang, 'lead_merchant_none', { merchant: res.scope.merchant ?? '', period })));
        break;
      }
      push(text(t(lang, 'lead_merchant', {
        merchant: res.scope.merchant ?? '', count: num(res.count), period, amount: money(res.total, lang),
      })));
      push(inheritedNote(i, res, lang));
      if (res.merchantSummary) {
        push({
          type: 'merchant',
          name: res.merchantSummary.name,
          merchantKey: res.merchantSummary.merchantKey,
          stats: [
            { label: t(lang, 'm_total'), value: money(res.merchantSummary.total, lang) },
            { label: t(lang, 'm_visits'), value: num(res.merchantSummary.visits) },
            { label: t(lang, 'm_average'), value: money(res.merchantSummary.average, lang) },
          ],
          lastVisit: `${t(lang, 'm_last')} · ${formatDay(res.merchantSummary.lastVisit, lang)}`,
        });
      }
      push(txnListBlock(res, lang));
      push(offerBlock(decision, lang));
      break;
    }

    case 'listTransactions': {
      const scope = res.scope.merchant ?? localCategory(res, lang);
      if (res.count === 0) {
        push(text(t(lang, 'lead_list_txns_none', { period })));
      } else {
        push(text(t(lang, 'lead_list_txns', {
          count: num(res.count), period, scope: scope || t(lang, 'scope_all'),
        })));
      }
      push(inheritedNote(i, res, lang));
      push(txnListBlock(res, lang));
      push({ type: 'deepLink', label: t(lang, 'deeplink') });
      break;
    }

    case 'topRanking': {
      const top = res.ranking?.[0];
      if (i.entities.variant === 'merchants' && top) {
        push(text(t(lang, 'lead_ranking_merchants', {
          scope: localCategory(res, lang) || t(lang, 'scope_all'),
          period,
          merchant: top.label,
          amount: money(top.value, lang),
          share: pct(top.sharePct),
        })));
        push(inheritedNote(i, res, lang));
        push(rankingBlock(res, lang, 6));
        push(txnListBlock(res, lang));
        push(offerBlock(decision, lang));
        break;
      }
      if (i.entities.variant === 'ranking' && top) {
        push(text(t(lang, 'lead_ranking', {
          period,
          category: safeCategoryLabel(lang, top.label),
          amount: money(top.value, lang),
          share: pct(top.sharePct),
        })));
      } else {
        push(text(t(lang, 'lead_breakdown', { amount: money(res.total, lang), period, count: num(res.count) })));
      }
      push(statBlock(res, lang, 'stat_label_all'));
      push(chartBlock(res, lang));
      push(text(t(lang, 'ranking_head'), 'muted'));
      push(rankingBlock(res, lang));
      push(offerBlock(decision, lang));
      break;
    }

    case 'timeWindowSpend': {
      const key = res.scope.period.kind === 'weekend' ? 'lead_weekend' : 'lead_window';
      push(text(t(lang, key, { amount: money(res.total, lang), period, count: num(res.count) })));
      const line = comparisonLine(res, lang);
      if (line) push(text(line, 'muted'));
      push(statBlock(res, lang, 'stat_label_all'));
      push(chartBlock(res, lang));
      push(rankingBlock(res, lang, 4));
      push(offerBlock(decision, lang));
      break;
    }

    case 'amountFilter': {
      const threshold = res.scope.amountMin !== undefined ? money(res.scope.amountMin, lang) : money(res.scope.amountMax ?? 0, lang);
      if (res.count === 0) {
        push(text(t(lang, 'lead_amount_filter_none', { period, threshold })));
      } else {
        push(text(t(lang, 'lead_amount_filter', {
          count: num(res.count), period, threshold, amount: money(res.total, lang),
        })));
      }
      push(txnListBlock(res, lang));
      push({ type: 'deepLink', label: t(lang, 'deeplink') });
      break;
    }

    case 'frequency': {
      if (res.scope.merchant) {
        push(text(t(lang, 'lead_frequency', {
          merchant: res.scope.merchant, count: num(res.count), period, amount: money(res.total, lang),
        })));
      } else {
        push(text(t(lang, 'lead_frequency_category', {
          count: num(res.count), category: localCategory(res, lang), period, amount: money(res.total, lang),
        })));
      }
      if (res.merchantSummary) {
        push({
          type: 'merchant',
          name: res.merchantSummary.name,
          merchantKey: res.merchantSummary.merchantKey,
          stats: [
            { label: t(lang, 'm_visits'), value: num(res.merchantSummary.visits) },
            { label: t(lang, 'm_total'), value: money(res.merchantSummary.total, lang) },
            { label: t(lang, 'm_average'), value: money(res.merchantSummary.average, lang) },
          ],
          lastVisit: `${t(lang, 'm_last')} · ${formatDay(res.merchantSummary.lastVisit, lang)}`,
        });
      }
      push(txnListBlock(res, lang));
      push(offerBlock(decision, lang));
      break;
    }

    case 'periodComparison': {
      const c = res.comparison!;
      push(text(t(lang, 'lead_compare', {
        period, amount: money(res.total, lang),
        baselinePeriod: localBaseline(c.baselineLabel, lang),
        baselineValue: money(c.baselineValue, lang),
      })));
      const line = comparisonLine(res, lang);
      if (line) push(text(line, 'muted'));
      push(chartBlock(res, lang));
      push(rankingBlock(res, lang, 4));
      push(offerBlock(decision, lang));
      break;
    }

    case 'decomposition': {
      push(text(t(lang, 'lead_decomposition', {
        category: localCategory(res, lang), period, amount: money(res.total, lang),
      })));
      push(inheritedNote(i, res, lang));
      const line = comparisonLine(res, lang);
      if (line) push(text(line, 'muted'));
      push(chartBlock(res, lang));
      push(text(t(lang, 'drivers_head'), 'muted'));
      if (res.drivers) {
        push({
          type: 'ranking',
          rows: res.drivers.map((d) => ({
            label: d.label,
            value: money(d.value, lang),
            sharePct: d.sharePct,
            count: pct(d.sharePct),
            merchantKey: d.merchantKey,
          })),
        });
      }
      if (res.counterfactual) {
        const key = res.counterfactual.verdict === 'closeToNormal' ? 'counterfactual_close'
          : res.counterfactual.verdict === 'stillHigh' ? 'counterfactual_high' : 'counterfactual_low';
        push(text(t(lang, key, {
          period,
          amount: money(res.counterfactual.withoutDrivers, lang),
          baseline: money(res.counterfactual.baselineValue, lang),
        })));
      }
      push(offerBlock(decision, lang));
      break;
    }

    case 'discover': {
      push(text(t(lang, 'lead_discover', { period })));
      if (res.insights) push(insightListBlock(res.insights));
      push(offerBlock(decision, lang));
      break;
    }

    case 'anomaly': {
      push(text(t(lang, 'lead_anomaly', { period })));
      if (res.insights) push(insightListBlock(res.insights));
      push(txnListBlock(res, lang));
      break;
    }

    case 'balance': {
      const b = res.balances!;
      push(text(t(lang, 'lead_balance', { count: num(b.accounts.length), amount: money(b.totalAvailable, lang) })));
      push({
        type: 'ranking',
        rows: b.accounts.map((a) => ({
          label: a.name,
          value: money(a.availableBalance, lang),
          sharePct: 100,
          count: `•••• ${a.number.slice(-4)}`,
        })),
      });
      break;
    }

    case 'saveMoney': {
      const plan = res.savingsPlan!;
      const full = i.entities.variant === 'breakdown';

      if (full) {
        push(text(t(lang, 'lead_save', {
          months: num(plan.months),
          amount: money(plan.netUpliftAnnual, lang),
        })));
        push(savingsPlanBlock(plan, lang));
        break;
      }

      // Crisp by default: the number, the three moves, one honest caveat.
      push(text(t(lang, 'lead_save_short', { amount: money(plan.totalOpportunityAnnual, lang) })));
      push({
        type: 'stat',
        amount: money(plan.totalOpportunityAnnual, lang),
        label: t(lang, 'save_hero_caption'),
        comparisonLabel: t(lang, 'save_hero_sub', { amount: money(plan.currentEarnAnnual, lang) }),
        comparisonDirection: 'up',
      });
      push(moveListBlock(plan, lang));
      break;
    }

    case 'growSavings': {
      const idle = res.idleCash!;
      push(text(t(lang, 'lead_grow', { idle: money(idle.idleNow, lang) })));
      push({
        type: 'stat',
        amount: money(idle.totalInterestAnnual, lang),
        label: t(lang, 'grow_stat_label'),
        comparisonLabel: t(lang, 'save_idle_total', { amount: money(idle.totalInterestAnnual, lang) }),
        comparisonDirection: 'up',
      });
      push({ type: 'idleCash', ...idleCashCard(idle, lang) });
      push({
        type: 'accountList',
        head: t(lang, 'grow_accounts_head'),
        rows: idle.accounts.map((a) => ({
          name: a.name,
          amount: money(a.balance, lang),
          status: a.role === 'idle'
            ? t(lang, 'idle_role_idle')
            : a.role === 'earning' ? t(lang, 'idle_role_earning') : t(lang, 'idle_role_float'),
          tone: a.role === 'idle' ? 'warn' : a.role === 'earning' ? 'good' : 'neutral',
        })),
      });
      break;
    }

    case 'cardAdvice': {
      const match = res.cardMatch!;
      const best = match.best;
      push(text(t(lang, match.focusCategory ? 'lead_card_focus' : 'lead_card_all', {
        card: best.name,
        category: match.focusCategory ? categoryLabel(lang, match.focusCategory) : '',
        amount: money(match.focusCategory ? best.focusAnnual ?? 0 : best.netAnnual, lang),
        advantage: money(match.advantage, lang),
      })));
      if (best.held) push(text(t(lang, 'lead_card_held'), 'muted'));
      push(cardMatchBlock(match, lang));
      break;
    }

    case 'briefing': {
      const b = res.briefing!;
      const pace = b.paceMultiple !== undefined
        ? t(lang, 'pace_multiple', { multiple: `${num(b.paceMultiple)}x` })
        : t(lang, b.paceDirection === 'level' ? 'pace_level' : b.paceDirection === 'ahead' ? 'pace_ahead' : 'pace_behind',
          { delta: pct(b.pacePct) });
      push(text(t(lang, b.cadence === 'week' ? 'lead_briefing_week' : 'lead_briefing_day', {
        amount: money(b.spent, lang),
        period: b.periodLabel,
        pace,
      })));
      push({
        type: 'briefingCard',
        rows: [
          { label: t(lang, 'brief_row_spent'), value: money(b.spent, lang) },
          {
            label: t(lang, 'brief_row_biggest'),
            value: b.biggest ? money(b.biggest.amount, lang) : '—',
            sub: b.biggest ? `${b.biggest.merchant} · ${formatDay(b.biggest.date, lang)}` : undefined,
          },
          {
            label: t(lang, 'brief_row_look'),
            // The specific line, with its number — a title alone tells the
            // customer nothing they can act on.
            value: b.worthALook?.amount !== undefined ? money(b.worthALook.amount, lang) : '',
            sub: b.worthALook ? b.worthALook.short : t(lang, 'brief_none'),
          },
        ],
      });
      break;
    }

    case 'spendingAlerts': {
      const alerts = res.insights ?? [];
      if (alerts.length === 0) {
        push(text(t(lang, 'lead_alerts_none')));
        break;
      }
      push(text(alerts.length === 1
        ? t(lang, 'lead_alerts_one')
        : t(lang, 'lead_alerts', { count: num(alerts.length) })));
      push({
        type: 'alertList',
        rows: alerts.slice(0, 3).map((x) => ({
          id: x.id,
          icon: x.kind,
          title: x.title,
          sub: x.body,
          value: x.amount !== undefined ? money(x.amount, lang) : undefined,
          actions: [t(lang, 'alert_investigate'), t(lang, 'alert_dispute')],
        })),
      });
      break;
    }

    case 'subscriptions': {
      const v = res.subscriptionsView!;
      push(text(t(lang, v.findings.length > 0 ? 'lead_subs' : 'lead_subs_clean', {
        amount: money(v.monthlyTotal, lang), count: num(v.count),
      })));
      push({
        type: 'subscriptionList',
        findings: v.findings.map((f) => ({
          id: f.id,
          title: f.kind === 'overlap'
            ? t(lang, 'subs_overlap_title', { service: f.service ?? '' })
            : t(lang, 'subs_rise_title', { merchant: f.items[0]?.merchant ?? '' }),
          detail: f.kind === 'overlap'
            ? t(lang, 'subs_overlap_detail', { saving: money(f.savingAnnual ?? 0, lang) })
            : t(lang, 'subs_rise_since', { delta: pct(f.increasePct ?? 0) }),
          value: money(f.monthlyAmount, lang),
          wasValue: f.previousAmount !== undefined ? money(f.previousAmount, lang) : undefined,
          items: f.items.map((x) => ({
            id: x.merchantKey, merchantKey: x.merchantKey, title: x.merchant, value: money(x.amount, lang),
          })),
          // Only what a bank can genuinely do. Cancelling Netflix is not one
          // of those things, and offering it would be a lie with a button on it.
          actions: [f.kind === 'priceRise' ? t(lang, 'subs_alert') : t(lang, 'subs_see_payments')],
        })),
        allRows: v.all.map((x) => ({
          id: x.merchantKey,
          merchantKey: x.merchantKey,
          title: x.merchant,
          // The rise is stated where the subscription lives, once.
          sub: x.increasePct !== undefined
            ? t(lang, 'subs_rise_row', {
              delta: pct(x.increasePct),
              previous: money(x.previousAmount ?? 0, lang),
            })
            : undefined,
          value: money(x.amount, lang),
        })),
        moreLabel: t(lang, 'show_all', { count: num(v.count) }),
        note: t(lang, 'subs_note'),
      });
      break;
    }

    case 'patterns': {
      const p = res.pattern;
      if (!p) { push(text(t(lang, 'lead_streak_none'))); break; }

      if (p.kind === 'concentration') {
        const names = (p.merchants ?? []).map((x) => x.merchant).join(', ');
        push(text(t(lang, p.notable ? 'lead_conc_notable' : 'lead_conc_spread', {
          merchants: names, share: pct(p.sharePct ?? 0), period: monthLabelFor(p.monthLabel, lang),
        })));
        push(rankingBlock(res, lang, 3));
      } else if (p.kind === 'timing') {
        push(text(t(lang, p.notable ? 'lead_timing_notable' : 'lead_timing_even', {
          share: pct(p.sharePct ?? 0),
          period: monthLabelFor(p.monthLabel, lang),
          days: num(p.windowDays ?? 0),
        })));
        push({
          type: 'stat',
          amount: money(p.nearTotal ?? 0, lang),
          label: t(lang, 'stat_label_all', { period: monthLabelFor(p.monthLabel, lang) }),
          comparisonLabel: pct(p.sharePct ?? 0),
          comparisonDirection: 'flat',
        });
      } else {
        push(text(t(lang, 'lead_streak', {
          category: safeCategoryLabel(lang, p.category ?? ''),
          months: num(3),
          from: money(p.from ?? 0, lang),
          to: money(p.to ?? 0, lang),
        })));
        push(chartBlock(res, lang));
      }
      break;
    }

    case 'healthScore': {
      const h = res.health!;
      push(text(t(lang, 'lead_health', { headline: h.headline, score: num(h.score) })));
      push({
        type: 'scoreCard',
        score: h.score,
        scoreLabel: num(h.score),
        headline: h.headline,
        best: { label: h.best.label, detail: h.best.detail },
        worst: { label: h.worst.label, detail: h.worst.detail },
      });
      break;
    }

    case 'personality': {
      const p = res.personality!;
      push(text(t(lang, 'lead_personality', { archetype: p.archetype })));
      push({
        type: 'personalityCard',
        archetype: p.archetype,
        summary: p.summary,
        bars: [
          { label: p.strongest.label, score: p.strongest.score },
          { label: p.weakest.label, score: p.weakest.score },
        ],
        streak: p.streak,
      });
      break;
    }

    case 'greeting': {
      push(text(t(lang, 'lead_greeting', { name: CUSTOMER.firstName })));
      break;
    }

    case 'outOfScope': {
      push(text(t(lang, 'out_of_scope')));
      push(text(t(lang, 'out_of_scope_adjacent', { amount: money(res.total, lang) }), 'muted'));
      break;
    }

    case 'complaint': {
      push(text(t(lang, 'complaint')));
      push(text(t(lang, 'complaint_next')));
      push(txnListBlock(res, lang));
      break;
    }

    case 'clarify': {
      push(text(t(lang, 'clarify')));
      push(chips(clarifyOptions(res, lang)));
      break;
    }

    default: {
      push(text(t(lang, 'unknown')));
    }
  }

  // Clarify offers its own two disambiguation options; it is not a follow-up turn.
  if (followUps.length > 0 && res.intent !== 'clarify') out.push(chips(followUps));

  return out;
}

function clarifyOptions(res: ResultObject, lang: Language): string[] {
  if (res.scope.merchant) {
    return [`Show my ${res.scope.merchant} orders`, `How many times did I visit ${res.scope.merchant}?`];
  }
  if (res.scope.category) {
    const c = categoryLabel(lang, res.scope.category);
    return [`How much did I spend on ${c} this month?`, `Show my ${c} transactions`];
  }
  return [t(lang, 'chip_where'), t(lang, 'chip_interesting')];
}

/* ------------------------- seeded (tap-through) turn ------------------------- */

/** The assistant's opening turn when the customer taps the Money insights card. */
export function narrateSeed(insight: Insight, res: ResultObject, lang: Language): Block[] {
  const c = res.comparison;
  return [
    text(t(lang, 'lead_insight_seed', {
      category: localCategory(res, lang),
      period: localPeriod(res, lang),
      amount: money(res.total, lang),
      delta: c ? pct(c.deltaAbsPct) : '',
      baseline: c ? money(c.baselineValue, lang) : '',
    })),
    statBlock(res, lang, 'stat_label'),
    chartBlock(res, lang) ?? text(insight.body, 'muted'),
    chips([t(lang, 'chip_why'), t(lang, 'chip_merchants')]),
  ];
}
