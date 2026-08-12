/* ------------------------------------------------------------------ *
 * Shared contracts for the Conversational Money Insights prototype.
 *
 * Read this file first. Everything downstream is typed against it:
 *
 *   utterance ──nlu──▶ Interpretation
 *                        │
 *                        ▼
 *              query ──▶ ResultObject      (numbers live here, and ONLY here)
 *                        │
 *              crosssell ├──▶ Offer | null (amounts computed from ledger rows)
 *                        │
 *              narrator ─┴──▶ Block[]      (formats; never computes)
 * ------------------------------------------------------------------ */

/* ---------------------------------- ledger ---------------------------------- */

export type Direction = 'out' | 'in';
export type Instrument = 'debit' | 'credit';

export type Category =
  | 'Groceries'
  | 'Dining'
  | 'Transport'
  | 'Shopping'
  | 'Utilities'
  | 'Cash withdrawal'
  | 'Local transfers'
  | 'International transfer'
  | 'Income';

export interface Transaction {
  id: string;
  /** ISO date, yyyy-mm-dd */
  date: string;
  merchant: string;
  merchantKey: string;
  category: Category;
  amount: number;
  direction: Direction;
  accountId: string;
  cardLast4: string;
  instrument: Instrument;
}

/* --------------------------------- customer --------------------------------- */

export type Holding =
  | 'current_account'
  | 'savings_account'
  | 'interest_saver'
  | 'debit_card'
  | 'classic_credit_card'
  | 'cashback_card'
  | 'noon_card'
  | 'platinum_privilege_card'
  | 'solitaire_card'
  | 'multicurrency_account'
  | 'savings_goal';

export type CardId = 'cashback_card' | 'noon_card' | 'platinum_privilege_card' | 'solitaire_card';

export interface Eligibility {
  salaryVerified: boolean;
  creditPolicyPass: boolean;
  affordabilityPass: boolean;
}

export interface Account {
  id: string;
  name: string;
  number: string;
  availableBalance: number;
  currentBalance: number;
  kind: 'saver' | 'savings' | 'current';
}

export interface Customer {
  fullName: string;
  firstName: string;
  initials: string;
  accounts: Account[];
  holdings: Holding[];
  eligibility: Eligibility;
  /** last4 of the cashback card the customer holds but under-uses (RECOVER path) */
  cashbackCardLast4: string;
  salaryDayOfMonth: number;
}

/* ----------------------------------- nlu ------------------------------------ */

export type Language = 'en' | 'ar' | 'hi' | 'ur';

export type Intent =
  | 'categorySpend'
  | 'merchantSpend'
  | 'timeWindowSpend'
  | 'amountFilter'
  | 'topRanking'
  | 'listTransactions'
  | 'growSavings'
  | 'periodComparison'
  | 'frequency'
  | 'decomposition'
  | 'discover'
  | 'anomaly'
  | 'balance'
  | 'briefing'
  | 'spendingAlerts'
  | 'subscriptions'
  | 'patterns'
  | 'healthScore'
  | 'personality'
  | 'cardAdvice'
  | 'saveMoney'
  | 'greeting'
  | 'complaint'
  | 'outOfScope'
  | 'clarify'
  | 'unknown';

export interface PeriodRef {
  label: string;
  /** ISO inclusive */
  from: string;
  /** ISO inclusive */
  to: string;
  /** true when `to` is today and the calendar month is incomplete */
  partial: boolean;
  kind: 'month' | 'range' | 'day' | 'weekend' | 'sinceEvent';
}

export interface Entities {
  category?: Category;
  merchant?: string;
  merchantKey?: string;
  period?: PeriodRef;
  comparePeriod?: PeriodRef;
  amountMin?: number;
  amountMax?: number;
  accountId?: string;
  direction?: Direction;
  /** how a ranking answer should be framed, and what it ranks */
  variant?: 'breakdown' | 'ranking' | 'merchants';
  /** set when the turn was seeded by tapping an insight card in the shell */
  seedInsightId?: string;
  /** topic name when the utterance is out of scope */
  topic?: string;
  /** a specific card the customer named */
  cardId?: CardId;
  /** the customer named a finding, so de-duplication is bypassed for it */
  namedFinding?: InsightKind;
  /** briefing cadence */
  cadence?: 'day' | 'week';
  /** which spending pattern the customer asked about */
  patternKind?: 'concentration' | 'timing' | 'streak';
}

