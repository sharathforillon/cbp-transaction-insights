/* ------------------------------------------------------------------ *
 * index.ts — the turn orchestrator.
 *
 *   interpret → runQuery → decideOffer → narrate → buildTrace
 *
 * One pass, no branching outside the services. The session is threaded
 * through so suppression rules (consecutive turns, dismissals, the
 * complaint lock) have somewhere to live.
 * ------------------------------------------------------------------ */

import type {
  Block, Customer, Interpretation, OfferDecision, ResultObject, RoadmapPhase, SessionState, Trace,
} from '../types';
import { ROADMAP_PHASE } from '../types';
import { t } from './strings';
import { interpret } from './nlu';
import { runQuery, categorySpend, unknown as unknownResult } from './query';
import { decideOffer } from './crosssell';
import { assertBlockBudget, narrate, narrateSeed } from './narrator';
import { OFFER_COOLDOWN_TURNS, planFollowUps } from './followups';
import { buildTrace, startTimer } from './trace';
import { collectInsights } from './insights';
import { monthPeriod } from './time';

export interface TurnResult {
  blocks: Block[];
  trace: Trace;
  session: SessionState;
  /** set when the answer is beyond the MVP, so the UI can label it */
  phase?: RoadmapPhase;
}

const MAX_CHIPS_PER_TURN = 3;

export const INITIAL_SESSION: SessionState = {
  lastScope: {},
  askedQuestions: [],
  recentChips: [],
  lastLanguage: 'en',
  offersShown: 0,
  offerOnLastTurn: false,
  dismissedCategories: [],
  complaintLock: false,
  surfaced: [],
};

/** The honest answer when a roadmap capability is switched off. */
function deferToPhaseOne(
  utterance: string,
  interpretation: Interpretation,
  session: SessionState,
  phase: RoadmapPhase,
  timer: ReturnType<typeof startTimer>,
): TurnResult {
  const lang = interpretation.language;
  const blocks: Block[] = [
    { type: 'text', text: t(lang, 'roadmap_deflect', { phase: t(lang, phase === 'PHASE 2' ? 'phase_2' : 'phase_3') }) },
    { type: 'chips', chips: [t(lang, 'chip_where'), t(lang, 'chip_save')] },
  ];
  const result = unknownResult(interpretation);
  const decision = { offer: null, ruleEvaluations: [], suppressedBy: `SUPPRESS_ROADMAP — "${interpretation.intent}" is ${phase} and previews are off` };
  timer.mark('query');
  return {
    blocks,
    trace: buildTrace(utterance, interpretation, result, 'roadmapDeferral', decision, blocks, timer.stages()),
    session,
    phase,
  };
}

/** Ids of every finding this turn actually put in front of the customer. */
function surfacedThisTurn(result: ResultObject, decision: OfferDecision): string[] {
  const ids: string[] = [];
  for (const x of result.insights ?? []) ids.push(x.id);
  if (result.briefing?.worthALook) ids.push(result.briefing.worthALook.id);
  for (const f of result.subscriptionsView?.findings ?? []) ids.push(f.id);
  if (decision.offer) ids.push(decision.offer.id);
  return ids;
}

export interface RespondOptions {
  /** false makes roadmap intents defer to their Phase 1 equivalent */
  showRoadmapPreviews?: boolean;
}

