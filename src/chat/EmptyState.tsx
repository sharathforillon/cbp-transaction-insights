import { ChevronRight, History } from 'lucide-react';
import { LotusGradientMark } from '../shell/Brand';
import { CUSTOMER, makeCustomer } from '../engine/customer';
import { openingBrief } from '../engine/narrator';
import { money } from '../engine/format';
import { RichText } from './Blocks';
import { useStore } from '../state/context';

const STARTERS = [
  'Where did my money go this month?',
  'How can I save more money on my spending?',
  'Which card suits my spending?',
  'Analyse my subscriptions',
  'Why was July so expensive?',
  'Anything interesting this month?',
];

/** Computed once at module load — the ledger is fixed, so this never changes. */
const brief = openingBrief(makeCustomer(), 'en');

/**
 * Seven days of spend, small enough to sit inside a line of text. The tallest
 * day carries the brand gradient, which is what "3.7x a usual week" actually
 * looks like — no axis, no legend, one accent.
 */
function WeekSpark({ days }: { days: { label: string; value: number }[] }) {
  const peak = days.reduce((a, d) => (d.value > a ? d.value : a), 0);
  if (peak <= 0) return null;

  return (
    <span className="flex h-7 shrink-0 items-end gap-[3px]" aria-hidden="true">
      {days.map((d) => {
        const tallest = d.value === peak;
        return (
          <span
            key={d.label}
            title={`${d.label}: ${money(d.value)}`}
            className="w-[4px] rounded-[2px]"
            style={{
              height: `${Math.max(14, (d.value / peak) * 100)}%`,
              // One accent: the week in warm tint, the day that made it in brand orange.
              background: tallest
                ? 'linear-gradient(180deg, var(--orange-grad-from) 0%, var(--orange-grad-to) 100%)'
                : '#F1DACB',
            }}
          />
        );
      })}
    </span>
  );
}

export function EmptyState() {
  const { send, hasHistory } = useStore();

  return (
    <div className="px-5 pb-4 pt-2">
      <div className="flex items-start justify-between">
        <LotusGradientMark size={40} />
        {/* There is nothing to look back on the first time the sheet opens. */}
        {hasHistory && (
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-full bg-appbg px-3 py-1.5 text-[13px] text-ink-soft"
            style={{ fontWeight: 600 }}
          >
            <History size={14} strokeWidth={1.75} />
            Chat History
          </button>
        )}
      </div>

      <h2
        className="mt-7 text-[21px] leading-[1.3] tracking-[-0.015em] text-ink"
        style={{ fontWeight: 600 }}
      >
        Hi {CUSTOMER.firstName}, how may I help you?
      </h2>

      {/* Say something before asking something. Two lines of the customer's
          own week, tapping through to the full briefing. */}
      <button
        type="button"
        onClick={() => send('Morning briefing')}
        className="relative mt-4 flex w-full items-center gap-3 overflow-hidden rounded-xl border py-3 pe-3.5 ps-4 text-start transition-shadow hover:shadow-card"
        style={{
          borderColor: '#F3DFD1',
          background: 'linear-gradient(105deg, #FFF6EF 0%, #FFFCFA 62%)',
        }}
      >
        {/* The brand mark as a hairline, not a block of colour. */}
        <span
          className="absolute inset-y-0 start-0 w-[3px]"
          style={{ background: 'linear-gradient(180deg, var(--orange-grad-from) 0%, var(--orange-grad-to) 100%)' }}
        />
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] leading-snug text-ink" style={{ fontWeight: 500 }}>
            <RichText text={brief.headline} />
          </span>
          {brief.detail && (
            <span className="mt-1 block text-[12px] leading-snug text-muted">{brief.detail}</span>
          )}
        </span>
        <WeekSpark days={brief.spark} />
        <ChevronRight size={16} strokeWidth={2.25} className="shrink-0 text-brand rtl:rotate-180" />
      </button>

      <p className="mt-7 text-[12px] uppercase tracking-[0.1em] text-muted" style={{ fontWeight: 700 }}>
        Try asking
      </p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {STARTERS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => send(s)}
            className="rounded-full border border-[#F0C9B2] bg-white px-3.5 py-2 text-[13px] text-brand transition-colors hover:bg-[var(--tint)]"
            style={{ fontWeight: 600 }}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
