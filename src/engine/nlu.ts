/* ------------------------------------------------------------------ *
 * nlu.ts — deterministic, offline intent + entity extraction.
 *
 * No model, no network. A scored keyword/regex matcher with forgiving
 * merchant matching (one-character typos, partial names, mixed case) and
 * lexicons for English, Arabic, Hindi and Urdu.
 *
 * Confidence below 0.45 never guesses: it returns `clarify` with two
 * tappable options, or `unknown` with three things it *can* do.
 * ------------------------------------------------------------------ */

import type { CardId, Category, Entities, Interpretation, Intent, Language, PeriodRef, SessionState } from '../types';
import { MERCHANTS } from './merchants';
import { TODAY } from './customer';
import {
  LAST_MONTH, THIS_MONTH, addMonths, addDays, dayPeriod, monthKey, monthPeriod,
  rangePeriod, sincePaydayPeriod, sinceRamadanPeriod, weekendPeriod,
} from './time';

/* ------------------------------ language ------------------------------ */

const RE_ARABIC = /[؀-ۿ]/;
const RE_DEVANAGARI = /[ऀ-ॿ]/;
/** Letters and words that only occur in Urdu, not Arabic. */
const RE_URDU_ONLY = /[ٹڈڑںھہیےڈگ]|کتنا|مہینے|خرچ|کیا|میرے|میں/;

export function detectLanguage(raw: string): Language {
  if (RE_DEVANAGARI.test(raw)) return 'hi';
  if (RE_ARABIC.test(raw)) return RE_URDU_ONLY.test(raw) ? 'ur' : 'ar';
  return 'en';
}

/* ------------------------------ normalise ------------------------------ */

function normalise(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[ً-ْ]/g, '') // Arabic diacritics
    // Arabic and Urdu punctuation too: ؟ ، ۔ are as common as ? , .
    .replace(/[?!.,;:'"()؟،؛۔]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = new Array<number>(b.length + 1);
  const cur = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    let best = cur[0];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    for (let j = 0; j <= b.length; j++) prev[j] = cur[j];
  }
  return prev[b.length];
}

/** true when any token in the utterance is `term`, or a one-character typo of it. */
function fuzzyHas(tokens: string[], term: string): boolean {
  const t = term.toLowerCase();
  if (t.includes(' ')) return false;
  for (const tok of tokens) {
    if (tok === t) return true;
    if (t.length >= 5 && tok.length >= 4 && levenshtein(tok, t, 1) <= 1) return true;
    if (t.length >= 6 && tok.length >= 5 && (t.startsWith(tok) || tok.startsWith(t))) return true;
  }
  return false;
}

/* ------------------------------- lexicons ------------------------------- */

const CATEGORY_LEXICON: Record<Category, string[]> = {
  Groceries: ['groceries', 'grocery', 'supermarket', 'supermarkets', 'البقالة', 'بقالة', 'سوبرماركت', 'مقاضي', 'किराने', 'किराना', 'ग्रोसरी', 'گروسری', 'راشن', 'سودا'],
  Dining: ['dining', 'restaurants', 'restaurant', 'eating', 'takeaway', 'takeout', 'food', 'meals', 'coffee', 'المطاعم', 'مطاعم', 'الطعام', 'طعام', 'الأكل', 'اكل', 'खाने', 'खाना', 'भोजन', 'रेस्तरां', 'کھانے', 'کھانا', 'ریسٹورنٹ'],
  Transport: ['transport', 'transportation', 'taxi', 'taxis', 'fuel', 'petrol', 'commute', 'commuting', 'rides', 'المواصلات', 'مواصلات', 'تاكسي', 'بنزين', 'यातायात', 'ट्रांसपोर्ट', 'टैक्सी', 'ٹرانسپورٹ', 'ٹیکسی'],
  Shopping: ['shopping', 'retail', 'shop', 'التسوق', 'تسوق', 'शॉपिंग', 'खरीदारी', 'شاپنگ', 'خریداری'],
  Utilities: ['utilities', 'utility', 'bills', 'bill', 'subscriptions', 'subscription', 'الفواتير', 'فواتير', 'اشتراكات', 'बिल', 'बिजली', 'सब्सक्रिप्शन', 'بل', 'بجلی'],
  'Cash withdrawal': ['cash', 'atm', 'withdrawal', 'withdrawals', 'نقد', 'نقدا', 'صراف', 'नकद', 'एटीएम', 'نقدی'],
  'Local transfers': ['transfer', 'transfers', 'sent', 'حوالة', 'تحويل', 'تحويلات', 'ट्रांसफर', 'भेजे', 'ٹرانسفر'],
  'International transfer': ['remittance', 'remittances', 'overseas', 'abroad', 'international', 'دولي', 'دولية', 'خارج', 'विदेश', 'अंतरराष्ट्रीय', 'بین الاقوامی'],
  Income: ['salary', 'income', 'راتب', 'دخل', 'वेतन', 'तनख्वाह', 'تنخواہ'],
};

