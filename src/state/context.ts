/* ------------------------------------------------------------------ *
 * The store's context, types and persistence.
 *
 * Kept apart from store.tsx so that file exports a component and nothing
 * else — React Fast Refresh only preserves state across a hot update when
 * a module's exports are all components.
 * ------------------------------------------------------------------ */

import { createContext, useContext } from 'react';
import type { Block, Category, Eligibility, Holding, Language, SessionState, Trace } from '../types';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  text?: string;
  blocks?: Block[];
  traceId?: string;
  language: Language;
  /** assistant messages reveal block by block, streaming their text */
  streaming?: boolean;
  dismissedOffer?: boolean;
}

export interface Store {
  messages: Message[];
  traces: Record<string, Trace>;
  sheetOpen: boolean;
  typing: boolean;
  composer: string;
  balancesRevealed: boolean;
  insightsHighlighted: boolean;
  /** true once a conversation has happened — gates the Chat History pill */
  hasHistory: boolean;
  presenterOpen: boolean;
  traceOpen: Trace | null;
  fullBleed: boolean;
  skipAnimations: boolean;
  holdings: Holding[];
  eligibility: Eligibility;

  setComposer: (v: string) => void;
  openSheet: () => void;
  closeSheet: () => void;
  toggleBalances: () => void;
  send: (utterance: string) => void;
  seedFromInsight: (insightId: string) => void;
  dismissOffer: (messageId: string, category?: Category) => void;
  /** called once an answer has finished revealing, so it never replays */
  completeStreaming: (messageId: string) => void;
  openTrace: (traceId: string) => void;
  closeTrace: () => void;
  setPresenterOpen: (v: boolean) => void;
  setFullBleed: (v: boolean) => void;
  setSkipAnimations: (v: boolean) => void;
  toggleHolding: (h: Holding) => void;
  setEligibilityFlag: (k: keyof Eligibility, v: boolean) => void;
  reset: () => void;
  /** clears the thread and returns to the greeting, without leaving the chat */
  restartChat: () => void;
  typeAndSend: (utterance: string) => void;
  flashInsights: () => void;
}

export const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const v = useContext(StoreContext);
  if (!v) throw new Error('useStore must be used inside StoreProvider');
  return v;
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------------------- message ids ---------------------------- */

let seq = 0;
export const nextId = () => `m${++seq}`;
export const currentSeq = () => seq;
export const setSeq = (n: number) => { seq = n; };

/* ---------------------------- persistence ---------------------------- */

/**
 * The conversation survives a reload — but not a coffee break. sessionStorage
 * rather than localStorage so a fresh tab starts clean, plus an inactivity
 * window so a demo never opens on yesterday's chatter. "Reset demo" clears it
 * outright.
 */
export const STORAGE_KEY = 'mashreq-insights-session-v3';

/**
 * Rendered blocks are persisted, so a change to any block's shape makes older
 * saved turns unrenderable. Bump this whenever a block type changes and the
 * stale thread is dropped instead of crashing the sheet.
 */
export const BLOCK_SCHEMA = 4;

/** Beyond this much inactivity the thread is stale and the app starts fresh. */
export const SESSION_TTL_MS = 30 * 60 * 1000;

export interface Persisted {
  savedAt: number;
  schema?: number;
  hasHistory?: boolean;
  messages: Message[];
  traces: Record<string, Trace>;
  session: SessionState;
  holdings: Holding[];
  eligibility: Eligibility;
  balancesRevealed: boolean;
  seq: number;
}

export function loadPersisted(): Persisted | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Persisted;
    if (!Array.isArray(parsed.messages)) return null;
    if (parsed.schema !== BLOCK_SCHEMA) {
      window.sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    if (!parsed.savedAt || Date.now() - parsed.savedAt > SESSION_TTL_MS) {
      window.sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    setSeq(parsed.seq ?? parsed.messages.length);
    // nothing re-streams on a reload — the history has already been "said"
    parsed.messages = parsed.messages.map((m) => ({ ...m, streaming: false }));
    return parsed;
  } catch {
    return null;
  }
}

export function savePersisted(state: Omit<Persisted, 'seq' | 'savedAt' | 'schema'>): void {
  try {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...state, seq: currentSeq(), savedAt: Date.now(), schema: BLOCK_SCHEMA }),
    );
  } catch {
    /* storage blocked or full — the demo still runs, it just will not survive a reload */
  }
}

export function clearPersisted(): void {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  setSeq(0);
}
