import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle, ArrowDownRight, ArrowUpRight, BadgeCheck, Check, ChevronRight, Copy, Flame,
  Plus, Repeat, Sparkles, Store, TrendingDown, TrendingUp, Clock, PieChart,
} from 'lucide-react';
import type {
  AccountListBlock, AlertListBlock, BillListBlock, Block, BriefingCardBlock, CardMatchBlock,
  ChartBlock, ChipsBlock, CtaKind, DeepLinkBlock, IdleCashCard, InsightListBlock, InsightKind,
  MerchantBlock, MoveListBlock, OfferBlock, PersonalityCardBlock, RankingBlock, Row,
  SavingsPlanBlock, ScoreCardBlock, StatBlock, SubscriptionListBlock, TextBlock, TxnListBlock,
} from '../types';
import { MerchantAvatar } from './MerchantAvatar';
import { useStore } from '../state/context';

/* --------------------------------- text --------------------------------- */

export function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('**') && p.endsWith('**')
          ? <strong key={i} style={{ fontWeight: 700 }}>{p.slice(2, -2)}</strong>
          : <span key={i}>{p}</span>,
      )}
    </>
  );
}

function TextBlockView({ block, streamed }: { block: TextBlock; streamed?: string }) {
  const body = streamed ?? block.text;
  if (block.tone === 'muted') {
    return <p className="px-1 text-[13px] leading-[1.5] text-muted"><RichText text={body} /></p>;
  }
  return (
    <div
      className="max-w-[88%] rounded-[16px_16px_16px_4px] border border-line bg-appbg px-3.5 py-2.5 text-[14px] leading-[1.55] text-ink rtl:rounded-[16px_16px_4px_16px]"
    >
      <RichText text={body} />
    </div>
  );
}

/* --------------------------------- stat --------------------------------- */

function StatBlockView({ block }: { block: StatBlock }) {
  const up = block.comparisonDirection === 'up';
  const down = block.comparisonDirection === 'down';
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="rounded-card border border-line bg-card p-4 shadow-card">
      <p className="text-[12px] uppercase tracking-[0.08em] text-muted" style={{ fontWeight: 700 }}>
        {block.label}
      </p>
      <p className="mt-1.5 text-[22px] leading-none text-navy" style={{ fontWeight: 800 }}>
        {block.amount}
      </p>
      {block.comparisonLabel && (
        <p
          className="mt-2 inline-flex items-center gap-1 text-[13px]"
          style={{ color: up ? 'var(--brand-orange)' : down ? 'var(--success)' : 'var(--ink-soft)', fontWeight: 600 }}
        >
          {(up || down) && <Arrow size={15} strokeWidth={2.25} />}
          {block.comparisonLabel}
        </p>
      )}
      {block.footnote && <p className="mt-2 text-[11px] leading-[1.4] text-muted">{block.footnote}</p>}
    </div>
  );
}

/* --------------------------------- chart --------------------------------- */

