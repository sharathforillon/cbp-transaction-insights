import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { isRTL, fontClassFor } from '../engine/format';
import type { Message as Msg } from '../state/context';
import { useStore, prefersReducedMotion } from '../state/context';
import { BlockView } from './Blocks';

const CHAR_MS = 18;

export function MessageView({ message, isLast = true }: { message: Msg; isLast?: boolean }) {
  const { openTrace, skipAnimations, completeStreaming } = useStore();
  const rtl = isRTL(message.language);
  const font = fontClassFor(message.language);

  if (message.role === 'user') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="flex justify-end"
      >
        <p
          dir="auto"
          className={`max-w-[78%] rounded-[16px_16px_4px_16px] bg-brand px-3.5 py-2.5 text-[14px] leading-[1.5] text-white ${font}`}
        >
          {message.text}
        </p>
      </motion.div>
    );
  }

  return (
    <AssistantMessage
      message={message}
      rtl={rtl}
      font={font}
      // Only the newest answer ever animates. Anything above it in the thread
      // renders whole — closing and reopening the sheet must not replay the
      // history, and a message that has finished is finished for good.
      instant={skipAnimations || prefersReducedMotion() || !message.streaming || !isLast}
      onStreamComplete={() => completeStreaming(message.id)}
      onLongPress={() => message.traceId && openTrace(message.traceId)}
    />
  );
}

function AssistantMessage({
  message, rtl, font, instant, onLongPress, onStreamComplete,
}: {
  message: Msg;
  rtl: boolean;
  font: string;
  instant: boolean;
  onLongPress: () => void;
  onStreamComplete: () => void;
}) {
  const blocks = message.blocks ?? [];
  const [revealed, setRevealed] = useState(instant ? blocks.length : 0);
  const [streamed, setStreamed] = useState<Record<number, string>>({});
  const timers = useRef<number[]>([]);

  // Kept in a ref so the cascade effect does not restart when the parent
  // re-renders and hands down a fresh closure.
  const done = useRef(onStreamComplete);
  done.current = onStreamComplete;

  useEffect(() => {
    if (instant) {
      setRevealed(blocks.length);
      return;
    }
    let cancelled = false;
    const run = (index: number) => {
      if (cancelled) return;
      if (index >= blocks.length) {
        done.current();
        return;
      }
      setRevealed(index + 1);
      const b = blocks[index];
      if (b.type === 'text') {
        const full = b.text;
        let i = 0;
        const tick = () => {
          if (cancelled) return;
          i += 1;
          setStreamed((s) => ({ ...s, [index]: full.slice(0, i) }));
          if (i < full.length) {
            timers.current.push(window.setTimeout(tick, CHAR_MS));
          } else {
            timers.current.push(window.setTimeout(() => run(index + 1), 140));
          }
        };
        tick();
      } else {
        timers.current.push(window.setTimeout(() => run(index + 1), 180));
      }
    };
    run(0);
    return () => {
      cancelled = true;
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
    // blocks are immutable for the lifetime of a message
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instant]);

  // Browsers throttle timers to a crawl in background tabs, which leaves a
  // half-written answer frozen mid-sentence. Coming back to the tab finishes it.
  useEffect(() => {
    if (instant) return;
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
      setStreamed(Object.fromEntries(
        blocks.map((b, i) => [i, b.type === 'text' ? b.text : '']),
      ));
      setRevealed(blocks.length);
      done.current();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instant]);

  const press = useRef<number | null>(null);
  const start = () => {
    press.current = window.setTimeout(onLongPress, 550);
  };
  const end = () => {
    if (press.current) window.clearTimeout(press.current);
    press.current = null;
  };

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className={`space-y-2.5 ${font}`}
      onPointerDown={start}
      onPointerUp={end}
      onPointerLeave={end}
      onContextMenu={(e) => { e.preventDefault(); onLongPress(); }}
    >
      {blocks.slice(0, revealed).map((b, i) => (
        <motion.div
          key={i}
          initial={instant ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
        >
          <BlockView
            block={b}
            messageId={message.id}
            animate={!instant}
            dismissedOffer={message.dismissedOffer}
            streamedText={b.type === 'text' ? (instant ? undefined : streamed[i] ?? '') : undefined}
          />
        </motion.div>
      ))}
    </div>
  );
}