export interface Interpretation {
  intent: Intent;
  entities: Entities;
  language: Language;
  confidence: number;
  /** entity keys that were inherited from the previous turn rather than uttered */
  inherited: string[];
  matchedSignals: string[];
}

/* -------------------------------- result object ------------------------------ */

export interface Driver {
  label: string;
  value: number;
  sharePct: number;
  /** the merchant behind the cluster, so it can carry its mark */
  merchantKey?: string;
  /** ids of the ledger rows this driver aggregates — the audit trail */
  txnIds: string[];
}

export interface SeriesPoint {
  label: string;
  value: number;
  focus?: boolean;
}

export interface Comparison {
  baselineLabel: string;
  baselineValue: number;
  deltaPct: number;
  /** |deltaPct| — precomputed so narrator.ts never has to do arithmetic */
  deltaAbsPct: number;
  /** how many times the baseline the total is, e.g. 2 for a doubling */
  multiple?: number;
  direction: 'up' | 'down' | 'flat';
}

export interface RankRow {
  label: string;
  value: number;
  sharePct: number;
  count: number;
  /** set when the row is a merchant, so the UI can show its mark */
  merchantKey?: string;
}

export interface ResultObject {
  intent: Intent;
  scope: {
    category?: Category;
    merchant?: string;
    period: { label: string; from: string; to: string; partial: boolean; kind: PeriodRef['kind'] };
    accountId?: string;
    amountMin?: number;
    amountMax?: number;
  };
  total: number;
  count: number;
  average: number;
  comparison?: Comparison;
  series?: SeriesPoint[];
  compareSeries?: SeriesPoint[];
  rows?: Transaction[];
  /** total rows matched before the display cap in `rows` */
  rowsTotal?: number;
  drivers?: Driver[];
  counterfactual?: { withoutDrivers: number; verdict: string; baselineValue: number };
  ranking?: RankRow[];
  merchantSummary?: { name: string; merchantKey: string; visits: number; total: number; average: number; lastVisit: string };
  insights?: Insight[];
  balances?: { accounts: Account[]; totalAvailable: number; totalCurrent: number };
  cardMatch?: CardMatch;
  /** ids filtered because they were already surfaced this session */
  filteredAsSeen?: string[];
  briefing?: Briefing;
  subscriptionsView?: SubscriptionsView;
  pattern?: PatternView;
  health?: HealthView;
  personality?: PersonalityView;
  savingsPlan?: SavingsPlan;
  idleCash?: IdleCashPlan;
  /** instrument split for the queried scope — feeds the RECOVER rule */
  instrumentSplit?: { debitCount: number; creditCount: number; debitTotal: number; creditTotal: number; onCashbackCardTotal: number; eligibleTotal: number; eligibleTxnIds: string[] };
  language: Language;
  dataAsOf: string;
  /** set when the engine cannot answer and must hand back to the user */
  fallbackReason?: 'lowConfidence' | 'outOfScope' | 'noData' | 'complaint';
  clarifyOptions?: string[];
}

/* ------------------------------- card matching ------------------------------- */

export interface CardEarnLine {
  /** "Dining", "noon.com", "Everything else" */
  label: string;
  ratePct: number;
  /** spend that earned at this rate, over the modelled window */
  spend: number;
  /** reward value earned at this rate, over the modelled window */
  earned: number;
  capped: boolean;
}

export interface CardValuation {
  cardId: CardId;
  name: string;
  tagline: string;
  gradient: [string, string];
  ink: 'light' | 'dark';
  lines: CardEarnLine[];
  /** reward value over the modelled window */
  rewardsWindow: number;
  rewardsAnnual: number;
  feeAnnual: number;
  netAnnual: number;
  /** reward value on the focused category alone, annualised */
  focusAnnual?: number;
  /** gap to the winning card on whichever measure the ranking used (0 for the winner) */
  deltaVsBest: number;
  perks: string[];
  held: boolean;
  eligible: boolean;
  ineligibleReason?: string;
}