function ChartBlockView({ block, animate }: { block: ChartBlock; animate: boolean }) {
  const bars = block.bars.slice(0, 6);
  const peak = bars.reduce((a, b) => (b.value > a ? b.value : a), 0);
  if (peak <= 0) return null; // nothing to plot — better than six flat lines
  const avgPct = block.averageValue ? (block.averageValue / peak) * 100 : null;

  const focusIndex = bars.findIndex((b) => b.focus);

  return (
    <div className="rounded-card border border-line bg-card p-4 pt-8 shadow-card">
      <div className="relative h-[108px]">
        {avgPct !== null && avgPct > 4 && avgPct < 98 && (
          <div
            className="pointer-events-none absolute inset-x-0 z-20 border-t border-dashed border-[#8E99AA]"
            style={{ bottom: `${avgPct}%` }}
          >
            <span className="absolute -top-[9px] start-0 rounded bg-card px-1 text-[10px] text-muted">
              {block.averageLabel}
            </span>
          </div>
        )}
        <div className="flex h-full items-end gap-2">
          {bars.map((b, i) => (
            <div key={`${b.label}-${i}`} className="relative flex h-full flex-1 items-end">
              {b.focus && block.tooltip && (
                <span
                  className="absolute -top-7 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-navy px-2 py-[3px] text-[10px] text-white"
                  style={{ fontWeight: 700 }}
                >
                  {block.tooltip}
                </span>
              )}
              <motion.div
                className={['w-full rounded-[4px]', b.focus ? 'bg-navy' : 'bg-[var(--bar-idle)]'].join(' ')}
                initial={animate ? { height: 0 } : false}
                animate={{ height: `${Math.max(6, (b.value / peak) * 100)}%` }}
                transition={{ duration: 0.42, delay: animate ? i * 0.04 : 0, ease: [0.22, 1, 0.36, 1] }}
                title={`${b.label}: ${b.display}`}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex gap-2">
        {bars.map((b, i) => (
          <span
            key={`${b.label}-l-${i}`}
            className={['flex-1 text-center text-[11px]', i === focusIndex ? 'text-ink' : 'text-muted'].join(' ')}
            style={{ fontWeight: i === focusIndex ? 700 : 500 }}
          >
            {b.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------- txn list -------------------------------- */

function TxnListView({ block }: { block: TxnListBlock }) {
  const { flashInsights } = useStore();
  return (
    <div className="overflow-hidden rounded-card border border-line bg-card shadow-card">
      <ul>
        {block.rows.map((r, i) => (
          <li
            key={r.id}
            className={['flex items-center gap-3 px-3.5 py-2.5', i > 0 ? 'border-t border-line' : ''].join(' ')}
          >
            <MerchantAvatar merchantKey={r.merchantKey} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] text-ink" style={{ fontWeight: 600 }}>{r.merchant}</p>
              <p className="mt-0.5 text-[12px] text-muted">{r.sub}</p>
            </div>
            <span className="whitespace-nowrap text-[14px] text-ink" style={{ fontWeight: 700 }}>{r.amount}</span>
          </li>
        ))}
      </ul>
      {block.moreLabel && (
        <button
          type="button"
          onClick={flashInsights}
          className="w-full border-t border-line px-3.5 py-2.5 text-start text-[13px] text-brand transition-colors hover:bg-appbg"
          style={{ fontWeight: 700 }}
        >
          {block.moreLabel}
        </button>
      )}
    </div>
  );
}

/* -------------------------------- merchant -------------------------------- */

function MerchantView({ block }: { block: MerchantBlock }) {
  return (
    <div className="rounded-card border border-line bg-card p-4 shadow-card">
      <div className="flex items-center gap-3">
        <MerchantAvatar merchantKey={block.merchantKey} size={38} />
        <p className="text-[16px] text-ink" style={{ fontWeight: 700 }}>{block.name}</p>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-appbg p-3">
        {block.stats.map((s) => (
          <div key={s.label} className="min-w-0">
            <p className="text-[11px] text-muted">{s.label}</p>
            <p
              className="mt-0.5 truncate text-[13px] tracking-[-0.01em] text-navy tabular-nums"
              style={{ fontWeight: 800 }}
              title={s.value}
            >
              {s.value}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-2.5 text-[12px] text-muted">{block.lastVisit}</p>
    </div>
  );
}

/* -------------------------------- ranking -------------------------------- */

function RankingView({ block, animate }: { block: RankingBlock; animate: boolean }) {
  // Merchant rows carry their brand mark; category rows have nothing to show.
  const withMarks = block.rows.some((r) => r.merchantKey);

  return (
    <div className="rounded-card border border-line bg-card p-3.5 shadow-card">
      <ul className="space-y-3">
        {block.rows.map((r, i) => (
          <li key={`${r.label}-${i}`} className={withMarks ? 'flex items-start gap-2.5' : undefined}>
            {withMarks && (
              r.merchantKey
                ? <MerchantAvatar merchantKey={r.merchantKey} size={30} />
                : <span className="h-[30px] w-[30px] shrink-0" />
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-[13px] text-ink first-letter:uppercase" style={{ fontWeight: 600 }}>{r.label}</span>
                <span className="whitespace-nowrap text-[13px] text-ink" style={{ fontWeight: 700 }}>{r.value}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-appbg">
                  <motion.div
                    className={['h-full rounded-full', i === 0 ? 'bg-navy' : 'bg-[var(--bar-idle)]'].join(' ')}
                    initial={animate ? { width: 0 } : false}
                    animate={{ width: `${Math.min(100, r.sharePct)}%` }}
                    transition={{ duration: 0.45, delay: animate ? i * 0.05 : 0, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
                <span className="w-[46px] shrink-0 text-end text-[11px] text-muted">{r.count}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------ insight list ------------------------------ */

const INSIGHT_ICON: Record<InsightKind, typeof Sparkles> = {
  concentration: PieChart,
  timing: Clock,
  streak: TrendingUp,
  loyalty: Store,
  anomaly: AlertTriangle,
  duplicate: Copy,
  priceCreep: Repeat,
  categorySpike: Flame,
};

function InsightListView({ block }: { block: InsightListBlock }) {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-card shadow-card">
      <ul>
        {block.items.map((x, i) => {
          const Icon = INSIGHT_ICON[x.icon] ?? Sparkles;
          return (
            <li key={x.id} className={['flex gap-3 p-3.5', i > 0 ? 'border-t border-line' : ''].join(' ')}>
              <span className="mt-[2px] flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tint">
                <Icon size={16} strokeWidth={1.75} className="text-[var(--brand-orange)]" />
              </span>
              <div className="min-w-0">
                <p className="text-[14px] leading-tight text-ink" style={{ fontWeight: 700 }}>{x.title}</p>
                <p className="mt-1 text-[13px] leading-[1.45] text-ink-soft">{x.body}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}


/* ------------------------------ card matching ------------------------------ */

function CardFace({ block }: { block: CardMatchBlock }) {
  const { gradient, ink, name, tagline } = block.best;
  const fg = ink === 'dark' ? '#1A1A1A' : '#FFFFFF';
  return (
    <div
      className="relative overflow-hidden rounded-[14px] p-4"
      style={{ background: `linear-gradient(135deg, ${gradient[0]} 0%, ${gradient[1]} 100%)`, color: fg }}
    >
      {/* light sweep, same treatment as the app header */}
      <span
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(120% 90% at 85% 8%, rgba(255,255,255,.28) 0%, rgba(255,255,255,0) 55%)' }}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15px] leading-tight" style={{ fontWeight: 800 }}>{name}</p>
          <p className="mt-1 text-[12px] leading-snug" style={{ opacity: 0.85 }}>{tagline}</p>
        </div>
        {/* Owned reads as reassurance, new reads as an invitation — but either
            way the customer is told, never left to guess. */}
        <span
          className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-[4px] text-[10px] tracking-[0.06em]"
          style={
            block.best.held
              ? { background: '#FFFFFF', color: '#0E7C4A', fontWeight: 800 }
              : { background: ink === 'dark' ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.26)', fontWeight: 800 }
          }
        >
          {block.best.held ? <BadgeCheck size={11} strokeWidth={2.75} /> : <Plus size={11} strokeWidth={3} />}
          {block.best.heldLabel}
        </span>
      </div>

      <div className="relative mt-5 flex items-end justify-between">
        {/* EMV chip */}
        <span
          className="inline-block h-6 w-8 rounded-[4px]"
          style={{ background: ink === 'dark' ? 'rgba(0,0,0,.22)' : 'rgba(255,255,255,.42)' }}
        />
        <span className="text-end">
          <span className="block text-[22px] leading-none" style={{ fontWeight: 800 }}>
            {block.best.netAnnualLabel}
          </span>
          <span className="mt-1 block text-[11px]" style={{ opacity: 0.85 }}>
            {block.best.rewardsAnnualLabel} · {block.best.feeLabel}
          </span>
        </span>
      </div>
    </div>
  );
}

function CardMatchView({ block, animate }: { block: CardMatchBlock; animate: boolean }) {
  const topEarn = block.earnLines.reduce(
    (a, b) => (Number(b.earned.replace(/[^\d.]/g, '')) > a ? Number(b.earned.replace(/[^\d.]/g, '')) : a),
    0,
  ) || 1;

  return (
    <div className="overflow-hidden rounded-card border border-line bg-card shadow-card">
      <div className="p-3.5 pb-0">
        <p className="text-[11px] uppercase tracking-[0.1em] text-muted" style={{ fontWeight: 800 }}>
          {block.headline}
        </p>
        <p className="mb-3 mt-0.5 text-[13px] text-ink-soft">{block.subhead}</p>
        <CardFace block={block} />

        {/* The decision is made looking at the card, so the action lives here
            rather than at the foot of a long comparison. */}
        <div className="mt-3">
          <ActionButton label={block.cta} done={block.ctaDone} kind={block.ctaKind} full />
        </div>
      </div>

      <div className="p-3.5">
        <p className="mb-2 text-[11px] uppercase tracking-[0.1em] text-muted" style={{ fontWeight: 800 }}>
          {block.earnLines.length > 0 && 'Where it earns for you'}
        </p>
        <ul className="space-y-2.5">
          {block.earnLines.map((l, i) => (
            <li key={l.label}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-[13px] text-ink first-letter:uppercase" style={{ fontWeight: 600 }}>
                  {l.label}
                  <span className="ms-1.5 rounded-full bg-appbg px-1.5 py-[1px] text-[11px] text-ink-soft">{l.rate}</span>
                </span>
                <span className="whitespace-nowrap text-[13px] text-navy" style={{ fontWeight: 700 }}>{l.earned}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-appbg">
                  <motion.div
                    className={['h-full rounded-full', i === 0 ? 'bg-navy' : 'bg-[var(--bar-idle)]'].join(' ')}
                    initial={animate ? { width: 0 } : false}
                    animate={{ width: `${Math.min(100, (Number(l.earned.replace(/[^\d.]/g, '')) / topEarn) * 100)}%` }}
                    transition={{ duration: 0.45, delay: animate ? i * 0.05 : 0, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
                <span className="w-[92px] shrink-0 text-end text-[11px] text-muted">
                  {l.capped ? 'cap reached' : `on ${l.spend}`}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {block.perks.length > 0 && (
        <div className="border-t border-line px-3.5 py-3">
          <p className="mb-1.5 text-[11px] uppercase tracking-[0.1em] text-muted" style={{ fontWeight: 800 }}>
            Also included
          </p>
          <ul className="space-y-1">
            {block.perks.map((p) => (
              <li key={p} className="flex items-start gap-1.5 text-[12px] leading-snug text-ink-soft">
                <Check size={13} strokeWidth={2.5} className="mt-[3px] shrink-0 text-[var(--success)]" />
                {p}
              </li>
            ))}
          </ul>
        </div>
      )}

      {block.compare.length > 0 && (
        <div className="border-t border-line px-3.5 py-3">
          <p className="mb-1.5 text-[11px] uppercase tracking-[0.1em] text-muted" style={{ fontWeight: 800 }}>
            Against the rest of the range
          </p>
          <ul className="space-y-1.5">
            {block.compare.map((c) => (
              <li key={c.name} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-[12px] text-ink-soft">
                  {c.name}
                  {c.held && <span className="ms-1.5 text-[11px] text-brand" style={{ fontWeight: 700 }}>held</span>}
                </span>
                <span className="flex shrink-0 items-baseline gap-2">
                  <span className="text-[12px] text-ink" style={{ fontWeight: 600 }}>{c.netAnnualLabel}</span>
                  <span className="w-[76px] text-end text-[11px] text-muted">{c.deltaLabel}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {block.excluded.length > 0 && (
        <div className="border-t border-line px-3.5 py-2.5">
          {block.excluded.map((e) => (
            <p key={e.name} className="text-[11px] leading-snug text-muted">
              {e.name} — {e.reason}
            </p>
          ))}
        </div>
      )}

      <p className="border-t border-line px-3.5 py-2.5 text-[11px] leading-[1.45] text-muted">{block.footnote}</p>
    </div>
  );
}



/* ------------------------------ action button ------------------------------ */

/**
 * The one place an answer becomes an action. Applying is a real commitment, so
 * the button confirms what it started and says plainly that nothing is binding
 * yet — no silent "done" that leaves the customer guessing.
 */
function ActionButton({
  label, done, kind, size = 'md', full = false,
}: { label: string; done: string; kind: CtaKind; size?: 'sm' | 'md'; full?: boolean }) {
  const [acted, setActed] = useState(false);

  return (
    <span className={full ? 'block' : 'inline-block'}>
      <button
        type="button"
        onClick={() => setActed(true)}
        aria-live="polite"
        className={[
          'inline-flex items-center justify-center gap-1.5 rounded-full transition-transform active:scale-[0.98]',
          size === 'sm' ? 'px-3.5 py-2 text-[12px]' : 'px-4 py-2.5 text-[13px]',
          full ? 'w-full' : '',
          acted ? 'bg-[var(--success)] text-white' : 'bg-brand text-white',
        ].join(' ')}
        style={{ fontWeight: 700 }}
      >
        {acted && <Check size={14} strokeWidth={3} />}
        {acted ? done : label}
      </button>
      {acted && kind === 'apply' && (
        <span className="mt-1.5 block max-w-[280px] text-[11px] leading-snug text-muted">
          A banker will pick this up and call you. Nothing is committed yet.
        </span>
      )}
    </span>
  );
}


/* ------------------------------ savings plan ------------------------------ */

function CardSwatch({ gradient, ink, label, size = 'sm' }: {
  gradient: [string, string]; ink: 'light' | 'dark'; label: string; size?: 'sm' | 'lg';
}) {
  return (
    <span
      className={size === 'sm'
        ? 'inline-flex shrink-0 items-center rounded-full px-2 py-[3px] text-[11px]'
        : 'inline-flex shrink-0 items-center rounded-lg px-2.5 py-1.5 text-[12px]'}
      style={{
        background: `linear-gradient(135deg, ${gradient[0]} 0%, ${gradient[1]} 100%)`,
        color: ink === 'dark' ? '#1A1A1A' : '#FFFFFF',
        fontWeight: 700,
      }}
    >
      {label}
    </span>
  );
}

function SavingsPlanView({ block, animate }: { block: SavingsPlanBlock; animate: boolean }) {
  const amounts = block.routes.map((r) => Number(r.upliftLabel.replace(/[^\d.]/g, '')) || 0);
  const peak = amounts.reduce((a, b) => (b > a ? b : a), 0) || 1;

  return (
    <div className="overflow-hidden rounded-card border border-line bg-card shadow-card">
      {/* hero */}
      <div className="relative overflow-hidden px-4 py-5" style={{ background: 'var(--offer-navy)' }}>
        <span
          className="pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(120% 90% at 88% 4%, rgba(244,169,59,.22) 0%, rgba(255,255,255,0) 58%)' }}
        />
        <div className="relative">
          <motion.p
            className="text-[34px] leading-none"
            style={{ color: 'var(--gold)', fontWeight: 800 }}
            initial={animate ? { opacity: 0, y: 8 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            {block.heroAmount}
          </motion.p>
          <p className="mt-1.5 text-[14px] leading-snug text-white/90" style={{ fontWeight: 600 }}>
            {block.heroCaption}
          </p>
          <p className="mt-2 text-[12px] leading-snug text-white/65">{block.heroSub}</p>

          {block.heroSplit.length > 0 && (
            <div className="mt-3.5 flex gap-2">
              {block.heroSplit.map((h) => (
                <div
                  key={h.label}
                  className="flex-1 rounded-lg px-2.5 py-2"
                  style={{ background: 'rgba(255,255,255,.09)' }}
                >
                  <p className="text-[10px] uppercase tracking-[0.08em] text-white/55" style={{ fontWeight: 700 }}>
                    {h.label}
                  </p>
                  <p className="mt-0.5 text-[14px] text-white" style={{ fontWeight: 800 }}>{h.amount}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* routes */}
      <div className="p-3.5">
        <p className="mb-2.5 text-[11px] uppercase tracking-[0.1em] text-muted" style={{ fontWeight: 800 }}>
          {block.routesHead}
        </p>
        <ul className="space-y-3">
          {block.routes.map((r, i) => (
            <li key={r.category}>
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-[13px] text-ink first-letter:uppercase" style={{ fontWeight: 700 }}>
                    {r.category}
                  </span>
                  <span className="shrink-0 text-[11px] text-muted">{r.spendLabel}/yr</span>
                </span>
                <span className="shrink-0 text-[13px] text-[var(--success)]" style={{ fontWeight: 800 }}>
                  {r.upliftLabel}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-appbg">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: `linear-gradient(90deg, ${r.gradient[0]}, ${r.gradient[1]})` }}
                    initial={animate ? { width: 0 } : false}
                    animate={{ width: `${Math.min(100, ((Number(r.upliftLabel.replace(/[^\d.]/g, '')) || 0) / peak) * 100)}%` }}
                    transition={{ duration: 0.5, delay: animate ? i * 0.06 : 0, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
                <CardSwatch gradient={r.gradient} ink={r.ink} label={`${r.cardShortName} · ${r.rateLabel}`} />
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* what it takes — split so ownership is unmistakable */}
      <div className="border-t border-line p-3.5">
        <p className="mb-2.5 text-[11px] uppercase tracking-[0.1em] text-muted" style={{ fontWeight: 800 }}>
          {block.stepsHead}
        </p>

        {(['owned', 'new'] as const).map((group) => {
          const steps = block.steps.filter((st) => (group === 'owned' ? st.held : !st.held));
          if (steps.length === 0) return null;
          const owned = group === 'owned';
          return (
            <div key={group} className={owned ? 'mb-4' : ''}>
              <p
                className="mb-2 flex items-center gap-1.5 text-[11px] leading-snug"
                style={{ color: owned ? 'var(--success)' : 'var(--muted)', fontWeight: 700 }}
              >
                {owned
                  ? <BadgeCheck size={13} strokeWidth={2.5} />
                  : <Plus size={13} strokeWidth={2.5} />}
                {owned ? block.ownedHead : block.newHead}
              </p>

              <ul className="space-y-2">
                {steps.map((st) => (
                  <li
                    key={st.shortName}
                    className="overflow-hidden rounded-xl border"
                    style={{
                      borderColor: owned ? 'var(--success)' : 'var(--border)',
                      borderWidth: owned ? 1.5 : 1,
                      background: owned ? '#F4FBF7' : 'var(--card)',
                    }}
                  >
                    <div
                      className="flex items-center justify-between gap-2 px-3 py-2"
                      style={{
                        background: `linear-gradient(135deg, ${st.gradient[0]} 0%, ${st.gradient[1]} 100%)`,
                        color: st.ink === 'dark' ? '#1A1A1A' : '#FFFFFF',
                      }}
                    >
                      <span className="min-w-0 truncate text-[13px]" style={{ fontWeight: 800 }}>{st.name}</span>
                      <span
                        className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-[3px] text-[10px] tracking-[0.06em]"
                        style={
                          owned
                            ? { background: '#FFFFFF', color: '#0E7C4A', fontWeight: 800 }
                            : { background: st.ink === 'dark' ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.24)', fontWeight: 700 }
                        }
                      >
                        {owned && <BadgeCheck size={11} strokeWidth={2.75} />}
                        {st.heldLabel}
                      </span>
                    </div>

                    {/* The action sits on its own line: once tapped it grows a
                        confirmation note, which cannot share a row without
                        crushing the figures beside it. */}
                    <div className="px-3 py-2.5">
                      <span className="block text-[13px] text-[var(--success)]" style={{ fontWeight: 800 }}>{st.netLabel}</span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-muted first-letter:uppercase">
                        {st.coversLabel} · {st.feeLabel}
                      </span>
                      <div className="mt-2.5">
                        <ActionButton label={st.cta} done={st.ctaDone} kind={st.ctaKind} size="sm" />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}

        {block.unavailable.length > 0 && (
          <div className="mt-2">
            {block.unavailable.map((u) => (
              <p key={u.name} className="text-[11px] leading-snug text-muted">{u.name} — {u.reason}</p>
            ))}
          </div>
        )}
      </div>

      {/* the deposit side: money that is already sitting still */}
      <div className="border-t border-line p-3.5">
        <IdleCashCardView card={block.idle} />
      </div>

      {/* spend-less, third because it is the smallest lever */}
      {block.driftHead && block.drift.length > 0 && (
        <div className="border-t border-line p-3.5">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] uppercase tracking-[0.1em] text-muted" style={{ fontWeight: 800 }}>
            <TrendingDown size={13} strokeWidth={2.25} />
            {block.driftHead}
          </p>
          <ul className="space-y-1.5">
            {block.drift.map((d) => (
              <li key={d.label} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-[12px] text-ink-soft first-letter:uppercase">{d.label}</span>
                <span className="shrink-0 text-[12px] text-ink" style={{ fontWeight: 700 }}>{d.amountLabel}</span>
              </li>
            ))}
          </ul>
          {block.driftTotalLabel && (
            <p className="mt-2 text-[12px] leading-snug text-ink-soft">{block.driftTotalLabel}</p>
          )}
        </div>
      )}

      <p className="border-t border-line px-3.5 py-2.5 text-[11px] leading-[1.45] text-muted">{block.footnote}</p>
    </div>
  );
}


/** The deposit-side card, shared by the savings plan and the standalone answer. */
function IdleCashCardView({ card, showHead = true }: { card: IdleCashCard; showHead?: boolean }) {
  return (
    <div>
      {showHead && (
        <div className="mb-2.5 flex items-baseline justify-between gap-3">
          <p className="text-[11px] uppercase tracking-[0.1em] text-muted" style={{ fontWeight: 800 }}>
            {card.head}
          </p>
          <span className="shrink-0 text-[13px] text-[var(--success)]" style={{ fontWeight: 800 }}>
            {card.totalLabel}
          </span>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border" style={{ borderColor: 'var(--success)', borderWidth: 1.5 }}>
        <div
          className="flex items-center justify-between gap-2 px-3 py-3"
          style={{
            background: `linear-gradient(135deg, ${card.gradient[0]} 0%, ${card.gradient[1]} 100%)`,
            color: card.ink === 'dark' ? '#1A1A1A' : '#FFFFFF',
          }}
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] leading-snug" style={{ fontWeight: 800 }}>{card.productName}</span>
            <span className="mt-1 flex items-baseline gap-1.5">
              <span className="text-[24px] leading-none" style={{ fontWeight: 800 }}>{card.rateLabel}</span>
              <span className="text-[11px] opacity-80">a year</span>
            </span>
          </span>
          {card.heldLabel && (
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2 py-[3px] text-[10px] tracking-[0.06em]"
              style={{ color: '#0E7C4A', fontWeight: 800 }}
            >
              <BadgeCheck size={11} strokeWidth={2.75} />
              {card.heldLabel}
            </span>
          )}
        </div>

        <p className="border-b border-line bg-[#F4FBF7] px-3 py-2.5 text-[12px] leading-[1.5] text-[#14603F]">
          {card.rateNote}
        </p>

        <ul className="bg-card">
          {card.lines.map((l) => (
            <li key={l.label} className="flex items-baseline justify-between gap-3 border-b border-line px-3 py-2.5 last:border-b-0">
              <span className="min-w-0 text-[12px] leading-snug text-ink-soft">{l.label}</span>
              <span className="shrink-0 text-[12px] text-[var(--success)]" style={{ fontWeight: 700 }}>{l.earns}</span>
            </li>
          ))}
        </ul>

        <div className="border-t border-line px-3 py-2.5">
          <p className="text-[11px] leading-snug text-muted">{card.floatNote}</p>
          <span className="mt-2 block">
            <ActionButton label={card.cta} done={card.ctaDone} kind={card.ctaKind} full />
          </span>
        </div>
      </div>
    </div>
  );
}

/** Where the money sits today — status pills, not bars that mean nothing. */
function AccountListView({ block }: { block: AccountListBlock }) {
  const tones = {
    good: { bg: '#E8F6EF', fg: '#0E7C4A' },
    warn: { bg: '#FDF0E4', fg: '#B4601A' },
    neutral: { bg: 'var(--bg)', fg: 'var(--muted)' },
  } as const;

  return (
    <div className="overflow-hidden rounded-card border border-line bg-card shadow-card">
      <p className="border-b border-line px-3.5 py-2.5 text-[11px] uppercase tracking-[0.1em] text-muted" style={{ fontWeight: 800 }}>
        {block.head}
      </p>
      <ul>
        {block.rows.map((r) => {
          const tone = tones[r.tone];
          return (
            <li key={r.name} className="flex items-center justify-between gap-3 border-b border-line px-3.5 py-3 last:border-b-0">
              <span className="min-w-0">
                <span className="block truncate text-[13px] text-ink" style={{ fontWeight: 600 }}>{r.name}</span>
                <span
                  className="mt-1 inline-block rounded-full px-2 py-[2px] text-[10px]"
                  style={{ background: tone.bg, color: tone.fg, fontWeight: 700 }}
                >
                  {r.status}
                </span>
              </span>
              <span className="shrink-0 text-[14px] text-navy" style={{ fontWeight: 800 }}>{r.amount}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}



/** The crisp answer: three ranked things to do, each priced. */
function MoveListView({ block, animate }: { block: MoveListBlock; animate: boolean }) {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-card shadow-card">
      <p className="border-b border-line px-3.5 py-2.5 text-[11px] uppercase tracking-[0.1em] text-muted" style={{ fontWeight: 800 }}>
        {block.head}
      </p>

      <ul>
        {block.moves.map((m, i) => (
          <motion.li
            key={m.action}
            className="border-b border-line px-3.5 py-3 last:border-b-0"
            initial={animate ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: animate ? i * 0.07 : 0 }}
          >
            <div className="flex items-start gap-3">
              <span
                className="mt-[2px] flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px]"
                style={{
                  background: `linear-gradient(135deg, ${m.gradient[0]} 0%, ${m.gradient[1]} 100%)`,
                  color: m.ink === 'dark' ? '#1A1A1A' : '#FFFFFF',
                  fontWeight: 800,
                }}
              >
                {m.rank}
              </span>

              {/* The action gets the full width; the value sits under it, so
                  neither has to fight the other for space on a phone. */}
              <div className="min-w-0 flex-1">
                <p className="text-[14px] leading-snug text-ink first-letter:uppercase" style={{ fontWeight: 700 }}>
                  {m.action}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-muted first-letter:uppercase">{m.detail}</p>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <span
                    className="inline-block rounded-full px-2 py-[2px] text-[10px]"
                    style={
                      m.owned
                        ? { background: '#E8F6EF', color: '#0E7C4A', fontWeight: 700 }
                        : { background: 'var(--tint)', color: '#B4601A', fontWeight: 700 }
                    }
                  >
                    {m.ownedLabel}
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-[15px] text-[var(--success)]" style={{ fontWeight: 800 }}>
                    {m.amount}
                  </span>
                </div>

                <div className="mt-2.5">
                  <ActionButton label={m.cta} done={m.ctaDone} kind={m.ctaKind} size="sm" />
                </div>
              </div>
            </div>
          </motion.li>
        ))}
      </ul>

      <p className="bg-appbg px-3.5 py-2.5 text-[12px] leading-snug text-ink-soft">{block.note}</p>
    </div>
  );
}



/* ---------------------------- the one list row ---------------------------- */

/**
 * Every list row in the app — bills, alerts, subscriptions, transactions —
 * is this component: mark left, two lines of text, value right, 44px tall.
 * Consistency here is what stops the additions feeling accumulated.
 */
function ListRow({
  row, icon, trailing, onClick,
}: {
  row: Row;
  icon?: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
}) {
  const body = (
    <>
      {icon ?? (row.merchantKey ? <MerchantAvatar merchantKey={row.merchantKey} size={32} /> : null)}
      <span className="min-w-0 flex-1">
        {/* The headline is the point of the row — let it wrap rather than
            truncate it to make room for a number. */}
        <span className="line-clamp-2 block text-[14px] leading-snug text-ink" style={{ fontWeight: 600 }}>
          {row.title}
        </span>
        {row.sub && <span className="mt-0.5 block text-[12px] leading-snug text-muted">{row.sub}</span>}
      </span>
      <span className="flex shrink-0 flex-col items-end">
        {row.value && (
          <span className="whitespace-nowrap text-[14px] text-ink" style={{ fontWeight: 700 }}>{row.value}</span>
        )}
        {row.muted && <span className="mt-0.5 text-[11px] text-muted">{row.muted}</span>}
      </span>
      {trailing}
    </>
  );

  if (!onClick) {
    return <div className="flex min-h-[44px] items-center gap-3 px-3.5 py-2.5">{body}</div>;
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[44px] w-full items-center gap-3 px-3.5 py-2.5 text-start transition-colors hover:bg-appbg"
    >
      {body}
    </button>
  );
}

function ListCard({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-card shadow-card">
      <ul className="divide-y divide-[var(--border)]">{children}</ul>
    </div>
  );
}

function ShowAll({ label }: { label: string }) {
  return (
    <li>
      <button
        type="button"
        className="w-full px-3.5 py-2.5 text-start text-[13px] text-brand transition-colors hover:bg-appbg"
        style={{ fontWeight: 700 }}
      >
        {label}
      </button>
    </li>
  );
}

/* -------------------------------- briefing -------------------------------- */

function BriefingCardView({ block }: { block: BriefingCardBlock }) {
  return (
    <ListCard>
      {block.rows.map((r) => (
        <li key={r.label} className="flex min-h-[44px] items-center justify-between gap-3 px-3.5 py-2.5">
          <span className="min-w-0">
            <span className="block text-[11px] uppercase tracking-[0.09em] text-muted" style={{ fontWeight: 700 }}>
              {r.label}
            </span>
            {r.sub && <span className="mt-0.5 block truncate text-[13px] text-ink">{r.sub}</span>}
          </span>
          {r.value && (
            <span className="shrink-0 whitespace-nowrap text-[15px] text-navy" style={{ fontWeight: 800 }}>{r.value}</span>
          )}
        </li>
      ))}
    </ListCard>
  );
}

/* --------------------------------- bills --------------------------------- */

function BillListView({ block }: { block: BillListBlock }) {
  return (
    <ListCard>
      {block.rows.map((r) => <li key={r.id}><ListRow row={r} /></li>)}
      {block.moreLabel && <ShowAll label={block.moreLabel} />}
    </ListCard>
  );
}

/* --------------------------------- alerts --------------------------------- */

function AlertListView({ block }: { block: AlertListBlock }) {
  // Collapsed first. Expanding is a deliberate act, so three alerts do not
  // arrive as six buttons.
  const [open, setOpen] = useState<string | null>(null);

  return (
    <ListCard>
      {block.rows.map((r) => {
        const Icon = INSIGHT_ICON[(r.icon ?? 'anomaly') as InsightKind] ?? AlertTriangle;
        const isOpen = open === r.id;
        return (
          <li key={r.id}>
            <ListRow
              row={{ ...r, sub: isOpen ? r.sub : undefined }}
              icon={(
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tint">
                  <Icon size={16} strokeWidth={1.75} className="text-[var(--brand-orange)]" />
                </span>
              )}
              trailing={(
                <ChevronRight
                  size={16}
                  strokeWidth={2}
                  className={['shrink-0 text-muted transition-transform', isOpen ? 'rotate-90' : ''].join(' ')}
                />
              )}
              onClick={() => setOpen(isOpen ? null : r.id)}
            />
            {isOpen && (
              <div className="flex gap-2 px-3.5 pb-3">
                {r.actions.map((a, idx) => (
                  <button
                    key={a}
                    type="button"
                    className={[
                      'rounded-full px-3.5 py-2 text-[12px]',
                      idx === 0 ? 'bg-brand text-white' : 'border border-line text-ink-soft',
                    ].join(' ')}
                    style={{ fontWeight: 700 }}
                  >
                    {a}
                  </button>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ListCard>
  );
}

/* ----------------------------- subscriptions ----------------------------- */

function SubscriptionListView({ block }: { block: SubscriptionListBlock }) {
  const [showAll, setShowAll] = useState(false);

  return (
    <ListCard>
      {block.findings.map((f) => (
        <li key={f.id} className="px-3.5 py-3">
          {/* The marks carry the finding: two music logos side by side say
              "you pay for this twice" before a word is read. */}
          <div className="flex items-center gap-3">
            <span className="flex shrink-0 items-center">
              {f.items.slice(0, 3).map((it, idx) => (
                <span key={it.id} className={idx > 0 ? '-ms-2.5' : ''} style={{ zIndex: 3 - idx }}>
                  <span className="block rounded-full ring-2 ring-[var(--card)]">
                    <MerchantAvatar merchantKey={it.merchantKey ?? it.id} size={34} />
                  </span>
                </span>
              ))}
            </span>

            <span className="min-w-0 flex-1">
              <span className="block text-[14px] leading-snug text-ink" style={{ fontWeight: 700 }}>
                {f.title}
              </span>
              <span className="mt-0.5 block text-[12px] leading-snug text-muted">{f.detail}</span>
            </span>

            <span className="flex shrink-0 flex-col items-end">
              <span className="whitespace-nowrap text-[15px] text-navy" style={{ fontWeight: 800 }}>{f.value}</span>
              {f.wasValue && (
                <span className="mt-0.5 whitespace-nowrap text-[11px] text-muted line-through">{f.wasValue}</span>
              )}
            </span>
          </div>

          <div className="mt-2.5 flex gap-2 ps-[46px]">
            {f.actions.map((a) => (
              <button
                key={a}
                type="button"
                className="rounded-full border border-line px-3 py-1.5 text-[12px] text-brand transition-colors hover:border-brand hover:bg-[var(--tint)]"
                style={{ fontWeight: 700 }}
              >
                {a}
              </button>
            ))}
          </div>
        </li>
      ))}

      {showAll
        ? block.allRows.map((r) => <li key={r.id}><ListRow row={r} /></li>)
        : block.moreLabel && (
          <li>
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="w-full px-3.5 py-2.5 text-start text-[13px] text-brand transition-colors hover:bg-appbg"
              style={{ fontWeight: 700 }}
            >
              {block.moreLabel}
            </button>
          </li>
        )}

      {block.note && (
        <li className="px-3.5 py-2.5">
          <p className="text-[11px] leading-snug text-muted">{block.note}</p>
        </li>
      )}
    </ListCard>
  );
}

/* ------------------------------- health score ------------------------------- */

function ScoreCardView({ block, animate }: { block: ScoreCardBlock; animate: boolean }) {
  const R = 26;
  const circumference = 2 * Math.PI * R;

  return (
    <div className="rounded-card border border-line bg-card p-4 shadow-card">
      <div className="flex items-center gap-4">
        <span className="relative flex h-[68px] w-[68px] shrink-0 items-center justify-center">
          <svg width="68" height="68" viewBox="0 0 68 68" className="-rotate-90">
            <circle cx="34" cy="34" r={R} fill="none" stroke="var(--bg)" strokeWidth="6" />
            <motion.circle
              cx="34" cy="34" r={R} fill="none"
              stroke="var(--navy)" strokeWidth="6" strokeLinecap="round"
              strokeDasharray={circumference}
              initial={animate ? { strokeDashoffset: circumference } : false}
              animate={{ strokeDashoffset: circumference * (1 - block.score / 100) }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
          <span className="absolute text-[20px] text-navy" style={{ fontWeight: 800 }}>{block.scoreLabel}</span>
        </span>
        <p className="text-[13px] leading-snug text-ink-soft">{block.headline}</p>
      </div>

      {/* Exactly two drivers: the one helping most, the one dragging most. */}
      <ul className="mt-3.5 space-y-2 border-t border-line pt-3">
        {[block.best, block.worst].map((d, i) => (
          <li key={d.label} className="flex items-start gap-2">
            {i === 0
              ? <TrendingUp size={14} strokeWidth={1.75} className="mt-[3px] shrink-0 text-[var(--success)]" />
              : <TrendingDown size={14} strokeWidth={1.75} className="mt-[3px] shrink-0 text-muted" />}
            <span className="min-w-0">
              <span className="block text-[13px] text-ink" style={{ fontWeight: 600 }}>{d.label}</span>
              <span className="block text-[12px] leading-snug text-muted">{d.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------- personality ------------------------------- */

function PersonalityCardView({ block, animate }: { block: PersonalityCardBlock; animate: boolean }) {
  return (
    <div className="rounded-card border border-line bg-card p-4 shadow-card">
      <p className="text-[15px] text-ink" style={{ fontWeight: 800 }}>{block.archetype}</p>
      <p className="mt-1 text-[13px] leading-snug text-ink-soft">{block.summary}</p>

      <ul className="mt-3 space-y-2.5">
        {block.bars.map((b, i) => (
          <li key={b.label}>
            <div className="flex items-baseline justify-between">
              <span className="text-[12px] text-ink-soft" style={{ fontWeight: 600 }}>{b.label}</span>
              <span className="text-[12px] text-muted">{b.score}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-appbg">
              <motion.div
                className={['h-full rounded-full', i === 0 ? 'bg-navy' : 'bg-[var(--bar-idle)]'].join(' ')}
                initial={animate ? { width: 0 } : false}
                animate={{ width: `${Math.min(100, b.score)}%` }}
                transition={{ duration: 0.45, delay: animate ? i * 0.06 : 0, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-[12px] text-muted">{block.streak}</p>
    </div>
  );
}


/* --------------------------------- offer --------------------------------- */

function OfferView({ block, messageId, dismissed }: { block: OfferBlock; messageId: string; dismissed?: boolean }) {
  const { dismissOffer } = useStore();
  const [acted, setActed] = useState(false);

  if (dismissed) {
    return (
      <p className="px-1 text-[13px] text-muted">{block.dismissCta === 'Not interested'
        ? "Got it. I won't mention that again."
        : "Got it. I won't mention that again."}</p>
    );
  }

  return (
    <AnimatePresence initial={false}>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, height: 0 }}
        transition={{ duration: 0.28 }}
        className="overflow-hidden rounded-card p-4"
        style={{ background: 'var(--offer-navy)' }}
      >
        <span
          className="inline-block rounded-full bg-[var(--gold)] px-2.5 py-[3px] text-[10px] tracking-[0.1em] text-[#2A1A05]"
          style={{ fontWeight: 800 }}
        >
          {block.badge}
        </span>
        <p className="mt-2.5 text-[14px] leading-[1.55] text-white/90">
          <OfferBody body={block.body} amount={block.amountLabel} />
        </p>
        <div className="mt-3.5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActed(true)}
            className="rounded-full bg-brand px-4 py-2 text-[13px] text-white transition-transform active:scale-[0.98]"
            style={{ fontWeight: 700 }}
          >
            {acted ? 'Saved' : block.primaryCta}
          </button>
          <button
            type="button"
            onClick={() => dismissOffer(messageId, block.offer.category)}
            className="rounded-full border border-white/25 px-4 py-2 text-[13px] text-white/80 transition-colors hover:bg-white/10"
            style={{ fontWeight: 600 }}
          >
            {block.dismissCta}
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

/** Tints the computed amount in gold wherever it appears in the body. */
function OfferBody({ body, amount }: { body: string; amount: string }) {
  const idx = body.lastIndexOf(amount);
  if (idx < 0) return <>{body}</>;
  return (
    <>
      {body.slice(0, idx)}
      <span style={{ color: 'var(--gold)', fontWeight: 700 }}>{amount}</span>
      {body.slice(idx + amount.length)}
    </>
  );
}

/* --------------------------------- chips --------------------------------- */

function ChipsView({ block }: { block: ChipsBlock }) {
  const { send } = useStore();
  return (
    <div className="flex flex-wrap gap-2">
      {block.chips.filter(Boolean).map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => send(c)}
          className="rounded-full border border-[#F0C9B2] bg-white px-3.5 py-2 text-[13px] text-brand transition-colors hover:bg-[var(--tint)]"
          style={{ fontWeight: 600 }}
        >
          {c}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------- deep link ------------------------------- */

function DeepLinkView({ block }: { block: DeepLinkBlock }) {
  const { flashInsights } = useStore();
  return (
    <button
      type="button"
      onClick={flashInsights}
      className="flex w-full items-center justify-between rounded-card border border-line bg-card px-4 py-3 text-[13px] text-brand shadow-card transition-colors hover:bg-appbg"
      style={{ fontWeight: 700 }}
    >
      {block.label}
      <ChevronRight size={16} strokeWidth={2.25} className="rtl:rotate-180" />
    </button>
  );
}

/* -------------------------------- dispatch -------------------------------- */

export function BlockView({
  block, messageId, animate, dismissedOffer, streamedText,
}: {
  block: Block;
  messageId: string;
  animate: boolean;
  dismissedOffer?: boolean;
  streamedText?: string;
}) {
  switch (block.type) {
    case 'text': return <TextBlockView block={block} streamed={streamedText} />;
    case 'stat': return <StatBlockView block={block} />;
    case 'chart': return <ChartBlockView block={block} animate={animate} />;
    case 'txnList': return <TxnListView block={block} />;
    case 'merchant': return <MerchantView block={block} />;
    case 'ranking': return <RankingView block={block} animate={animate} />;
    case 'insightList': return <InsightListView block={block} />;
    case 'cardMatch': return <CardMatchView block={block} animate={animate} />;
    case 'savingsPlan': return <SavingsPlanView block={block} animate={animate} />;
    case 'idleCash': return <IdleCashCardView card={block} showHead={false} />;
    case 'accountList': return <AccountListView block={block} />;
    case 'moveList': return <MoveListView block={block} animate={animate} />;
    case 'briefingCard': return <BriefingCardView block={block} />;
    case 'billList': return <BillListView block={block} />;
    case 'alertList': return <AlertListView block={block} />;
    case 'subscriptionList': return <SubscriptionListView block={block} />;
    case 'scoreCard': return <ScoreCardView block={block} animate={animate} />;
    case 'personalityCard': return <PersonalityCardView block={block} animate={animate} />;
    case 'offer': return <OfferView block={block} messageId={messageId} dismissed={dismissedOffer} />;
    case 'chips': return <ChipsView block={block} />;
    case 'deepLink': return <DeepLinkView block={block} />;
    default: return null;
  }
}
