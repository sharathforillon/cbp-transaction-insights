/* ------------------------------------------------------------------ *
 * idlecash.ts — the deposit side of the same intelligence.
 *
 * Spending optimisation is only half the answer. The other half is the
 * money that is already sitting still: balances parked in accounts that
 * pay nothing, and a monthly surplus that accumulates without ever being
 * put to work.
 *
 * The interesting part is the rate. The Interest Saver pays more when the
 * salary lands with the bank — and whether it does is a *fact in the
 * ledger*, not something the customer has to claim. So the engine can say
 * "you get the higher rate" and show the credits that prove it.
 * ------------------------------------------------------------------ */

import type { Customer, IdleCashPlan, IdleAccount } from '../types';
import { INTEREST_SAVER } from './products';
import { INCOME, SPEND } from './ledger';
import { matchWindow } from './cardmatch';

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Money accumulating evenly over a year averages half the year-end balance. */
const averageBalanceOfAccrual = (perMonth: number) => r2((perMonth * 12) / 2);

export function buildIdleCashPlan(customer: Customer): IdleCashPlan {
  const months = matchWindow();

  /* ---- is the salary actually landing here? ------------------------------ */

  const credits = INCOME.filter((t) => months.some((m) => t.date.startsWith(m)));
  const salaryTransferVerified = credits.length >= months.length;
  const salaryMonthly = credits.length ? r2(credits.reduce((a, b) => a + b.amount, 0) / credits.length) : 0;

  const rate = salaryTransferVerified ? INTEREST_SAVER.rateWithSalary : INTEREST_SAVER.rateWithoutSalary;
  const rateAlt = salaryTransferVerified ? INTEREST_SAVER.rateWithoutSalary : INTEREST_SAVER.rateWithSalary;

  /* ---- what is sitting still --------------------------------------------- */

  const accounts: IdleAccount[] = customer.accounts.map((a) => ({
    name: a.name,
    balance: a.availableBalance,
    // The current account is the spending float and is deliberately left alone;
    // the interest saver is already earning.
    role: a.kind === 'current' ? 'float' : a.kind === 'saver' ? 'earning' : 'idle',
  }));

  const idleNow = r2(accounts.filter((a) => a.role === 'idle').reduce((s, a) => s + a.balance, 0));
  const alreadyEarning = r2(accounts.filter((a) => a.role === 'earning').reduce((s, a) => s + a.balance, 0));
  const float = r2(accounts.filter((a) => a.role === 'float').reduce((s, a) => s + a.balance, 0));

  /* ---- what keeps arriving ------------------------------------------------ */

  const surpluses = months.map((m) => {
    const income = INCOME.filter((t) => t.date.startsWith(m)).reduce((a, b) => a + b.amount, 0);
    const spent = SPEND.filter((t) => t.date.startsWith(m)).reduce((a, b) => a + b.amount, 0);
    return r2(income - spent);
  });
  const positive = surpluses.filter((s) => s > 0);
  const monthlySurplus = positive.length ? r2(positive.reduce((a, b) => a + b, 0) / positive.length) : 0;
  const surplusMonths = positive.length;

  /* ---- what that is worth ------------------------------------------------- */

  const idleNowInterestAnnual = r2(idleNow * rate);
  const surplusAverageBalance = averageBalanceOfAccrual(monthlySurplus);
  const surplusInterestAnnual = r2(surplusAverageBalance * rate);
  const totalInterestAnnual = r2(idleNowInterestAnnual + surplusInterestAnnual);

  // What the salary-transfer condition is worth on its own.
  const rateAdvantageAnnual = r2((idleNow + surplusAverageBalance) * (rate - rateAlt));

  return {
    productName: INTEREST_SAVER.name,
    productShortName: INTEREST_SAVER.shortName,
    gradient: INTEREST_SAVER.gradient,
    ink: INTEREST_SAVER.ink,
    perks: INTEREST_SAVER.perks,
    alreadyHeld: customer.holdings.includes(INTEREST_SAVER.holding),

    salaryTransferVerified,
    salaryMonthly,
    salaryCreditCount: credits.length,
    ratePct: r2(rate * 100),
    rateAltPct: r2(rateAlt * 100),

    accounts,
    idleNow,
    alreadyEarning,
    float,

    monthlySurplus,
    surplusMonths,
    surplusAverageBalance,

    idleNowInterestAnnual,
    surplusInterestAnnual,
    totalInterestAnnual,
    rateAdvantageAnnual,
  };
}