export interface CardMatch {
  /** the category the customer asked about, when they named one */
  focusCategory?: Category;
  /** months of history the model ran over */
  months: number;
  windowLabel: string;
  /** total card-eligible spend across the window */
  eligibleSpend: number;
  eligibleSpendAnnual: number;
  verifiedMonthlySalary: number;
  ranked: CardValuation[];
  best: CardValuation;
  runnerUp?: CardValuation;
  /** net annual advantage of the best card over the runner-up */
  advantage: number;
  /** cards excluded before ranking, with the reason */
  excluded: { name: string; reason: string }[];
}

/* ------------------------------- idle cash -------------------------------- */

export interface IdleAccount {
  name: string;
  balance: number;
  /** float = day-to-day spending, idle = earning nothing, earning = already working */
  role: 'float' | 'idle' | 'earning';
}

export interface IdleCashPlan {
  productName: string;
  productShortName: string;
  gradient: [string, string];
  ink: 'light' | 'dark';
  perks: string[];
  alreadyHeld: boolean;

  /** read off the ledger, not asserted by the customer */
  salaryTransferVerified: boolean;
  salaryMonthly: number;
  salaryCreditCount: number;
  ratePct: number;
  rateAltPct: number;

  accounts: IdleAccount[];
  idleNow: number;
  alreadyEarning: number;
  float: number;

  monthlySurplus: number;
  surplusMonths: number;
  surplusAverageBalance: number;

  idleNowInterestAnnual: number;
  surplusInterestAnnual: number;
  totalInterestAnnual: number;
  /** what the salary-transfer rate uplift is worth on its own */
  rateAdvantageAnnual: number;
}

/* -------------------------------- top moves -------------------------------- */

/** One concrete thing to do, priced. Cards and deposits ranked side by side. */
export interface Move {
  kind: 'card' | 'deposit';
  action: string;
  detail: string;
  amountAnnual: number;
  /** annual spend or balance behind the move — precomputed for the narrator */
  baseAnnual: number;
  /** what that same money earns today, so the gap is honest per move */
  currentAnnual: number;
  productShortName: string;
  gradient: [string, string];
  ink: 'light' | 'dark';
  alreadyHeld: boolean;
}

/* ------------------------------ savings plan ------------------------------ */

export interface SavingsRoute {
  category: Category;
  spendWindow: number;
  spendAnnual: number;
  currentEarnAnnual: number;
  cardId: CardId;
  cardName: string;
  cardShortName: string;
  gradient: [string, string];
  ink: 'light' | 'dark';
  ratePct: number;
  earnAnnual: number;
  upliftAnnual: number;
  alreadyHeld: boolean;
}

export interface SavingsCardStep {
  cardId: CardId;
  name: string;
  shortName: string;
  gradient: [string, string];
  ink: 'light' | 'dark';
  categories: Category[];
  grossUpliftAnnual: number;
  annualFee: number;
  netUpliftAnnual: number;
  alreadyHeld: boolean;
  available: boolean;
  perks: string[];
}

export interface SpendDrift {
  category: Category;
  actual: number;
  baseline: number;
  excess: number;
  excessPct: number;
}

export interface SavingsPlan {
  months: number;
  windowLabel: string;
  /** what today's wallet earns back in a year */
  currentEarnAnnual: number;
  /** what the same spend would earn if each category went to its best card */
  optimisedEarnAnnual: number;
  totalFeesAnnual: number;
  /** the headline: optimised earnings less fees less what they already earn */
  netUpliftAnnual: number;
  /** the part achievable with cards the customer already holds */
  noNewProductUpliftAnnual: number;
  routes: SavingsRoute[];
  steps: SavingsCardStep[];
  unavailable: { name: string; reason: string }[];
  drift: SpendDrift[];
  driftTotal: number;
  driftPeriodLabel: string;
  idleCash: IdleCashPlan;
  /** the three biggest things to do, cards and deposits ranked together */
  topMoves: Move[];
  /** how many of the top moves need no new product */
  topMovesOwned: number;
  topMovesTotalAnnual: number;
  /** cards + deposits together — the number the customer actually cares about */
  totalOpportunityAnnual: number;
}