const MERCHANT_ALIASES: Record<string, string[]> = {
  talabat: ['talabat', 'talabt', 'طلبات', 'तलबत'],
  deliveroo: ['deliveroo', 'delivero'],
  starbucks: ['starbucks', 'starbuck', 'ستاربكس'],
  brews: ['brews'],
  shakeshack: ['shakeshack', 'shake'],
  zuma: ['zuma'],
  carrefour: ['carrefour', 'carefour', 'carrfour', 'carrefor', 'كارفور', 'कैरेफोर'],
  lulu: ['lulu', 'لولو'],
  spinneys: ['spinneys', 'spinney'],
  unioncoop: ['unioncoop', 'coop'],
  waitrose: ['waitrose'],
  careem: ['careem', 'kareem', 'كريم'],
  uber: ['uber'],
  salik: ['salik', 'سالك'],
  enoc: ['enoc'],
  adnoc: ['adnoc'],
  nol: ['nol'],
  amazon: ['amazon', 'amazn', 'amazone', 'أمازون', 'امازون'],
  noon: ['noon', 'نون'],
  ikea: ['ikea'],
  sharafdg: ['sharaf', 'sharafdg'],
  dkny: ['dkny'],
  dewa: ['dewa', 'ديوا'],
  du: ['du'],
  etisalat: ['etisalat', 'اتصالات'],
  netflix: ['netflix', 'نتفلكس'],
  spotify: ['spotify'],
};

const MONTH_TOKENS: Record<string, number> = {};
{
  const en = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const short = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const ar = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const hi = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्तूबर', 'नवंबर', 'दिसंबर'];
  [en, short, ar, hi].forEach((list) => list.forEach((name, i) => { MONTH_TOKENS[name] = i; }));
}

/* -------------------------------- periods -------------------------------- */

const THIS_MONTH_TERMS = ['this month', 'current month', 'month to date', 'mtd', 'هذا الشهر', 'الشهر الحالي', 'इस महीने', 'इस माह', 'اس مہینے', 'اس ماہ'];
const LAST_MONTH_TERMS = ['last month', 'previous month', 'الشهر الماضي', 'الشهر السابق', 'पिछले महीने', 'पिछले माह', 'پچھلے مہینے', 'گزشتہ ماہ'];

