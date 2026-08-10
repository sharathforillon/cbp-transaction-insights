import type { Language } from '../types';

const nf0 = new Intl.NumberFormat('en-AE', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('en-AE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Numerals stay Western Arabic in every language, per the brief. */
export function num(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return Number.isInteger(rounded) ? nf0.format(rounded) : nf2.format(rounded);
}

const CURRENCY_SUFFIX: Record<Language, string | null> = {
  en: null,
  hi: null,
  ar: 'درهم',
  ur: 'درہم',
};

export function money(n: number, lang: Language = 'en'): string {
  const suffix = CURRENCY_SUFFIX[lang];
  return suffix ? `${num(n)} ${suffix}` : `AED ${num(n)}`;
}

/**
 * Interest rates keep two decimals. 6.25% must never round to 6.3% — a
 * headline rate is a promise, not an approximation.
 */
export function ratePct(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return `${Number.isInteger(rounded) ? rounded : String(rounded)}%`;
}

export function pct(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}

export function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

export const isRTL = (lang: Language) => lang === 'ar' || lang === 'ur';

export const fontClassFor = (lang: Language) =>
  lang === 'ar' || lang === 'ur' ? 'font-ar' : lang === 'hi' ? 'font-hi' : 'font-sans';
