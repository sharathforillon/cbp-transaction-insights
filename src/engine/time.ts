import type { Language, PeriodRef } from '../types';
import { TODAY } from './customer';

export const MONTH_NAMES: Record<Language, string[]> = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्तूबर', 'नवंबर', 'दिसंबर'],
  ur: ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'],
};

const SHORT_MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const monthKey = (iso: string) => iso.slice(0, 7);
export const monthIndex = (mk: string) => Number(mk.slice(5, 7)) - 1;
export const yearOf = (mk: string) => Number(mk.slice(0, 4));

export function addMonths(mk: string, delta: number): string {
  const y = yearOf(mk);
  const mi = monthIndex(mk) + delta;
  const ny = y + Math.floor(mi / 12);
  const nm = ((mi % 12) + 12) % 12;
  return `${ny}-${String(nm + 1).padStart(2, '0')}`;
}

export function lastDayOf(mk: string): number {
  return new Date(yearOf(mk), monthIndex(mk) + 1, 0).getDate();
}

export function shortMonthLabel(mk: string): string {
  return SHORT_MONTH[monthIndex(mk)];
}

export function monthLabel(mk: string, lang: Language = 'en'): string {
  return MONTH_NAMES[lang][monthIndex(mk)];
}

export function addDays(iso: string, delta: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function dayOfWeek(iso: string): number {
  return new Date(iso + 'T00:00:00Z').getUTCDay();
}

export function isWeekendDay(iso: string): boolean {
  const d = dayOfWeek(iso);
  return d === 0 || d === 6;
}

export function formatDay(iso: string, lang: Language = 'en'): string {
  const d = Number(iso.slice(8, 10));
  const mk = monthKey(iso);
  return lang === 'en' ? `${d} ${shortMonthLabel(mk)}` : `${d} ${monthLabel(mk, lang)}`;
}

export function formatFullDate(iso: string): string {
  return `${String(Number(iso.slice(8, 10))).padStart(2, '0')} ${shortMonthLabel(monthKey(iso))} ${iso.slice(0, 4)}`;
}

/* ------------------------------ period builders ------------------------------ */

export function monthPeriod(mk: string, lang: Language = 'en'): PeriodRef {
  const partial = mk === monthKey(TODAY);
  const to = partial ? TODAY : `${mk}-${String(lastDayOf(mk)).padStart(2, '0')}`;
  return {
    label: monthLabel(mk, lang),
    from: `${mk}-01`,
    to,
    partial,
    kind: 'month',
  };
}

export const THIS_MONTH = () => monthPeriod(monthKey(TODAY));
export const LAST_MONTH = () => monthPeriod(addMonths(monthKey(TODAY), -1));

export function rangePeriod(label: string, from: string, to: string, kind: PeriodRef['kind'] = 'range'): PeriodRef {
  return { label, from, to, partial: to === TODAY, kind };
}

/** The most recent Saturday–Sunday pair on or before today (UAE weekend). */
export function weekendPeriod(): PeriodRef {
  let sunday = TODAY;
  while (dayOfWeek(sunday) !== 0) sunday = addDays(sunday, -1);
  const saturday = addDays(sunday, -1);
  return { label: 'the weekend', from: saturday, to: sunday, partial: sunday === TODAY, kind: 'weekend' };
}

/** Ramadan 1447 AH began on 18 February 2026. */
export const RAMADAN_START = '2026-02-18';

export function sinceRamadanPeriod(): PeriodRef {
  return { label: 'since Ramadan', from: RAMADAN_START, to: TODAY, partial: true, kind: 'sinceEvent' };
}

export function sincePaydayPeriod(lastSalaryDate: string): PeriodRef {
  return { label: 'since your last salary', from: lastSalaryDate, to: TODAY, partial: true, kind: 'sinceEvent' };
}

export function dayPeriod(iso: string, label: string): PeriodRef {
  return { label, from: iso, to: iso, partial: iso === TODAY, kind: 'day' };
}

/** The N complete calendar months immediately before `mk`. */
export function baselineMonths(mk: string, n = 6): string[] {
  const out: string[] = [];
  for (let i = n; i >= 1; i--) out.push(addMonths(mk, -i));
  return out;
}

/** The last N months up to and including `mk`, for the inline chart. */
export function trailingMonths(mk: string, n = 6): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(addMonths(mk, -i));
  return out;
}
