/** The demo script from the brief, in order, as one-tap presenter buttons. */
export interface ScriptStep {
  n: number;
  utterance: string;
  expect: string;
  /** presenter action rather than an utterance */
  action?: 'insightCard';
  note?: string;
}

export const SCRIPT: ScriptStep[] = [
  { n: 1, utterance: 'Where did my money go this month?', expect: 'stat + chart + category ranking' },
  { n: 2, utterance: 'Show my Talabat orders', expect: 'merchant card + transactions' },
  { n: 3, utterance: 'How much did I spend on groceries this month?', expect: 'stat + transactions + RECOVER offer (AED 74)' },
  { n: 4, utterance: 'Where did I spend the most this month?', expect: 'ranking + UPGRADE offer (AED 128)', note: 'turn Cashback Card OFF first' },
  { n: 5, utterance: 'Why was July so expensive?', expect: 'drivers + counterfactual (AED 2,890)' },
  { n: 6, utterance: 'and June?', expect: 'inherits the Shopping scope' },
  { n: 7, utterance: 'Compare this month with last month', expect: 'two-period comparison' },
  { n: 8, utterance: 'Anything interesting this month?', expect: 'three Discover insights' },
  { n: 9, utterance: 'How many times did I visit Carrefour?', expect: 'frequency — 11' },
  { n: 10, utterance: 'Show transactions above AED 500', expect: 'amount-filtered list' },
  { n: 11, utterance: 'What did I spend on the weekend?', expect: 'weekend-scoped answer' },
  { n: 12, utterance: 'كم صرفت على البقالة هذا الشهر؟', expect: 'full Arabic answer, RTL' },
  { n: 13, utterance: 'इस महीने मैंने खाने पर कितना खर्च किया?', expect: 'Hindi answer' },
  { n: 14, utterance: 'Should I invest in gold?', expect: 'boundary refusal, no offer' },
  { n: 15, utterance: 'I never made this transaction', expect: 'dispute path, offers locked' },
  { n: 16, utterance: "What's my balance?", expect: 'servicing intent still works' },
  { n: 17, utterance: 'Tap the Money insights card', expect: 'chat opens pre-seeded', action: 'insightCard' },
  { n: 18, utterance: 'Show transactions above AED 500', expect: 'then tap the deep link → card highlights' },
];

export const CARD_STEPS: ScriptStep[] = [
  { n: 100, utterance: 'How can I save more money on my spending?', expect: 'the savings plan — earn more first, spend less second' },
  { n: 101, utterance: 'Which card suits my spending?', expect: 'ranks all four cards on 6 months of real spend' },
  { n: 102, utterance: "What's the best card for dining?", expect: 'same engine, ranked on dining alone' },
  { n: 103, utterance: 'Is Solitaire worth it for me?', expect: 'net of the annual fee, against the card they hold' },
];

export const EXTRAS: ScriptStep[] = [
  { n: 19, utterance: 'How much did I send abroad this month?', expect: 'ANTICIPATE — multi-currency' },
  { n: 20, utterance: 'What did I spend on dining this month?', expect: 'the other accelerated category' },
  { n: 21, utterance: 'do you like pineapple on pizza', expect: 'friendly fallback, three suggestions' },
  { n: 22, utterance: 'how much at carefour this month', expect: 'typo tolerance' },
];
