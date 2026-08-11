import { History } from 'lucide-react';
import { LotusGradientMark } from '../shell/Brand';
import { CUSTOMER } from '../engine/customer';
import { useStore } from '../state/context';

const STARTERS = [
  'Where did my money go this month?',
  'How can I save more money on my spending?',
  'Which card suits my spending?',
  'Show my Talabat orders',
  'Why was July so expensive?',
  'Anything interesting this month?',
];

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
