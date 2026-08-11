import type { Category } from '../types';

/** What a subscription is *for* — two of the same kind is money wasted. */
export type ServiceKind = 'music' | 'video' | 'fitness' | 'cloud' | 'retail' | 'transport';

export interface MerchantMeta {
  key: string;
  name: string;
  category: Category;
  /** set only on genuine recurring services */
  service?: ServiceKind;
  /** relative likelihood of being picked inside its category */
  pick: number;
  /** relative typical ticket size inside its category */
  size: number;
  /** brand chip colour, when the merchant has a recognisable one */
  chipBg?: string;
  chipFg?: string;
  /** single glyph used inside the avatar */
  glyph?: string;
}

export const MERCHANTS: MerchantMeta[] = [
  // Groceries
  { key: 'carrefour', name: 'Carrefour', category: 'Groceries', pick: 0.5, size: 1.0, chipBg: '#004E9E', chipFg: '#FFFFFF', glyph: 'C' },
  { key: 'lulu', name: 'Lulu Hypermarket', category: 'Groceries', pick: 0.2, size: 1.25 },
  { key: 'spinneys', name: 'Spinneys', category: 'Groceries', pick: 0.15, size: 1.1 },
  { key: 'unioncoop', name: 'Union Coop', category: 'Groceries', pick: 0.1, size: 0.9 },
  { key: 'waitrose', name: 'Waitrose', category: 'Groceries', pick: 0.05, size: 1.3 },

  // Dining
  { key: 'talabat', name: 'Talabat', category: 'Dining', pick: 0.28, size: 1.0, chipBg: '#FF5A00', chipFg: '#FFFFFF', glyph: 't' },
  { key: 'deliveroo', name: 'Deliveroo', category: 'Dining', pick: 0.14, size: 1.0, chipBg: '#00CCBC', chipFg: '#FFFFFF', glyph: 'd' },
  { key: 'starbucks', name: 'Starbucks', category: 'Dining', pick: 0.18, size: 0.35 },
  { key: 'brews', name: 'Brews & Co Cafe', category: 'Dining', pick: 0.12, size: 0.42 },
  { key: 'shakeshack', name: 'Shake Shack', category: 'Dining', pick: 0.16, size: 0.7 },
  { key: 'zuma', name: 'Zuma', category: 'Dining', pick: 0.12, size: 3.2 },

  // Transport
  { key: 'careem', name: 'Careem', category: 'Transport', pick: 0.3, size: 0.6, chipBg: '#3FB68B', chipFg: '#FFFFFF', glyph: 'c' },
  { key: 'uber', name: 'Uber', category: 'Transport', pick: 0.14, size: 0.7 },
  { key: 'salik', name: 'Salik', category: 'Transport', pick: 0.18, size: 0.5 },
  { key: 'enoc', name: 'ENOC', category: 'Transport', pick: 0.16, size: 1.6 },
  { key: 'adnoc', name: 'ADNOC', category: 'Transport', pick: 0.14, size: 1.6 },
  { key: 'nol', name: 'Nol recharge', category: 'Transport', pick: 0.08, size: 0.5 },

  // Shopping
  { key: 'amazon', name: 'Amazon.ae', category: 'Shopping', pick: 0.28, size: 1.0, chipBg: '#131A22', chipFg: '#FF9900', glyph: 'a' },
  { key: 'noon', name: 'Noon', category: 'Shopping', pick: 0.24, size: 0.8, chipBg: '#FEEE00', chipFg: '#1A1A1A', glyph: 'n' },
  { key: 'ikea', name: 'IKEA', category: 'Shopping', pick: 0.14, size: 1.6 },
  { key: 'sharafdg', name: 'Sharaf DG', category: 'Shopping', pick: 0.16, size: 1.8 },
  { key: 'dkny', name: 'DKNY', category: 'Shopping', pick: 0.18, size: 1.4 },

  // Utilities
  { key: 'dewa', name: 'DEWA', category: 'Utilities', pick: 0.28, size: 3.0 },
  { key: 'du', name: 'du', category: 'Utilities', pick: 0.2, size: 1.2 },
  { key: 'etisalat', name: 'Etisalat', category: 'Utilities', pick: 0.2, size: 1.4 },
  // pick: 0 — subscriptions are written as fixed monthly rows, never sampled
  { key: 'netflix', name: 'Netflix', category: 'Utilities', service: 'video', pick: 0, size: 0.35, chipBg: '#E50914', chipFg: '#FFFFFF', glyph: 'N' },
  { key: 'spotify', name: 'Spotify', category: 'Utilities', service: 'music', pick: 0, size: 0.2, chipBg: '#1DB954', chipFg: '#FFFFFF', glyph: 'S' },
  { key: 'anghami', name: 'Anghami', category: 'Utilities', service: 'music', pick: 0, size: 0.2, chipBg: '#8A2BE2', chipFg: '#FFFFFF', glyph: 'a' },
  { key: 'icloud', name: 'iCloud+', category: 'Utilities', service: 'cloud', pick: 0, size: 0.1, chipBg: '#3A3A3C', chipFg: '#FFFFFF', glyph: '☁' },
  { key: 'prime', name: 'Amazon Prime', category: 'Utilities', service: 'retail', pick: 0, size: 0.15, chipBg: '#131A22', chipFg: '#00A8E1', glyph: 'p' },
  { key: 'careemplus', name: 'Careem Plus', category: 'Utilities', service: 'transport', pick: 0, size: 0.4, chipBg: '#3FB68B', chipFg: '#FFFFFF', glyph: '+' },
  { key: 'fitnessfirst', name: 'Fitness First', category: 'Utilities', service: 'fitness', pick: 0, size: 2.6, chipBg: '#C8102E', chipFg: '#FFFFFF', glyph: 'F' },

  // Cash / transfers
  { key: 'atm', name: 'ATM Cash Withdrawal', category: 'Cash withdrawal', pick: 1, size: 1 },
  { key: 'tfr_ahmed', name: 'Transfer to Ahmed R.', category: 'Local transfers', pick: 0.4, size: 1 },
  { key: 'tfr_priya', name: 'Transfer to Priya M.', category: 'Local transfers', pick: 0.3, size: 1 },
  { key: 'tfr_rashid', name: 'Transfer to Rashid K.', category: 'Local transfers', pick: 0.3, size: 1 },
  { key: 'tfr_pak', name: 'Transfer to Pakistan', category: 'International transfer', pick: 0.5, size: 1 },
  { key: 'tfr_ind', name: 'Transfer to India', category: 'International transfer', pick: 0.5, size: 1 },

  // Income
  { key: 'salary', name: 'Salary Credit', category: 'Income', pick: 1, size: 1 },
];

export const MERCHANT_BY_KEY: Record<string, MerchantMeta> = Object.fromEntries(
  MERCHANTS.map((m) => [m.key, m]),
);

/** Deterministic tint for merchants without a brand colour. */
const TINTS = ['#E7EEF9', '#FDECE4', '#E8F5EE', '#F3ECF9', '#FBF0E1', '#E9F1F5'];
const TINT_FG = ['#2A5C9E', '#C25218', '#1E7C55', '#6B45A6', '#A9741C', '#3A6C86'];

export function avatarStyle(key: string): { bg: string; fg: string; glyph: string } {
  const m = MERCHANT_BY_KEY[key];
  if (m?.chipBg) return { bg: m.chipBg, fg: m.chipFg ?? '#FFFFFF', glyph: m.glyph ?? m.name[0] };
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  const i = h % TINTS.length;
  return { bg: TINTS[i], fg: TINT_FG[i], glyph: (m?.name ?? key)[0].toUpperCase() };
}

export const CATEGORIES: Category[] = [
  'Groceries',
  'Dining',
  'Transport',
  'Shopping',
  'Utilities',
  'Cash withdrawal',
  'Local transfers',
  'International transfer',
];
