import type { ReactNode } from 'react';
import { useStore } from '../state/context';

/**
 * A realistic device frame so the prototype projects well from a laptop.
 * `F` drops the bezel for a clean full-bleed screenshot.
 */
export function PhoneFrame({ children }: { children: ReactNode }) {
  const { fullBleed } = useStore();

  if (fullBleed) {
    return (
      <div className="relative mx-auto h-[100dvh] w-full max-w-[430px] overflow-hidden bg-appbg">
        {children}
      </div>
    );
  }

  return (
    <div className="flex h-[100dvh] items-center justify-center p-4">
      <div className="relative">
        <div
          className="relative rounded-[52px] bg-[#0E1420] p-[11px] shadow-phone"
          style={{ width: 402, height: 'min(844px, calc(100dvh - 72px))' }}
        >
          {/* side buttons */}
          <span className="absolute -start-[3px] top-[150px] h-8 w-[3px] rounded-s bg-[#2A3040]" />
          <span className="absolute -start-[3px] top-[196px] h-14 w-[3px] rounded-s bg-[#2A3040]" />
          <span className="absolute -start-[3px] top-[264px] h-14 w-[3px] rounded-s bg-[#2A3040]" />
          <span className="absolute -end-[3px] top-[212px] h-20 w-[3px] rounded-e bg-[#2A3040]" />

          <div className="relative h-full w-full overflow-hidden rounded-[42px] bg-appbg">
            {/* dynamic island */}
            <span className="pointer-events-none absolute left-1/2 top-2.5 z-50 h-[26px] w-[104px] -translate-x-1/2 rounded-full bg-black" />
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
