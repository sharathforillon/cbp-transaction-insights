import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Block, Category, Eligibility, Holding, Language, SessionState, Trace } from '../types';
import { INITIAL_SESSION, respond, respondToInsight } from '../engine';
import { makeCustomer } from '../engine/customer';
import {
  StoreContext, clearPersisted, loadPersisted, nextId, prefersReducedMotion, savePersisted,
  type Message, type Store,
} from './context';

const RESTORED = loadPersisted();

export function StoreProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Message[]>(RESTORED?.messages ?? []);
  const [traces, setTraces] = useState<Record<string, Trace>>(RESTORED?.traces ?? {});
  const [session, setSession] = useState<SessionState>(RESTORED?.session ?? INITIAL_SESSION);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const [composer, setComposer] = useState('');
  const [balancesRevealed, setBalancesRevealed] = useState(RESTORED?.balancesRevealed ?? false);
  const [insightsHighlighted, setInsightsHighlighted] = useState(false);
  const [hasHistory, setHasHistory] = useState(RESTORED?.hasHistory ?? false);
  const [presenterOpen, setPresenterOpen] = useState(false);
  const [traceOpen, setTraceOpen] = useState<Trace | null>(null);
  const [fullBleed, setFullBleed] = useState(false);
  const [skipAnimations, setSkipAnimations] = useState(false);
  const [holdings, setHoldings] = useState<Holding[]>(RESTORED?.holdings ?? makeCustomer().holdings);
  const [eligibility, setEligibility] = useState<Eligibility>(RESTORED?.eligibility ?? makeCustomer().eligibility);

  const lastSeed = useRef<string | null>(null);
  const timers = useRef<number[]>([]);
  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const customer = useMemo(() => makeCustomer({ holdings, eligibility }), [holdings, eligibility]);

  // Persist the conversation so a mid-demo reload does not lose the thread.
  useEffect(() => {
    savePersisted({ messages, traces, session, holdings, eligibility, balancesRevealed });
  }, [messages, traces, session, holdings, eligibility, balancesRevealed, hasHistory]);

  const instant = skipAnimations || prefersReducedMotion();

  const pushAssistant = useCallback((blocks: Block[], trace: Trace, language: Language) => {
    setTraces((t) => ({ ...t, [trace.id]: trace }));
    const delay = instant ? 0 : 600 + Math.round(Math.random() * 300);
    setTyping(true);
    const id = window.setTimeout(() => {
      setTyping(false);
      setMessages((m) => [
        ...m,
        { id: nextId(), role: 'assistant', blocks, traceId: trace.id, language, streaming: !instant },
      ]);
    }, delay);
    timers.current.push(id);
  }, [instant]);

  /**
   * Typing "refresh" starts the conversation over without touching the app.
   * Useful mid-demo: it clears the thread, the surfaced-insight memory and the
   * offer budget, and leaves you on the greeting rather than the home screen.
   */
  const RESTART_WORDS = /^(refresh|restart|reset|start over|clear chat)$/i;

  const restartChat = useCallback(() => {
    clearTimers();
    clearPersisted();
    setMessages([]);
    setTraces({});
    setSession(INITIAL_SESSION);
    setTyping(false);
    setComposer('');
    setHasHistory(false);
    lastSeed.current = null;
    setTraceOpen(null);
    setSheetOpen(true);
  }, []);

  const send = useCallback((utterance: string) => {
    const text = utterance.trim();
    if (!text) return;
    if (RESTART_WORDS.test(text)) { restartChat(); return; }
    lastSeed.current = null;
    setComposer('');
    setHasHistory(true);
    setMessages((m) => [...m, { id: nextId(), role: 'user', text, language: 'en' }]);
    const turn = respond(text, session, customer);
    setSession(turn.session);
    pushAssistant(turn.blocks, turn.trace, turn.trace.language);
  }, [session, customer, pushAssistant, restartChat]);

  const typeAndSend = useCallback((utterance: string) => {
    setSheetOpen(true);
    clearTimers();
    if (instant) {
      setComposer('');
      const id = window.setTimeout(() => send(utterance), 60);
      timers.current.push(id);
      return;
    }
    setComposer('');
    let i = 0;
    const step = () => {
      i += 1;
      setComposer(utterance.slice(0, i));
      if (i < utterance.length) {
        const id = window.setTimeout(step, 26 + Math.random() * 22);
        timers.current.push(id);
      } else {
        const id = window.setTimeout(() => send(utterance), 260);
        timers.current.push(id);
      }
    };
    const id = window.setTimeout(step, 240);
    timers.current.push(id);
  }, [instant, send]);

  // Tapping the insight card adds a turn and keeps the existing thread. Tapping
  // it again when that turn is already the latest just reopens the sheet —
  // nobody wants the same answer twice in a row.
  const seedFromInsight = useCallback((insightId: string) => {
    setSheetOpen(true);
    setHasHistory(true);
    const last = messages[messages.length - 1];
    if (lastSeed.current === insightId && last?.role === 'assistant') return;
    lastSeed.current = insightId;
    const turn = respondToInsight(insightId, session);
    setSession(turn.session);
    pushAssistant(turn.blocks, turn.trace, turn.trace.language);
  }, [messages, session, pushAssistant]);

  // An answer reveals itself once. After that it is part of the transcript and
  // renders whole, however many times the sheet is opened and closed.
  const completeStreaming = useCallback((messageId: string) => {
    setMessages((m) => (m.some((x) => x.id === messageId && x.streaming)
      ? m.map((x) => (x.id === messageId ? { ...x, streaming: false } : x))
      : m));
  }, []);

  const dismissOffer = useCallback((messageId: string, category?: Category) => {
    setMessages((m) => m.map((x) => (x.id === messageId ? { ...x, dismissedOffer: true } : x)));
    setSession((s) => ({
      ...s,
      dismissedCategories: category && !s.dismissedCategories.includes(category)
        ? [...s.dismissedCategories, category]
        : s.dismissedCategories,
    }));
  }, []);

  const flashInsights = useCallback(() => {
    setSheetOpen(false);
    setInsightsHighlighted(false);
    // Bring the card into view before the ring fires, or the highlight lands off-screen.
    const scrollId = window.setTimeout(() => {
      document
        .getElementById('money-insights-card')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 260);
    const id = window.setTimeout(() => setInsightsHighlighted(true), 620);
    const id2 = window.setTimeout(() => setInsightsHighlighted(false), 4400);
    timers.current.push(scrollId, id, id2);
  }, []);

  const reset = useCallback(() => {
    clearTimers();
    clearPersisted();
    setMessages([]);
    setTraces({});
    setSession(INITIAL_SESSION);
    setSheetOpen(false);
    setTyping(false);
    setComposer('');
    setBalancesRevealed(false);
    setInsightsHighlighted(false);
    setHasHistory(false);
    lastSeed.current = null;
    setTraceOpen(null);
    setHoldings(makeCustomer().holdings);
    setEligibility(makeCustomer().eligibility);
  }, []);

  const value: Store = {
    messages, traces, sheetOpen, typing, composer, balancesRevealed, insightsHighlighted, hasHistory,
    presenterOpen, traceOpen, fullBleed, skipAnimations, holdings, eligibility,
    setComposer,
    openSheet: () => setSheetOpen(true),
    closeSheet: () => setSheetOpen(false),
    toggleBalances: () => setBalancesRevealed((v) => !v),
    send,
    seedFromInsight,
    dismissOffer,
    completeStreaming,
    openTrace: (traceId) => setTraceOpen(traces[traceId] ?? null),
    closeTrace: () => setTraceOpen(null),
    setPresenterOpen,
    setFullBleed,
    setSkipAnimations,
    toggleHolding: (h) => setHoldings((list) => (list.includes(h) ? list.filter((x) => x !== h) : [...list, h])),
    setEligibilityFlag: (k, v) => setEligibility((e) => ({ ...e, [k]: v })),
    reset,
    restartChat,
    typeAndSend,
    flashInsights,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