/* ------------------------- briefing, bills, subs, health ------------------------- */

/**
 * A pattern the customer asked about directly. The threshold decides whether
 * we volunteer it; a question always gets the measurement, above or below.
 */
export interface PatternView {
  kind: 'concentration' | 'timing' | 'streak';
  monthKey: string;
  monthLabel: string;
  /** true when it also clears the bar to be an unprompted insight */
  notable: boolean;
  sharePct?: number;
  merchants?: { merchant: string; merchantKey: string; amount: number; sharePct: number; count: number }[];
  windowDays?: number;
  nearTotal?: number;
  category?: Category;
  series?: SeriesPoint[];
  from?: number;
  to?: number;
  growthPct?: number;
}

export interface Briefing {
  cadence: 'day' | 'week';
  periodLabel: string;
  spent: number;
  pacedBaseline: number;
  pacePct: number;
  paceMultiple?: number;
  paceDirection: 'ahead' | 'behind' | 'level';
  /** the single largest charge in the window — a fact, not a forecast */
  biggest?: { merchant: string; merchantKey: string; amount: number; date: string };
  worthALook?: Insight;
  /** seven daily totals ending today — computed here, drawn by the card */
  weekSeries: { label: string; value: number }[];
}

export interface SubscriptionsView {
  monthlyTotal: number;
  count: number;
  /** structured, never prose — narrator.ts turns these into sentences */
  findings: {
    id: string;
    kind: 'overlap' | 'priceRise';
    /** "music", for an overlap */
    service?: string;
    monthlyAmount: number;
    /** what dropping the cheaper of the pair would keep, a year */
    savingAnnual?: number;
    previousAmount?: number;
    increasePct?: number;
    items: { merchant: string; merchantKey: string; amount: number }[];
  }[];
  all: { merchant: string; merchantKey: string; amount: number; day: number; increasePct?: number; previousAmount?: number }[];
}

export interface HealthView {
  score: number;
  band: string;
  headline: string;
  best: { label: string; detail: string; score: number };
  worst: { label: string; detail: string; score: number };
}

export interface PersonalityView {
  archetype: string;
  summary: string;
  strongest: { label: string; score: number };
  weakest: { label: string; score: number };
  streak: string;
}

/* --------------------------------- insights --------------------------------- */

export type InsightKind =
  | 'concentration'
  | 'timing'
  | 'streak'
  | 'loyalty'
  | 'anomaly'
  | 'duplicate'
  | 'priceCreep'
  | 'categorySpike';

export interface Insight {
  id: string;
  kind: InsightKind;
  title: string;
  body: string;
  /** one specific line, for places with room for a row and not a paragraph */
  short: string;
  /** deterministic ranking score — higher surfaces first */
  score: number;
  amount?: number;
  period: string;
  txnIds: string[];
  followUps: string[];
}

/* --------------------------------- cross-sell -------------------------------- */

export type OfferArchetype = 'RECOVER' | 'UPGRADE' | 'ANTICIPATE' | 'GROW';

export interface Offer {
  id: string;
  archetype: OfferArchetype;
  badge: 'WORTH KNOWING' | 'PRE-APPROVED';
  product: string;
  /** narrator substitutes {{amount}} etc. from `tokens` — no arithmetic downstream */
  body: string;
  tokens: Record<string, string>;
  amount: number;
  primaryCta: string;
  category?: Category;
  /** the rule id that fired, shown verbatim in the trace overlay */
  ruleId: string;
  evidenceTxnIds: string[];
}

export interface OfferDecision {
  offer: Offer | null;
  ruleEvaluations: { ruleId: string; archetype: OfferArchetype; passed: boolean; reason: string }[];
  suppressedBy?: string;
}

/* ----------------------------------- blocks ---------------------------------- */

