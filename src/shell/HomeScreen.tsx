import { AccountCarousel, AccountsSummaryCard } from './AccountsCard';
import { BottomNav } from './BottomNav';
import { BrandHeader } from './BrandHeader';
import { ConcaveDivider } from './Brand';
import { MoneyInsights } from './MoneyInsights';
import { PersonalOffers } from './PersonalOffers';
import { QuickActions } from './QuickActions';
import { StatusBar } from './StatusBar';
import { useStore } from '../state/context';

export function HomeScreen() {
  const { sheetOpen } = useStore();

  return (
    <div
      className="flex h-full flex-col bg-appbg transition-[filter] duration-300"
      style={sheetOpen ? { filter: 'saturate(0.82) brightness(0.92)' } : undefined}
      aria-hidden={sheetOpen}
    >
      <div className="header-gradient shrink-0">
        <StatusBar />
        <BrandHeader />
        {/* the accounts card overlaps this boundary */}
        <div className="relative pt-5">
          <ConcaveDivider />
        </div>
      </div>

      <div className="thin-scrollbar flex-1 overflow-y-auto overscroll-contain bg-appbg">
        <div className="-mt-[22px] space-y-6 px-5 pb-8">
          <AccountsSummaryCard />
          <AccountCarousel />
          <QuickActions />
          <MoneyInsights />
          <PersonalOffers />
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
