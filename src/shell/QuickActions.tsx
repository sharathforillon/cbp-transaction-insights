import { Banknote, CreditCard, FileText, ShieldX } from 'lucide-react';

const ACTIONS = [
  { label: 'Pay cards', Icon: CreditCard },
  { label: 'Cardless cash', Icon: Banknote },
  { label: 'E-statement', Icon: FileText },
  { label: 'Block and replace', Icon: ShieldX },
];

export function QuickActions() {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[18px]" style={{ fontWeight: 800 }}>Quick actions</h2>
        <button type="button" className="text-[13px] text-brand" style={{ fontWeight: 700 }}>Edit</button>
      </div>
      <div className="rounded-card border border-line bg-card px-2 py-4 shadow-card">
        <ul className="grid grid-cols-4">
          {ACTIONS.map(({ label, Icon }) => (
            <li key={label}>
              <button type="button" className="flex w-full flex-col items-center gap-2 px-1">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-tint">
                  <Icon size={20} strokeWidth={1.75} className="text-[var(--brand-orange)]" />
                </span>
                <span className="text-center text-[12px] leading-[1.25] text-ink-soft">{label}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