export interface TextBlock {
  type: 'text';
  /** supports **bold** and {{token}} substitution */
  text: string;
  tone?: 'default' | 'muted';
}

export interface StatBlock {
  type: 'stat';
  amount: string;
  label: string;
  comparisonLabel?: string;
  comparisonDirection?: 'up' | 'down' | 'flat';
  comparisonDeltaLabel?: string;
  footnote?: string;
}

export interface ChartBlock {
  type: 'chart';
  bars: { label: string; value: number; display: string; focus?: boolean }[];
  averageValue?: number;
  averageLabel?: string;
  tooltip?: string;
}

export interface TxnListBlock {
  type: 'txnList';
  rows: { id: string; merchant: string; merchantKey: string; sub: string; amount: string }[];
  moreLabel?: string;
  moreCount?: number;
}

export interface MerchantBlock {
  type: 'merchant';
  name: string;
  merchantKey: string;
  stats: { label: string; value: string }[];
  lastVisit: string;
}

export interface ChipsBlock {
  type: 'chips';
  chips: string[];
}

export interface DeepLinkBlock {
  type: 'deepLink';
  label: string;
}

export interface OfferBlock {
  type: 'offer';
  offer: Offer;
  body: string;
  amountLabel: string;
  badge: string;
  primaryCta: string;
  dismissCta: string;
}

export interface RankingBlock {
  type: 'ranking';
  rows: { label: string; value: string; sharePct: number; count: string; merchantKey?: string }[];
}

export interface CardMatchBlock {
  type: 'cardMatch';
  headline: string;
  subhead: string;
  best: {
    cardId: CardId;
    name: string;
    tagline: string;
    gradient: [string, string];
    ink: 'light' | 'dark';
    netAnnualLabel: string;
    rewardsAnnualLabel: string;
    feeLabel: string;
    /** always set: "YOU OWN THIS" or "NEW CARD" — the customer should never wonder */
    heldLabel: string;
    held: boolean;
  };
  earnLines: { label: string; rate: string; spend: string; earned: string; capped: boolean }[];
  perks: string[];
  compare: { name: string; netAnnualLabel: string; deltaLabel?: string; held: boolean }[];
  excluded: { name: string; reason: string }[];
  footnote: string;
  cta: string;
  ctaKind: CtaKind;
  ctaDone: string;
}

/** What tapping the button actually starts. */
export type CtaKind = 'apply' | 'activate' | 'move';

export interface IdleCashCard {
  head: string;
  totalLabel: string;
  productName: string;
  gradient: [string, string];
  ink: 'light' | 'dark';
  rateLabel: string;
  rateNote: string;
  heldLabel?: string;
  lines: { label: string; earns: string }[];
  floatNote: string;
  cta: string;
  ctaKind: CtaKind;
  ctaDone: string;
}

/** The same card, offered on its own when the customer asks about savings. */
export interface IdleCashBlock extends IdleCashCard {
  type: 'idleCash';
}

/** Where the money sits today — status, not a chart. */
export interface MoveListBlock {
  type: 'moveList';
  head: string;
  moves: {
    rank: string;
    action: string;
    detail: string;
    amount: string;
    productShortName: string;
    gradient: [string, string];
    ink: 'light' | 'dark';
    ownedLabel: string;
    owned: boolean;
    cta: string;
    ctaKind: CtaKind;
    ctaDone: string;
  }[];
  note: string;
}

export interface AccountListBlock {
  type: 'accountList';
  head: string;
  rows: { name: string; amount: string; status: string; tone: 'good' | 'warn' | 'neutral' }[];
}

