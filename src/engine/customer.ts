import type { Customer, Eligibility, Holding } from '../types';

/** The demo "today". Everything in the prototype is anchored to this date. */
export const TODAY = '2026-08-09';

/**
 * PLACEHOLDER — replace with published Mashreq Cashback Card terms before any external use.
 * These are illustrative rates used only to demonstrate the computation path.
 */
export const PRODUCT_TERMS = {
  cashbackCard: {
    name: 'Mashreq Cashback Card',
    /** PLACEHOLDER — replace with published Mashreq Cashback Card terms before any external use. */
    publishedRate: 0.04,
    /** PLACEHOLDER — replace with published Mashreq Cashback Card terms before any external use. */
    publishedMonthlyCap: 200,
    /** PLACEHOLDER — replace with published Mashreq Cashback Card terms before any external use. */
    acceleratedCategories: ['Groceries', 'Dining'] as const,
  },
  multiCurrency: {
    name: 'Mashreq Global Account',
    /** PLACEHOLDER — replace with published Mashreq FX margin before any external use. */
    fxMarginSaved: 0.025,
  },
  savingsGoal: {
    name: 'Mashreq Savings Goal',
    /** PLACEHOLDER — replace with published Mashreq profit rate before any external use. */
    annualRate: 0.0325,
  },
} as const;

export const DEFAULT_ELIGIBILITY: Eligibility = {
  salaryVerified: true,
  creditPolicyPass: true,
  affordabilityPass: true,
};

export const ACCOUNTS = [
  {
    id: 'acc-saver',
    name: 'Interest saver account',
    number: '019200134501',
    availableBalance: 21450.0,
    currentBalance: 21450.0,
    kind: 'saver' as const,
  },
  {
    id: 'acc-savings',
    name: 'NEO Plus Savings Account',
    number: '019010530840',
    availableBalance: 18970.15,
    currentBalance: 18970.15,
    kind: 'savings' as const,
  },
  {
    id: 'acc-current',
    name: 'NEO Plus Current Account',
    number: '019010530112',
    availableBalance: 7900.0,
    currentBalance: 7485.45,
    kind: 'current' as const,
  },
];

/**
 * Holdings reflect the RECOVER story by default: the customer *has* the
 * Cashback Card but routes everyday spend through debit and a classic credit
 * card. Toggling `cashback_card` off in the presenter panel flips the same
 * ledger evidence from a RECOVER offer to an UPGRADE offer.
 */
export const DEFAULT_HOLDINGS: Holding[] = [
  'current_account',
  'savings_account',
  'interest_saver',
  'debit_card',
  'classic_credit_card',
  'cashback_card',
];

export const CARD_LAST4 = {
  debit: '4417',
  classicCredit: '8802',
  /** the held-but-unused product at the centre of the RECOVER archetype */
  cashback: '6193',
};

export function makeCustomer(
  overrides: { holdings?: Holding[]; eligibility?: Partial<Eligibility> } = {},
): Customer {
  return {
    fullName: 'Sharath Chandra Reddy Kancharla',
    firstName: 'Sharath',
    initials: 'SK',
    accounts: ACCOUNTS,
    holdings: overrides.holdings ?? DEFAULT_HOLDINGS,
    eligibility: { ...DEFAULT_ELIGIBILITY, ...overrides.eligibility },
    cashbackCardLast4: CARD_LAST4.cashback,
    salaryDayOfMonth: 25,
  };
}

export const CUSTOMER: Customer = makeCustomer();