function extractPeriod(text: string, tokens: string[]): PeriodRef | undefined {
  const saysLast = LAST_MONTH_TERMS.some((x) => text.includes(x));
  const saysThis = THIS_MONTH_TERMS.some((x) => text.includes(x));
  // "compare this month with last month" — the subject is this month; the
  // comparison baseline is always the preceding month inside query.ts.
  if (saysThis) return THIS_MONTH();
  if (saysLast) return LAST_MONTH();

  if (/\byesterday\b|أمس|कल|کل/.test(text)) return dayPeriod(addDays(TODAY, -1), 'yesterday');
  if (/\btoday\b|اليوم|आज|آج/.test(text)) return dayPeriod(TODAY, 'today');
  if (/weekend|عطلة|الويكند|وييك|वीकेंड|ویک اینڈ/.test(text)) return weekendPeriod();
  if (/ramadan|رمضان|रमज़ान|رمضان/.test(text)) return sinceRamadanPeriod();
  if (/payday|pay day|last salary|since salary|الراتب|पेडे|तनख्वाह|تنخواہ/.test(text)) return sincePaydayPeriod('2026-07-25');
  if (/last week|الأسبوع الماضي|पिछले हफ्ते/.test(text)) {
    return rangePeriod('last week', addDays(TODAY, -13), addDays(TODAY, -7));
  }
  if (/this week|هذا الأسبوع|इस हफ्ते/.test(text)) {
    return rangePeriod('this week', addDays(TODAY, -6), TODAY);
  }
  if (/last (?:6|six) months|آخر ستة أشهر/.test(text)) {
    return rangePeriod('the last 6 months', `${addMonths(monthKey(TODAY), -6)}-01`, TODAY);
  }
  if (/this year|هذا العام|इस साल/.test(text)) {
    return rangePeriod('this year', '2026-01-01', TODAY);
  }

  for (const tok of tokens) {
    if (tok in MONTH_TOKENS) {
      const mi = MONTH_TOKENS[tok];
      const thisYear = Number(TODAY.slice(0, 4));
      const candidate = `${thisYear}-${String(mi + 1).padStart(2, '0')}`;
      const mk = candidate <= monthKey(TODAY) ? candidate : `${thisYear - 1}-${String(mi + 1).padStart(2, '0')}`;
      return monthPeriod(mk);
    }
  }
  return undefined;
}

function extractCategory(text: string, tokens: string[]): Category | undefined {
  // International before Local so "international transfer" is not read as "transfer".
  const order: Category[] = ['International transfer', 'Groceries', 'Dining', 'Transport', 'Shopping', 'Utilities', 'Cash withdrawal', 'Local transfers', 'Income'];
  for (const c of order) {
    for (const term of CATEGORY_LEXICON[c]) {
      if (term.includes(' ') ? text.includes(term) : fuzzyHas(tokens, term)) return c;
    }
  }
  return undefined;
}

function extractMerchant(text: string, tokens: string[]): { key: string; name: string } | undefined {
  for (const [key, aliases] of Object.entries(MERCHANT_ALIASES)) {
    for (const alias of aliases) {
      const hit = alias.includes(' ') || alias.length < 3 ? text.includes(` ${alias} `) || text.endsWith(` ${alias}`) : fuzzyHas(tokens, alias);
      if (hit) {
        const meta = MERCHANTS.find((m) => m.key === key)!;
        return { key, name: meta.name };
      }
    }
  }
  return undefined;
}

function extractAmounts(text: string): { amountMin?: number; amountMax?: number } {
  const n = (s: string) => Number(s.replace(/,/g, ''));
  const above = text.match(/(?:above|over|more than|greater than|bigger than|larger than|>|أكثر من|से ज़्यादा|سے زیادہ)\s*(?:aed|درهم|dhs)?\s*([\d,]+(?:\.\d+)?)/);
  const below = text.match(/(?:below|under|less than|smaller than|<|أقل من|से कम|سے کم)\s*(?:aed|درهم|dhs)?\s*([\d,]+(?:\.\d+)?)/);
  return { amountMin: above ? n(above[1]) : undefined, amountMax: below ? n(below[1]) : undefined };
}

/* ------------------------------ intent signals ------------------------------ */

interface Signal {
  intent: Intent;
  weight: number;
  test: RegExp;
  name: string;
}