export function respond(
  utterance: string,
  session: SessionState,
  customer: Customer,
  options: RespondOptions = {},
): TurnResult {
  const timer = startTimer();

  const interpretation = interpret(utterance, session);
  timer.mark('nlu');

  // Roadmap intents can be switched off, so one build demos either the MVP
  // scope or the full vision — deliberately, rather than by accident.
  const phase = ROADMAP_PHASE[interpretation.intent];
  if (phase && options.showRoadmapPreviews === false) {
    return deferToPhaseOne(utterance, interpretation, session, phase, timer);
  }

  const { result, fnName } = runQuery(interpretation, customer, session);
  timer.mark('query');

  const decision = decideOffer(interpretation, result, customer, session);
  timer.mark('crosssell');

  const followUps = planFollowUps(interpretation, result, session, utterance);
  const blocks = narrate(interpretation, result, decision, followUps);
  assertBlockBudget(interpretation.intent, blocks);
  timer.mark('narrator');

  // Scope carries forward, but a merchant and a category never accumulate:
  // naming one clears the other, so the next follow-up cannot ask for their
  // (usually empty) intersection.
  const namedMerchant = Boolean(result.scope.merchant);
  const namedCategory = Boolean(result.scope.category);
  const next: SessionState = {
    lastScope: {
      category: namedMerchant ? undefined : result.scope.category ?? session.lastScope.category,
      merchant: namedCategory ? undefined : result.scope.merchant ?? session.lastScope.merchant,
      merchantKey: namedCategory
        ? undefined
        : interpretation.entities.merchantKey ?? session.lastScope.merchantKey,
      period: interpretation.entities.period ?? session.lastScope.period,
    },
    lastIntent: interpretation.intent,
    lastLanguage: interpretation.language,
    offersShown: decision.offer ? session.offersShown + 1 : session.offersShown,
    offerOnLastTurn: Boolean(decision.offer),
    dismissedCategories: session.dismissedCategories,
    complaintLock: session.complaintLock || interpretation.intent === 'complaint',
    // Asked questions are remembered for good; offered chips only rest a
    // couple of turns, so the conversation moves on without running dry.
    askedQuestions: [...(session.askedQuestions ?? []), utterance],
    recentChips: [...followUps, ...(session.recentChips ?? [])].slice(0, MAX_CHIPS_PER_TURN * OFFER_COOLDOWN_TURNS),
    // Anything shown this turn is remembered, so the next turn does not
    // present the same finding as though it were news.
    surfaced: [...new Set([...(session.surfaced ?? []), ...surfacedThisTurn(result, decision)])],
  };

  return {
    blocks,
    trace: buildTrace(utterance, interpretation, result, fnName, decision, blocks, timer.stages()),
    session: next,
    phase,
  };
}

/**
 * The turn the assistant opens with when the customer taps the Money
 * insights card on the home screen. Same services, seeded scope.
 */
export function respondToInsight(insightId: string, session: SessionState): TurnResult {
  const timer = startTimer();
  const mk = insightId.slice(0, 7);
  const insight = collectInsights(mk).find((x) => x.id === insightId) ?? collectInsights(mk)[0];

  const interpretation = interpret('why was that category so high', session);
  interpretation.intent = 'categorySpend';
  interpretation.entities.category = 'Shopping';
  interpretation.entities.period = monthPeriod(mk);
  interpretation.entities.seedInsightId = insightId;
  interpretation.confidence = 1;
  interpretation.matchedSignals = ['seed:insightCardTap'];
  timer.mark('nlu');

  const result = categorySpend(interpretation);
  timer.mark('query');

  const decision = { offer: null, ruleEvaluations: [], suppressedBy: 'SUPPRESS_SEED_TURN — the opening turn of a tap-through never carries an offer' };
  timer.mark('crosssell');

  const blocks = narrateSeed(insight, result, interpretation.language);
  timer.mark('narrator');

  return {
    blocks,
    trace: buildTrace(`[tap] ${insight.title}`, interpretation, result, 'categorySpend', decision, blocks, timer.stages()),
    session: {
      ...session,
      lastScope: { category: 'Shopping', period: interpretation.entities.period },
      lastIntent: 'categorySpend',
      offerOnLastTurn: false,
      recentChips: ['Why so high?', 'Which merchants?'],
    },
  };
}

export * from './customer';
export * from './insights';
export { LEDGER, SPEND, INCOME, DATA_AS_OF } from './ledger';
export { money, num, pct, isRTL, fontClassFor } from './format';
export { formatFullDate, formatDay, monthLabel, monthKey } from './time';
export { avatarStyle } from './merchants';
