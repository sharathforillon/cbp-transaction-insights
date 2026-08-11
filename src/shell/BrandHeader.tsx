import { useRef } from 'react';
import { Bell, MessagesSquare } from 'lucide-react';
import { LotusMark } from './Brand';
import { useStore } from '../state/context';

const TABS = ['Accounts', 'Cards', 'Wealth', 'Mashreq Gold'];

export function BrandHeader() {
  const { openSheet, setPresenterOpen, presenterOpen } = useStore();
  const taps = useRef<number[]>([]);

  // Triple-tap the logo opens the presenter drawer — the no-keyboard escape hatch.
  const onLogoTap = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 800), now];
    if (taps.current.length >= 3) {
      taps.current = [];
      setPresenterOpen(!presenterOpen);
    }
  };

  return (
    <div className="px-5 pb-1">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onLogoTap}
          className="flex items-center gap-3 rounded-lg py-1 pe-2 text-start"
          aria-label="Mashreq NEO PLUS Al Islami — triple tap for presenter controls"
        >
          <LotusMark size={38} />
          <span className="h-7 w-px bg-white/45" />
          <span className="leading-none text-white">
            <span className="block text-[19px] tracking-[0.02em]">
              <span style={{ fontWeight: 300 }}>NEO</span>
              <span style={{ fontWeight: 800 }}> PLUS</span>
            </span>
            <span className="mt-1 block text-[10px] tracking-[0.22em] text-white/85" style={{ fontWeight: 600 }}>
              AL ISLAMI
            </span>
          </span>
        </button>

        <div className="flex items-center gap-2">
          <HeaderCircle label="Open chat" onClick={openSheet}>
            <MessagesSquare size={20} strokeWidth={1.75} className="text-[var(--brand-orange)]" />
          </HeaderCircle>
          <HeaderCircle label="Notifications">
            <Bell size={20} strokeWidth={1.75} className="text-[var(--brand-orange)]" />
            <span className="absolute end-2.5 top-2.5 h-2 w-2 rounded-full bg-[#E5342A] ring-2 ring-white" />
          </HeaderCircle>
          <span
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[15px] text-[var(--brand-orange)]"
            style={{ fontWeight: 700 }}
            aria-label="Your profile"
          >
            SK
          </span>
        </div>
      </div>

      <div className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1">
        {TABS.map((tab, i) => (
          <button
            key={tab}
            type="button"
            className={[
              'shrink-0 rounded-full px-4 py-2 text-[13px] transition-colors',
              i === 0 ? 'bg-white text-[var(--brand-orange)]' : 'bg-white/[0.22] text-white',
            ].join(' ')}
            style={{ fontWeight: i === 0 ? 700 : 600 }}
            aria-current={i === 0 ? 'page' : undefined}
          >
            {tab}
          </button>
        ))}
      </div>
    </div>
  );
}

function HeaderCircle({
  children, label, onClick,
}: { children: React.ReactNode; label: string; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white transition-transform active:scale-95"
    >
      {children}
    </button>
  );
}
