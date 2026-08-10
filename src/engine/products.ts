/* ------------------------------------------------------------------ *
 * products.ts — the credit card catalogue.
 *
 * ⚠ EVERY RATE, CAP AND FEE BELOW IS A PLACEHOLDER.
 *   Replace with published Mashreq card terms before any external use.
 *   They exist so the matching engine has something to compute with; the
 *   *mechanism* is the deliverable, the numbers are parameters.
 *
 * The engine reads these declaratively — add a card here and it enters
 * the comparison with no other code change.
 * ------------------------------------------------------------------ */

import type { CardId, Category, Holding } from '../types';
import { PRODUCT_TERMS } from './customer';

export interface CardProduct {
  id: CardId;
  holding: Holding;
  name: string;
  shortName: string;
  tagline: string;
  /** PLACEHOLDER — replace with published Mashreq card terms before any external use. */
  earn: {
    /** accelerated rates by category */
    categories: Partial<Record<Category, number>>;
    /** rate applied to every other card-eligible category */
    base: number;
    /** monthly ceiling on the accelerated tiers; null means uncapped */
    monthlyCapAccelerated: number | null;
  };
  /** merchant-specific accelerator, e.g. the Noon card at noon.com */
  merchantEarn?: { merchantKey: string; label: string; rate: number };
  /** PLACEHOLDER — replace with published Mashreq card terms before any external use. */
  annualFee: number;
  /** PLACEHOLDER — replace with published Mashreq eligibility criteria before any external use. */
  minMonthlySalary: number;
  /** non-cash benefits, listed but never added to the modelled value */
  perks: string[];
  gradient: [string, string];
  ink: 'light' | 'dark';
}

/** Categories a credit card can actually earn on. Cash and transfers cannot. */
export const CARD_ELIGIBLE_CATEGORIES: Category[] = [
  'Groceries', 'Dining', 'Transport', 'Shopping', 'Utilities',
];

export const CARDS: CardProduct[] = [
  {
    id: 'cashback_card',
    holding: 'cashback_card',
    name: PRODUCT_TERMS.cashbackCard.name,
    shortName: 'Cashback Card',
    tagline: 'Straight cashback, no annual fee',
    // The one card that also drives the RECOVER/UPGRADE archetypes, so its
    // terms come from PRODUCT_TERMS rather than being restated here.
    earn: {
      categories: Object.fromEntries(
        PRODUCT_TERMS.cashbackCard.acceleratedCategories.map((c) => [c, PRODUCT_TERMS.cashbackCard.publishedRate]),
      ) as Partial<Record<Category, number>>,
      base: 0.01,
      monthlyCapAccelerated: PRODUCT_TERMS.cashbackCard.publishedMonthlyCap,
    },
    annualFee: 0,
    minMonthlySalary: 5000,
    perks: ['No annual fee, for life', 'Cashback credited monthly', 'Buy 1 Get 1 on cinema tickets'],
    gradient: ['#F05A1E', '#FBA919'],
    ink: 'light',
  },
  {
    id: 'noon_card',
    holding: 'noon_card',
    name: 'Mashreq noon Credit Card',
    shortName: 'noon Card',
    tagline: 'Built around noon.com and noon Minutes',
    earn: {
      categories: { Shopping: 0.02, Groceries: 0.02 },
      base: 0.01,
      monthlyCapAccelerated: 150,
    },
    merchantEarn: { merchantKey: 'noon', label: 'noon.com', rate: 0.05 },
    annualFee: 0,
    minMonthlySalary: 5000,
    perks: ['noon credit earned instantly', 'Free noon VIP delivery', 'No annual fee'],
    gradient: ['#FEEE00', '#F3D000'],
    ink: 'dark',
  },
  {
    id: 'platinum_privilege_card',
    holding: 'platinum_privilege_card',
    name: 'Mashreq Platinum Privilege Credit Card',
    shortName: 'Platinum Privilege',
    tagline: 'Everyday rewards with dining and travel extras',
    earn: {
      categories: { Dining: 0.03, Transport: 0.03, Groceries: 0.02 },
      base: 0.015,
      monthlyCapAccelerated: 300,
    },
    annualFee: 525,
    minMonthlySalary: 15000,
    perks: ['Buy 1 Get 1 at 300+ UAE restaurants', '4 airport lounge visits a year', 'Complimentary valet parking'],
    gradient: ['#5A6472', '#2C333D'],
    ink: 'light',
  },
  {
    id: 'solitaire_card',
    holding: 'solitaire_card',
    name: 'Mashreq Solitaire Credit Card',
    shortName: 'Solitaire',
    tagline: 'Highest travel and everyday earn rates',
    earn: {
      categories: { Transport: 0.05, Dining: 0.03 },
      base: 0.02,
      monthlyCapAccelerated: 500,
    },
    annualFee: 1500,
    minMonthlySalary: 25000,
    perks: [
      'Unlimited airport lounge access worldwide',
      'Complimentary golf at leading UAE courses',
      '24/7 concierge and airport transfers',
    ],
    gradient: ['#0F2340', '#24507F'],
    ink: 'light',
  },
];

export const CARD_BY_ID: Record<CardId, CardProduct> = Object.fromEntries(
  CARDS.map((c) => [c.id, c]),
) as Record<CardId, CardProduct>;

/** How many complete months of history the matcher models over. */
export const MATCH_WINDOW_MONTHS = 6;

/* ------------------------------ deposit side ------------------------------ */

/**
 * The Interest Saver. The headline rate is conditional on the salary landing
 * with the bank — which is a fact we can read off the ledger rather than ask
 * the customer to assert.
 *
 * PLACEHOLDER — replace with published Mashreq Interest Saver terms before any
 * external use.
 */
export const INTEREST_SAVER = {
  name: 'Mashreq Interest Saver Account',
  shortName: 'Interest Saver',
  holding: 'interest_saver' as Holding,
  /** PLACEHOLDER — published rate when the salary is credited to Mashreq. */
  rateWithSalary: 0.0625,
  /** PLACEHOLDER — published rate without a salary transfer. */
  rateWithoutSalary: 0.05,
  gradient: ['#0E7C5A', '#14B37D'] as [string, string],
  ink: 'light' as const,
  perks: [
    'Interest calculated daily, paid monthly',
    'No lock-in — withdraw whenever you need it',
    'Rate uplift applied automatically while the salary lands with Mashreq',
  ],
};

/** Accounts that pay nothing, so a balance sitting in one is a real cost. */
export const NON_EARNING_ACCOUNT_KINDS = ['savings'] as const;
