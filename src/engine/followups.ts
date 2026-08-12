/* ------------------------------------------------------------------ *
 * followups.ts — what to offer next.
 *
 * Quick replies are generated from the answer that was just given, not
 * from a fixed list per intent. A chip may name the category that
 * actually topped the ranking, the merchant that actually dominated, or
 * the month the customer is actually looking at.
 *
 * Two rules keep them useful rather than decorative:
 *   1. Never suggest something the customer has already asked, or that
 *      was already offered earlier in the session.
 *   2. Never suggest the question that produced the answer on screen.
 *
 * The session carries the memory, so the chips keep moving forward
 * instead of circling.
 * ------------------------------------------------------------------ */

import type { Interpretation, Language, ResultObject, SessionState } from '../types';
import { categoryLabel, t } from './strings';
import { monthKey, monthLabel, addMonths } from './time';

const MAX_CHIPS = 3;
const MIN_CHIPS = 2;
/** How many turns a merely-offered chip stays out of rotation. */
const OFFER_COOLDOWN_TURNS = 2;

/** Chips read better with the category capitalised. */
const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9؀-ۿऀ-ॿ ]/g, '').trim();

/** Candidate chips for this turn, richest-context first. */
function candidates(i: Interpretation, res: ResultObject, lang: Language): string[] {
  const out: string[] = [];
  const cat = res.scope.category;
  const catLabel = cat ? categoryLabel(lang, cat) : '';
  const catTitle = cap(catLabel);
  const merchant = res.scope.merchant;
  const topCat = res.ranking?.[0]?.label;
  const mk = monthKey(res.scope.period.from);
  const prevMonth = monthLabel(addMonths(mk, -1), lang);

  const push = (s?: string | null) => { if (s) out.push(s); };

  switch (res.intent) {
    // The briefing is a doorway: every chip opens the thing it just mentioned.
    case 'briefing':
      push(t(lang, 'chip_alerts'));
      push(t(lang, 'chip_where'));
      push(t(lang, 'chip_save'));
      break;


    case 'spendingAlerts':
      push(t(lang, 'chip_subs'));
      push(t(lang, 'chip_interesting'));
      break;

    case 'patterns':
      // Offer the two patterns they did not just ask about.
      push(i.entities.patternKind === 'concentration' ? null : t(lang, 'chip_concentration'));
      push(i.entities.patternKind === 'timing' ? null : t(lang, 'chip_timing'));
      push(i.entities.patternKind === 'streak' ? null : t(lang, 'chip_streak'));
      push(t(lang, 'chip_where'));
      break;

    case 'subscriptions':
      push(t(lang, 'chip_save'));
      push(t(lang, 'chip_alerts'));
      break;

    case 'healthScore':
      push(t(lang, 'chip_move_score'));
      push(t(lang, 'chip_save'));
      push(t(lang, 'chip_where'));
      break;

    case 'personality':
      push(t(lang, 'chip_all_traits'));
      push(t(lang, 'chip_where'));
      push(t(lang, 'chip_interesting'));
      break;

    case 'categorySpend':
      // Subscriptions are just Utilities spend, so that is where they surface.
      push(cat === 'Utilities' ? t(lang, 'chip_subs') : null);
      push(t(lang, 'chip_show_txns'));
      push(t(lang, 'chip_merchants'));
      push(t(lang, 'fu_card_for', { category: catTitle }));
      push(t(lang, 'fu_and_month', { month: prevMonth }));
      push(t(lang, 'chip_why'));
      break;

    case 'merchantSpend':
      push(t(lang, 'fu_how_often', { merchant: merchant ?? '' }));
      push(cat ? t(lang, 'fu_rest_of', { category: catTitle }) : null);
      push(t(lang, 'fu_card_for', { category: cap(categoryLabel(lang, 'Dining')) }));
      push(t(lang, 'chip_compare'));
      break;

    case 'listTransactions':
      push(t(lang, 'chip_merchants'));
      push(t(lang, 'fu_and_month', { month: prevMonth }));
      push(t(lang, 'fu_card_for', { category: catTitle || cap(categoryLabel(lang, 'Dining')) }));
      break;

    case 'topRanking':
      if (i.entities.variant === 'merchants') {
        // They are usually here *because* they asked why, so do not ask it back.
        push(t(lang, 'chip_show_txns'));
        push(catTitle ? t(lang, 'fu_card_for', { category: catTitle }) : null);
        push(t(lang, 'chip_save'));
      } else {
        push(topCat ? t(lang, 'fu_why_category', { category: cap(categoryLabel(lang, topCat as never) || topCat) }) : null);
        push(t(lang, 'chip_save'));
        push(t(lang, 'chip_merchants'));
        push(t(lang, 'chip_compare'));
      }
      break;

    case 'decomposition':
      push(t(lang, 'chip_merchants'));
      push(t(lang, 'fu_and_month', { month: prevMonth }));
      push(t(lang, 'chip_show_txns'));
      push(t(lang, 'chip_save'));
      break;

    case 'periodComparison':
      push(topCat ? t(lang, 'fu_why_category', { category: cap(categoryLabel(lang, topCat as never) || topCat) }) : null);
      push(t(lang, 'chip_save'));
      push(t(lang, 'chip_interesting'));
      break;

    case 'frequency':
      push(t(lang, 'chip_show_txns'));
      push(merchant ? t(lang, 'fu_rest_of', { category: catTitle || cap(categoryLabel(lang, 'Groceries')) }) : null);
      push(t(lang, 'chip_save'));
      break;

    case 'amountFilter':
      push(t(lang, 'chip_merchants'));
      push(t(lang, 'chip_interesting'));
      push(t(lang, 'chip_compare'));
      break;

    case 'discover':
      for (const f of res.insights?.flatMap((x) => x.followUps) ?? []) push(f);
      push(t(lang, 'chip_concentration'));
      push(t(lang, 'chip_streak'));
      push(t(lang, 'chip_save'));
      break;

    case 'anomaly':
      push(t(lang, 'chip_show_txns'));
      push(t(lang, 'chip_interesting'));
      break;

    case 'saveMoney':
      push(i.entities.variant === 'breakdown' ? null : t(lang, 'chip_full_breakdown'));
      push(t(lang, 'chip_card_match'));
      push(t(lang, 'fu_interest_saver'));
      push(t(lang, 'chip_why_july'));
      push(t(lang, 'chip_where'));
      break;

    case 'growSavings':
      push(t(lang, 'chip_save'));
      push(t(lang, 'chip_card_match'));
      push(t(lang, 'chip_balance'));
      break;

    case 'cardAdvice':
      push(res.cardMatch?.focusCategory ? t(lang, 'chip_card_match') : t(lang, 'chip_card_dining'));
      push(t(lang, 'chip_save'));
      push(t(lang, 'fu_interest_saver'));
      break;

    case 'balance':
      push(t(lang, 'fu_interest_saver'));
      push(t(lang, 'chip_where'));
      push(t(lang, 'chip_save'));
      break;

    case 'timeWindowSpend':
      push(t(lang, 'chip_where'));
      push(t(lang, 'chip_save'));
      push(t(lang, 'chip_interesting'));
      break;

    case 'complaint':
      push(t(lang, 'complaint_cta'));
      push(t(lang, 'chip_show_txns'));
      break;

    case 'greeting':
    case 'outOfScope':
    default:
      push(t(lang, 'chip_where'));
      push(t(lang, 'chip_save'));
      push(t(lang, 'chip_interesting'));
      break;
  }

  return out;
}

