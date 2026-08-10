import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff } from 'lucide-react';
import { ACCOUNTS } from '../engine/customer';
import { money } from '../engine/format';
import { UaeFlagAvatar } from './Brand';
import { useStore } from '../state/context';

const TOTAL_AVAILABLE = ACCOUNTS.reduce((a, b) => a + b.availableBalance, 0);
const TOTAL_CURRENT = ACCOUNTS.reduce((a, b) => a + b.currentBalance, 0);

export function AccountsSummaryCard() {
  const { balancesRevealed, toggleBalances } = useStore();
  return (
    <section className="rounded-card border border-line bg-card p-4 shadow-card">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-[18px] leading-none" style={{ fontWeight: 800 }}>
            3 Accounts
          </h2>
          <button
            type="button"
            onClick={toggleBalances}
            aria-label={balancesRevealed ? 'Hide balances' : 'Show balances'}
            aria-pressed={balancesRevealed}
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-appbg"
          >
            {balancesRevealed
              ? <Eye size={17} strokeWidth={1.75} />
              : <EyeOff size={17} strokeWidth={1.75} />}
          </button>
        </div>
        <button type="button" className="text-[13px] text-brand" style={{ fontWeight: 700 }}>
          View all
        </button>
      </div>

      <div className="mt-3 space-y-2">
        <BalanceRow label="Available Balance" value={TOTAL_AVAILABLE} revealed={balancesRevealed} />
        <BalanceRow label="Current Balance" value={TOTAL_CURRENT} revealed={balancesRevealed} />
      </div>
    </section>
  );
}

function BalanceRow({ label, value, revealed }: { label: string; value: number; revealed: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[13px] text-ink-soft">{label}</span>
      <span className="relative h-[22px] min-w-[130px] text-end">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={revealed ? 'shown' : 'hidden'}
            initial={{ opacity: 0, y: revealed ? 4 : -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: revealed ? -4 : 4 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 whitespace-nowrap text-[15px] text-ink"
            style={{ fontWeight: 800 }}
          >
            {revealed ? money(value) : <span className="text-muted">AED <span className="tracking-[0.14em]">*****</span></span>}
          </motion.span>
        </AnimatePresence>
      </span>
    </div>
  );
}

export function AccountCarousel() {
  const { balancesRevealed } = useStore();
  const [active, setActive] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    setActive(Math.round(el.scrollLeft / (el.clientWidth * 0.82)));
  };

  return (
    <section aria-label="Your accounts">
      <div
        ref={scroller}
        onScroll={onScroll}
        className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1"
      >
        {ACCOUNTS.map((a) => (
          <article
            key={a.id}
            className="w-[82%] shrink-0 snap-start rounded-card border border-line bg-card p-4 shadow-card"
          >
            <div className="flex items-center gap-3">
              <UaeFlagAvatar size={34} />
              <div className="min-w-0">
                <p className="truncate text-[14px] text-ink" style={{ fontWeight: 700 }}>{a.name}</p>
                <p className="mt-0.5 text-[12px] text-muted">{a.number}</p>
              </div>
            </div>
            <p className="mt-3 text-[20px] text-ink" style={{ fontWeight: 800 }}>
              {balancesRevealed
                ? money(a.availableBalance)
                : <span className="text-muted">AED <span className="tracking-[0.14em]">*****</span></span>}
            </p>
          </article>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-center gap-1.5">
        {ACCOUNTS.map((a, i) => (
          <span
            key={a.id}
            className={i === active
              ? 'h-1.5 w-[18px] rounded-full bg-brand'
              : 'h-1.5 w-1.5 rounded-full bg-[#D5DAE2]'}
          />
        ))}
      </div>
    </section>
  );
}
