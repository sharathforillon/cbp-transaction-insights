import { Gift, Grid3x3, House, Send } from 'lucide-react';

const ITEMS = [
  { label: 'Overview', Icon: House, active: true },
  { label: 'Pay', Icon: Send, active: false },
  { label: 'Rewards', Icon: Gift, active: false },
  { label: 'Services', Icon: Grid3x3, active: false },
];

export function BottomNav() {
  return (
    <nav
      className="shrink-0 border-t border-line bg-card pb-2 pt-2"
      aria-label="Primary"
    >
      <ul className="grid grid-cols-4">
        {ITEMS.map(({ label, Icon, active }) => (
          <li key={label}>
            <button
              type="button"
              aria-current={active ? 'page' : undefined}
              className={[
                'flex w-full flex-col items-center gap-1 py-1',
                active ? 'text-brand' : 'text-muted',
              ].join(' ')}
            >
              <Icon size={21} strokeWidth={active ? 2 : 1.75} />
              <span className="text-[11px]" style={{ fontWeight: active ? 700 : 500 }}>{label}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