const SIGNALS: Signal[] = [
  // complaint / dispute — checked first and weighted to dominate
  { intent: 'complaint', weight: 0.9, name: 'dispute_phrase', test: /never made|didn'?t make|did not make|don'?t recognis|do not recognis|unauthoris|unauthoriz|fraud|scam|dispute|charged twice|double charged|wrong charge|not mine|لم أقم بهذه|احتيال|मैंने नहीं किया|धोखाधड़ी/ },
  { intent: 'complaint', weight: 0.35, name: 'complaint_tone', test: /complain|refund|reverse this|cancel this charge/ },

  // greeting
  { intent: 'greeting', weight: 0.85, name: 'greeting', test: /^(hi|hey|hello|yo|salam|assalam|as-salam|good morning|good evening|مرحبا|السلام عليكم|नमस्ते|ہیلو)\b/ },

  // the deposit side: idle balances, interest, savings rate
  { intent: 'growSavings', weight: 0.95, name: 'idle_cash', test: /idle cash|idle money|my savings (?:earn|rate|account)|interest (?:rate|saver|on my)|earning on my|what (?:is|are) my savings|savings account|put my money to work|make my savings|أموالي الخاملة|الفائدة|حساب التوفير|बेकार पड़ी|ब्याज|بچت اکاؤنٹ/ },

  // "what else went on groceries?" — the rest of a category the customer is in
  { intent: 'categorySpend', weight: 0.6, name: 'what_else_on', test: /what else (?:went|goes) on|what else did i spend|rest of my|anything else on/ },

  // "how do I save money?" — earn more on the same spend, then spend less
  { intent: 'saveMoney', weight: 0.95, name: 'save_full', test: /full breakdown|show me everything|التفاصيل الكاملة|पूरा ब्यौरा/ },
  { intent: 'saveMoney', weight: 0.95, name: 'save_money', test: /save (?:more )?(?:money|on my|on what)|how (?:can|do) i save|save on my spend|spend less|reduce (?:my )?spending|cut (?:back|down)|cheaper|get more back|earn more (?:back|on)|make my money work|maximis|maximiz|optimis(?:e|ing) my spend|better value|كيف أوفر|توفير|कैसे बचा|बचत|پیسے بچا/ },

  // briefing — one intent, two cadences
  { intent: 'briefing', weight: 0.95, name: 'briefing', test: /morning briefing|daily briefing|my briefing|brief me|weekly recap|week in review|how was my week|how(?:'s| is| has) my (?:week|month) (?:been|going)|catch me up|إحاطة|ملخص أسبوعي|साप्ताहिक सारांश/ },


  // spending alerts — the same intent as "find duplicate charges" and "scan my transactions"
  { intent: 'spendingAlerts', weight: 0.95, name: 'alerts', test: /spending alerts?|anything (?:unusual|odd|wrong|suspicious)|find duplicate|duplicate charges?|charged twice|scan my transactions|check my transactions|anything i should worry|تنبيهات|कुछ असामान्य/ },

  // subscriptions
  { intent: 'subscriptions', weight: 0.95, name: 'subs', test: /subscriptions?|recurring (?:charges?|payments?)|what am i subscribed|analyse my subs|analyze my subs|اشتراكات|सब्सक्रिप्शन/ },

  // spending patterns — concentration, payday timing, rising streaks
  { intent: 'patterns', weight: 0.95, name: 'concentration', test: /concentrat|few (?:places|merchants)|most of my spending go|top (?:3|three) merchants|spread out|تركّز|कहाँ केंद्रित/ },
  { intent: 'patterns', weight: 0.95, name: 'timing_pattern', test: /when do i spend|after (?:my )?(?:salary|payday)|payday|pay day|spending timing|start of the month|توقيت الإنفاق|कब खर्च/ },
  { intent: 'patterns', weight: 0.95, name: 'streak_pattern', test: /creeping up|creep up|rising|going up over|which category is growing|drift|streak|أي فئة ترتفع|कौन सी श्रेणी बढ़/ },

  // health score
  { intent: 'healthScore', weight: 0.95, name: 'health', test: /how am i doing|financial health|health score|am i doing (?:well|ok|alright)|rate my finances|كيف حالي ماليا|मेरी वित्तीय सेहत/ },

  // money personality
  { intent: 'personality', weight: 0.95, name: 'personality', test: /money personality|spending personality|what kind of spender|my financial personality|شخصيتي المالية|मेरा पैसा व्यक्तित्व/ },

  // card recommendation
  { intent: 'cardAdvice', weight: 0.95, name: 'card_advice', test: /which card|what card|best card|right card|card (?:is |would be )?best|recommend(?:ation)?.{0,20}card|compare (?:my |the )?cards|card (?:for|suits|suit) (?:me|my|dining|groceries|travel|shopping)|should i (?:get|apply for|take).{0,20}card|upgrade my card|new credit card|credit card (?:for|options|choices)|أي بطاقة|بطاقة ائتمان|कौन सा कार्ड|क्रेडिट कार्ड|کون سا کارڈ/ },
  { intent: 'cardAdvice', weight: 0.6, name: 'card_named', test: /\bsolitaire\b|platinum privilege|plat priv|noon card|cashback card|سوليتير|بلاتينيوم/ },

  // balance / servicing
  { intent: 'balance', weight: 0.9, name: 'balance', test: /balance|how much do i have|how much money do i have|in my account|رصيد|رصيدي|बैलेंस|शेष|بیلنس/ },

  // out of scope
  { intent: 'outOfScope', weight: 0.95, name: 'advice', test: /should i invest|invest in|investment advice|buy (?:gold|stocks|shares|crypto|bitcoin)|stock market|portfolio advice|is it a good time to|predict|forecast my|tax advice|mortgage advice|هل أستثمر|निवेश/ },

  // discover
  { intent: 'discover', weight: 0.9, name: 'discover', test: /anything interesting|anything i should know|what should i know|surprise me|any insights|tell me something|show me insights|هل هناك شيء|कुछ दिलचस्प/ },

  // decomposition
  { intent: 'decomposition', weight: 0.85, name: 'why', test: /^why\b|\bwhy was\b|\bwhy is\b|\bwhy did\b|what drove|what caused|explain (?:my|the)|so expensive|so high|لماذا|क्यों|کیوں/ },

  // comparison
  { intent: 'periodComparison', weight: 0.85, name: 'compare', test: /compare|comparison|versus|\bvs\b|against last|compared to|قارن|मुकाबले|तुलना/ },

  // frequency
  { intent: 'frequency', weight: 0.9, name: 'howmany', test: /how many times|how often|number of times|how many visits|visit count|كم مرة|कितनी बार|کتنی بار/ },

  // amount filter
  { intent: 'amountFilter', weight: 0.85, name: 'threshold', test: /(?:above|over|more than|greater than|below|under|less than)\s*(?:aed|dhs)?\s*[\d,]+/ },

  // anomaly
  { intent: 'anomaly', weight: 0.85, name: 'anomaly', test: /unusual|weird|strange|anomal|duplicate|charged twice|out of the ordinary|غير معتاد|असामान्य/ },

  // "show those transactions" — the chip the assistant itself offers
  { intent: 'listTransactions', weight: 0.92, name: 'show_those', test: /\bshow (?:me )?(?:those|them|these)\b|\blist (?:those|them|these)\b|\bsee (?:those|them|these)\b|\bshow the transactions\b|أظهر تلك|وہ دکھاؤ|वे लेन-देन/ },

  // "which merchants?" — breaks the current scope down by merchant
  { intent: 'topRanking', weight: 0.92, name: 'which_merchants', test: /which merchants?|what merchants?|which (?:shops?|stores?)|top merchants|which places|أي المتاجر|कौन-सी दुकानें|कौन सी दुकानें/ },

  // ranking / breakdown
  { intent: 'topRanking', weight: 0.9, name: 'money_go', test: /where did my money go|where does my money go|where is my money going|breakdown|break it down|أين ذهبت أموالي|मेरा पैसा कहाँ/ },
  { intent: 'topRanking', weight: 0.9, name: 'spend_most', test: /spend the most|spent the most|biggest (?:category|spend)|top (?:categories|category|spend|merchants)|largest (?:category|spend)|أكثر ما أنفقت|सबसे ज़्यादा/ },

  // generic spend questions
  { intent: 'categorySpend', weight: 0.55, name: 'how_much_spend', test: /how much (?:did|have) i (?:spend|spent)|how much did i pay|what did i spend|my spending on|i spent on|كم صرفت|كم أنفقت|कितना खर्च|کتنا خرچ/ },
  { intent: 'merchantSpend', weight: 0.5, name: 'show_orders', test: /show (?:me )?my|my orders|orders at|list my|transactions at|أظهر|दिखाओ|دکھاؤ/ },
  { intent: 'timeWindowSpend', weight: 0.5, name: 'window_spend', test: /what did i spend|how much did i spend|total spend|my spend/ },
];

/* --------------------------------- main --------------------------------- */

export function interpret(raw: string, session?: SessionState): Interpretation {
  const language = detectLanguage(raw);
  const text = normalise(raw);
  const tokens = text.split(' ').filter(Boolean);

  const scores = new Map<Intent, number>();
  const matched: string[] = [];
  for (const s of SIGNALS) {
    if (s.test.test(text)) {
      scores.set(s.intent, (scores.get(s.intent) ?? 0) + s.weight);
      matched.push(s.name);
    }
  }

  const period = extractPeriod(text, tokens);
  const category = extractCategory(text, tokens);
  const merchant = extractMerchant(text, tokens);
  const { amountMin, amountMax } = extractAmounts(text);

  if (merchant) { scores.set('merchantSpend', (scores.get('merchantSpend') ?? 0) + 0.4); matched.push(`merchant:${merchant.key}`); }
  if (category) { scores.set('categorySpend', (scores.get('categorySpend') ?? 0) + 0.35); matched.push(`category:${category}`); }
  if (period) matched.push(`period:${period.label}`);
  if (amountMin !== undefined || amountMax !== undefined) {
    scores.set('amountFilter', (scores.get('amountFilter') ?? 0) + 0.3);
  }

  // A merchant plus an explicit "how many times" is frequency, not spend.
  if (scores.has('frequency') && merchant) scores.set('frequency', (scores.get('frequency') ?? 0) + 0.3);

  const entities: Entities = {
    category,
    merchant: merchant?.name,
    merchantKey: merchant?.key,
    period,
    amountMin,
    amountMax,
  };

  let best: Intent = 'unknown';
  let bestScore = 0;
  for (const [intent, score] of scores) {
    if (score > bestScore) { best = intent; bestScore = score; }
  }

  const inherited: string[] = [];

  // Short follow-ups ("and June?", "و يونيو؟") inherit the previous scope.
  const isFollowUp = tokens.length <= 4 && period && !category && !merchant && bestScore < 0.6;
  if (isFollowUp && session?.lastScope) {
    // Inherit a merchant OR a category, never both: their intersection is
    // usually empty (Talabat ∩ Shopping) and would answer nothing.
    const merchantLed = session.lastIntent === 'merchantSpend'
      || (session.lastIntent === 'frequency' && Boolean(session.lastScope.merchant));
    if (merchantLed && session.lastScope.merchant) {
      entities.merchant = session.lastScope.merchant;
      entities.merchantKey = session.lastScope.merchantKey;
      inherited.push('merchant');
    } else if (session.lastScope.category) {
      entities.category = session.lastScope.category;
      inherited.push('category');
    }
    best = session.lastIntent === 'decomposition' ? 'decomposition'
      : entities.merchant ? 'merchantSpend'
        : entities.category ? 'categorySpend' : 'timeWindowSpend';
    bestScore = 0.74;
    matched.push('followUp:inheritedScope');
  }

  // Missing period inherits the previous one, then falls back to this month.
  if (!entities.period) {
    if (session?.lastScope.period && ['categorySpend', 'merchantSpend', 'decomposition', 'frequency', 'amountFilter', 'topRanking', 'anomaly', 'listTransactions'].includes(best)) {
      entities.period = session.lastScope.period;
      inherited.push('period');
    } else {
      entities.period = THIS_MONTH();
    }
  }

  // "Why was July so expensive" inherits the category the user was last looking
  // at. Decomposition is a category-level analysis, so any inherited merchant is
  // dropped here rather than narrowing the query to nothing.
  if (best === 'decomposition') {
    if (!entities.category && !entities.merchant && session?.lastScope.category) {
      entities.category = session.lastScope.category;
      inherited.push('category');
    }
    if (inherited.includes('merchant')) {
      delete entities.merchant;
      delete entities.merchantKey;
      inherited.splice(inherited.indexOf('merchant'), 1);
    }
  }

  if (best === 'topRanking') {
    entities.variant = /which merchants?|what merchants?|which (?:shops?|stores?)|top merchants|which places|أي المتاجر|कौन-सी दुकानें|कौन सी दुकानें/.test(text)
      ? 'merchants'
      : /where did my money go|where does my money go|breakdown|أين ذهبت|कहाँ गया/.test(text)
        ? 'breakdown'
        : 'ranking';
  }

  // Both of these are follow-ups by nature: they refine whatever the customer
  // was just looking at, so they inherit its scope rather than resetting it.
  if (best === 'listTransactions' || (best === 'topRanking' && entities.variant === 'merchants')) {
    if (!entities.category && session?.lastScope.category) {
      entities.category = session.lastScope.category;
      inherited.push('category');
    }
    if (!entities.merchant && session?.lastScope.merchant) {
      entities.merchant = session.lastScope.merchant;
      entities.merchantKey = session.lastScope.merchantKey;
      inherited.push('merchant');
    }
  }

  if (best === 'saveMoney' && /full breakdown|show me everything|the detail|in full|breakdown|التفاصيل الكاملة|पूरा ब्यौरा/.test(text)) {
    entities.variant = 'breakdown';
  }

  if (best === 'saveMoney' && !category && /\bdining\b|\brestaurants?\b|\beating out\b/.test(text)) {
    entities.category = 'Dining';
  }

  if (best === 'patterns') {
    entities.patternKind = /when do i spend|salary|payday|pay day|timing|توقيت|कब खर्च/.test(text)
      ? 'timing'
      : /creep|rising|growing|drift|streak|ترتفع|बढ़/.test(text)
        ? 'streak'
        : 'concentration';
  }

  if (best === 'briefing') {
    entities.cadence = /week|أسبوع|हफ्ते|साप्ताहिक/.test(text) ? 'week' : 'day';
  }

  // Naming a finding bypasses de-duplication: asking for the duplicate by name
  // should show the duplicate, even if the briefing mentioned it already.
  if (best === 'spendingAlerts' || best === 'subscriptions' || best === 'discover') {
    if (/duplicate|twice/.test(text)) entities.namedFinding = 'duplicate';
    else if (/price|went up|more expensive|increase/.test(text)) entities.namedFinding = 'priceCreep';
    else if (/unusual|anomal|odd|suspicious/.test(text)) entities.namedFinding = 'anomaly';
  }

  if (best === 'cardAdvice') {
    const named: [RegExp, CardId][] = [
      [/\bsolitaire\b|سوليتير/, 'solitaire_card'],
      [/platinum privilege|plat priv|بلاتينيوم/, 'platinum_privilege_card'],
      [/noon card|بطاقة نون/, 'noon_card'],
      [/cashback card/, 'cashback_card'],
    ];
    for (const [re, id] of named) {
      if (re.test(text)) { entities.cardId = id; matched.push(`card:${id}`); break; }
    }
    // A category in a card question focuses the ranking on that category.
    if (!category && /\bdining\b|\beating out\b|\brestaurants?\b/.test(text)) entities.category = 'Dining';
  }

  if (best === 'outOfScope') {
    entities.topic = /gold|ذهب|सोना/.test(text) ? 'gold'
      : /crypto|bitcoin/.test(text) ? 'crypto'
        : /stock|shares|equity/.test(text) ? 'stocks' : 'investments';
  }

  let confidence = Math.min(0.98, Math.round(bestScore * 100) / 100);

  if (best === 'unknown' || confidence < 0.45) {
    const hasEntity = Boolean(category || merchant || amountMin || amountMax);
    if (hasEntity) {
      return {
        intent: 'clarify',
        entities,
        language,
        confidence: Math.max(confidence, 0.3),
        inherited,
        matchedSignals: matched,
      };
    }
    return { intent: 'unknown', entities, language, confidence, inherited, matchedSignals: matched };
  }

  // A merchant beats a category when both matched (e.g. "Talabat orders" is Dining too).
  if (best === 'categorySpend' && merchant && (scores.get('merchantSpend') ?? 0) >= (scores.get('categorySpend') ?? 0) - 0.05) {
    best = 'merchantSpend';
  }

  if (best === 'categorySpend' && !category && !merchant) best = 'timeWindowSpend';
  if (best === 'timeWindowSpend' && category) best = 'categorySpend';
  if (best === 'merchantSpend' && !merchant) best = category ? 'categorySpend' : 'timeWindowSpend';

  confidence = Math.min(0.98, confidence);
  return { intent: best, entities, language, confidence, inherited, matchedSignals: matched };
}
