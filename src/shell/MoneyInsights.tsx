import { Sparkles } from 'lucide-react';
import { HOME_INSIGHT_PUBLISHED, homeInsight, homeInsightSeries } from '../engine/insights';
import { formatFullDate } from '../engine/time';
import { money } from '../engine/format';
import { useStore } from '../state/context';

const insight = homeInsight();
const series = homeInsightSeries();
const peak = series.reduce((a, b) => (b.value > a ? b.value : a), 0);

export function MoneyInsights() {
  const { seedFromInsight, insightsHighlighted } = useStore();

  return (
    <section aria-label="Money insights">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-[18px]" style={{ fontWeight: 800 }}>Money insights</h2>
        <span
          className="rounded-full border border-[#D8DEE7] px-2 py-[2px] text-[10px] tracking-[0.12em] text-muted"
          style={{ fontWeight: 700 }}
        >
          BETA
        </span>
        <button type="button" className="ms-auto text-[13px] text-brand" style={{ fontWeight: 700 }}>
          View all
        </button>
      </div>

      <div
        id="money-insights-card"
        className={[
          'rounded-card border bg-card p-4 shadow-card transition-colors',
          insightsHighlighted ? 'ring-pulse border-brand' : 'border-line',
        ].join(' ')}
      >
        <button
          type="button"
          onClick={() => seedFromInsight(insight.id)}
          className="flex w-full gap-3 text-start"
          aria-label={`${insight.title}. Open in chat to ask about this insight.`}
        >
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-muted">{formatFullDate(HOME_INSIGHT_PUBLISHED)}</p>
            <h3 className="mt-1 text-[17px] leading-tight text-ink" style={{ fontWeight: 700 }}>
              {insight.title}
            </h3>
            <p className="mt-1.5 line-clamp-2 text-[13px] leading-[1.45] text-ink-soft">
              {insight.body}
            </p>
            <span className="mt-2 inline-block text-[13px] text-brand" style={{ fontWeight: 700 }}>
              More Info
            </span>
          </div>

          <MiniChart />
        </button>

        <div className="mt-3 flex justify-end border-t border-line pt-3">
          <button
            type="button"
            onClick={() => seedFromInsight(insight.id)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#F0C9B2] bg-[var(--tint)] px-3 py-1.5 text-[12px] text-brand transition-colors hover:bg-[#FBE0D2]"
            style={{ fontWeight: 700 }}
          >
            <Sparkles size={13} strokeWidth={2} />
            Ask about this
          </button>
        </div>
      </div>
    </section>
  );
}

function MiniChart() {
  return (
    <div className="relative w-[104px] shrink-0 pt-6">
      <span
        className="absolute end-0 top-0 rounded-full bg-navy px-2 py-[3px] text-[10px] text-white"
        style={{ fontWeight: 700 }}
      >
        {money(insight.amount ?? 0)}
      </span>
      <div className="flex h-[58px] items-end justify-between gap-1.5">
        {series.map((b) => (
          <span
            key={b.label}
            title={`${b.label}: ${money(b.value)}`}
            className={['w-full rounded-[3px]', b.focus ? 'bg-navy' : 'bg-[var(--bar-idle)]'].join(' ')}
            style={{ height: `${Math.max(12, (b.value / peak) * 100)}%` }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between">
        {series.map((b) => (
          <span key={b.label} className="w-full text-center text-[9px] text-muted">
            {b.label}
          </span>
        ))}
      </div>
    </div>
  );
}