export interface SavingsPlanBlock {
  type: 'savingsPlan';
  heroAmount: string;
  heroCaption: string;
  heroSub: string;
  heroSplit: { label: string; amount: string }[];
  freeWin?: string;
  routesHead: string;
  routes: {
    category: string;
    spendLabel: string;
    cardShortName: string;
    rateLabel: string;
    upliftLabel: string;
    gradient: [string, string];
    ink: 'light' | 'dark';
    held: boolean;
  }[];
  stepsHead: string;
  ownedHead: string;
  newHead: string;
  steps: {
    name: string;
    shortName: string;
    gradient: [string, string];
    ink: 'light' | 'dark';
    coversLabel: string;
    netLabel: string;
    feeLabel: string;
    held: boolean;
    heldLabel?: string;
    cta: string;
    ctaKind: CtaKind;
    ctaDone: string;
  }[];
  unavailable: { name: string; reason: string }[];
  driftHead?: string;
  drift: { label: string; amountLabel: string; note: string }[];
  driftTotalLabel?: string;
  idle: IdleCashCard;
  footnote: string;
}

/** Shared shape for every list row: mark left, two lines, value right. */
export interface Row {
  id: string;
  merchantKey?: string;
  icon?: string;
  title: string;
  sub?: string;
  value?: string;
  muted?: string;
}

export interface BriefingCardBlock {
  type: 'briefingCard';
  /** the one number the customer came for, read in a glance */
  headline: { label: string; amount: string; pace: string; paceTone: 'good' | 'warn' | 'neutral' };
  /** seven days of spend, drawn not listed */
  spark: { label: string; value: number }[];
  /** exactly two supporting facts, never more */
  rows: Row[];
}

export interface AlertListBlock {
  type: 'alertList';
  rows: (Row & { actions: string[] })[];
  emptyLabel?: string;
}

export interface SubscriptionListBlock {
  type: 'subscriptionList';
  /** every subscription — the count in the sentence must match what is listed */
  rows: Row[];
  /** what the bank can and cannot actually do about a subscription */
  note?: string;
}

export interface ScoreCardBlock {
  type: 'scoreCard';
  score: number;
  scoreLabel: string;
  headline: string;
  best: { label: string; detail: string };
  worst: { label: string; detail: string };
}

export interface PersonalityCardBlock {
  type: 'personalityCard';
  archetype: string;
  summary: string;
  bars: { label: string; score: number }[];
  streak: string;
}

export interface InsightListBlock {
  type: 'insightList';
  items: { id: string; title: string; body: string; icon: InsightKind }[];
}

export type Block =
  | TextBlock
  | StatBlock
  | ChartBlock
  | TxnListBlock
  | MerchantBlock
  | ChipsBlock
  | DeepLinkBlock
  | OfferBlock
  | RankingBlock
  | CardMatchBlock
  | SavingsPlanBlock
  | IdleCashBlock
  | MoveListBlock
  | AccountListBlock
  | BriefingCardBlock
  | AlertListBlock
  | SubscriptionListBlock
  | ScoreCardBlock
  | PersonalityCardBlock
  | InsightListBlock;

/* ----------------------------------- trace ----------------------------------- */

export type RoadmapPhase = 'PHASE 2' | 'PHASE 3';

/** Intents that sit beyond the MVP, labelled so the demo stays honest. */
export const ROADMAP_PHASE: Partial<Record<Intent, RoadmapPhase>> = {
  healthScore: 'PHASE 3',
  personality: 'PHASE 2',
  subscriptions: 'PHASE 2',
};

export interface Trace {
  id: string;
  utterance: string;
  language: Language;
  intent: Intent;
  confidence: number;
  entities: Entities;
  inherited: string[];
  matchedSignals: string[];
  queryFn: string;
  result: ResultObject;
  offerDecision: OfferDecision;
  blockTypes: string[];
  latencyMs: number;
  stages: { stage: string; ms: number }[];
}

/* ---------------------------------- session ---------------------------------- */

export interface SessionState {
  lastScope: { category?: Category; merchant?: string; merchantKey?: string; period?: PeriodRef };
  lastIntent?: Intent;
  lastLanguage: Language;
  offersShown: number;
  offerOnLastTurn: boolean;
  dismissedCategories: Category[];
  complaintLock: boolean;
  /** what the customer actually asked — never offered back to them */
  askedQuestions: string[];
  /** chips offered in the last couple of turns, so consecutive turns differ */
  recentChips: string[];
  /**
   * Insight, alert and offer ids already shown this session. The same finding
   * is never surfaced twice unless the customer asks for it by name.
   */
  surfaced: string[];
}
