import { CreditCard, PiggyBank, Sparkles } from 'lucide-react';
import { useStore } from '../state/context';

interface HomeOffer {
  tag: string;
  title: string;
  body: string;
  from: string;
  to: string;
  Icon: typeof CreditCard;
  /** opens the card comparison in chat */
  ask?: string;
}

const OFFERS: HomeOffer[] = [
  {
    tag: 'Card matching',
    title: 'Find the card that fits your spending',
    body: 'We compare all four Mashreq cards against your last six months.',
    from: '#0F2340',
    to: '#24507F',
    Icon: Sparkles,
    ask: 'How can I save more money on my spending?',
  },
  {
    tag: 'Credit Card',
    title: 'Revolving balance transfer',
    body: 'Move a balance across and pay it down over up to 12 months.',
    from: '#F05A1E',
    to: '#FBA919',
    Icon: CreditCard,
  },
  {
    tag: 'Everyday Cashback',
    title: 'Get up to 10% cashback',
    body: 'On groceries, dining and fuel with the Mashreq Cashback Card.',
    from: '#13294B',
    to: '#3A5F94',
    Icon: PiggyBank,
  },
];

export function PersonalOffers() {
  const { send, openSheet } = useStore();

  const open = (ask?: string) => {
    if (!ask) return;
    openSheet();
    send(ask);
  };

  return (
    <section aria-label="Your personal offers">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[18px]" style={{ fontWeight: 800 }}>Your personal offers</h2>
        <button type="button" className="text-[13px] text-brand" style={{ fontWeight: 700 }}>View all</button>
      </div>

      <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1">
        {OFFERS.map((o) => (
          <article
            key={o.title}
            className="w-[76%] shrink-0 snap-start overflow-hidden rounded-card border border-line bg-card shadow-card"
          >
            <button
              type="button"
              onClick={() => open(o.ask)}
              disabled={!o.ask}
              className="w-full text-start disabled:cursor-default"
              aria-label={o.ask ? `${o.title} — open in chat` : o.title}
            >
              <div
                className="flex h-[86px] items-center justify-center"
                style={{ background: `linear-gradient(135deg, ${o.from} 0%, ${o.to} 100%)` }}
              >
                <o.Icon size={30} strokeWidth={1.5} className="text-white/95" />
              </div>
              <div className="p-3.5">
                <span className="inline-block rounded-full bg-appbg px-2 py-[3px] text-[10px] text-ink-soft" style={{ fontWeight: 700 }}>
                  {o.tag}
                </span>
                <h3 className="mt-2 text-[15px] leading-tight text-ink" style={{ fontWeight: 700 }}>{o.title}</h3>
                <p className="mt-1 text-[12px] leading-[1.45] text-muted">{o.body}</p>
                {o.ask && (
                  <span className="mt-2 inline-block text-[12px] text-brand" style={{ fontWeight: 700 }}>
                    Ask about this →
                  </span>
                )}
              </div>
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
