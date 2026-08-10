import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useStore } from '../state/context';
import { Composer } from './Composer';
import { EmptyState } from './EmptyState';
import { MessageView } from './Message';

export function ChatSheet() {
  const { sheetOpen, closeSheet, messages, typing } = useStore();
  const scroller = useRef<HTMLDivElement>(null);

  const hasThread = messages.length > 0;

  /**
   * Stick-to-bottom, the way a streaming chat should behave: the view follows
   * the answer as it writes itself, and lets go the moment the customer
   * scrolls up to read something. Scrolling back to the bottom re-arms it.
   */
  const stick = useRef(true);

  const atBottom = (el: HTMLDivElement) => el.scrollHeight - el.scrollTop - el.clientHeight < 48;

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onScroll = () => { stick.current = atBottom(el); };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [sheetOpen]);

  // A new turn always re-arms the follow, and opens on the newest message.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (!hasThread) {
      el.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    stick.current = true;
    el.scrollTo({ top: el.scrollHeight, behavior: sheetOpen ? 'smooth' : 'auto' });
  }, [messages.length, typing, sheetOpen, hasThread]);

  // The answer grows a character and a card at a time. Follow it with a direct
  // scrollTop rather than a smooth scroll — smooth animations queue up against
  // each other at this update rate and the result stutters.
  useEffect(() => {
    const el = scroller.current;
    const content = el?.firstElementChild;
    if (!el || !content || !hasThread) return;
    const observer = new ResizeObserver(() => {
      if (stick.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, [sheetOpen, messages.length, hasThread]);

  return (
    <AnimatePresence>
      {sheetOpen && (
        <>
          <motion.div
            className="absolute inset-0 z-30 bg-black/25"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeSheet}
            aria-hidden="true"
          />
          <motion.section
            role="dialog"
            aria-label="Mashreq chat"
            className="absolute inset-x-0 bottom-0 z-40 flex h-[88%] flex-col rounded-t-[24px] bg-card shadow-sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.5 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120 || info.velocity.y > 600) closeSheet();
            }}
          >
            <div className="flex shrink-0 items-center justify-center pb-1 pt-2.5">
              <span className="h-1 w-9 rounded-full bg-[#D8DDE5]" />
              <button
                type="button"
                onClick={closeSheet}
                aria-label="Close chat"
                className="absolute end-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-appbg"
              >
                <X size={17} strokeWidth={2} />
              </button>
            </div>

            <div ref={scroller} className="thin-scrollbar flex-1 overflow-y-auto overscroll-contain">
              {messages.length === 0 ? (
                <EmptyState />
              ) : (
                <div className="space-y-4 px-4 pb-6 pt-3">
                  {messages.map((m, i) => (
                    <MessageView key={m.id} message={m} isLast={i === messages.length - 1} />
                  ))}
                  {typing && <TypingIndicator />}
                </div>
              )}
            </div>

            <Composer />
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
}

function TypingIndicator() {
  return (
    <div
      className="inline-flex items-center gap-1.5 rounded-[16px_16px_16px_4px] border border-line bg-appbg px-3.5 py-3"
      role="status"
      aria-label="Assistant is typing"
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="dot h-1.5 w-1.5 rounded-full bg-muted"
          style={{ animationDelay: `${i * 0.16}s` }}
        />
      ))}
    </div>
  );
}