/** A deep bench, used to top up when the contextual candidates run dry. */
function reserves(lang: Language): string[] {
  return [
    t(lang, 'chip_interesting'),
    t(lang, 'chip_save'),
    t(lang, 'chip_where'),
    t(lang, 'chip_card_match'),
    t(lang, 'fu_interest_saver'),
    t(lang, 'chip_compare'),
    t(lang, 'chip_why_july'),
    t(lang, 'chip_weekend'),
    t(lang, 'chip_groceries'),
    t(lang, 'chip_balance'),
  ];
}

export function planFollowUps(
  i: Interpretation,
  res: ResultObject,
  session: SessionState,
  utterance: string,
): string[] {
  const lang = res.language;

  // Anything the customer has actually asked is off the table for good.
  const asked = new Set((session.askedQuestions ?? []).map(norm));
  asked.add(norm(utterance));
  // Anything merely offered recently is rested, not retired.
  const resting = new Set((session.recentChips ?? []).map(norm));

  const chosen: string[] = [];
  const taken = new Set<string>();

  const take = (list: string[], skipResting: boolean) => {
    for (const chip of list) {
      if (chosen.length >= MAX_CHIPS) return;
      const key = norm(chip);
      if (!key || taken.has(key) || asked.has(key)) continue;
      if (skipResting && resting.has(key)) continue;
      taken.add(key);
      chosen.push(chip);
    }
  };

  const pool = candidates(i, res, lang);
  take(pool, true);
  if (chosen.length < MIN_CHIPS) take(reserves(lang), true);
  // Still thin? Allow a rested chip back rather than showing the customer nothing.
  if (chosen.length < MIN_CHIPS) take(pool, false);
  if (chosen.length < MIN_CHIPS) take(reserves(lang), false);

  return chosen;
}

export { OFFER_COOLDOWN_TURNS };
