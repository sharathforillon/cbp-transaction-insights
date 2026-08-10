import { useEffect } from 'react';
import { ChatSheet } from './chat/ChatSheet';
import { HomeScreen } from './shell/HomeScreen';
import { PhoneFrame } from './shell/PhoneFrame';
import { PresenterPanel } from './presenter/PresenterPanel';
import { TraceOverlay } from './presenter/TraceOverlay';
import { useStore } from './state/context';

export function App() {
  const {
    presenterOpen, setPresenterOpen, fullBleed, setFullBleed,
    traceOpen, closeTrace, openTrace, traces, messages,
  } = useStore();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      if (k === 'p') { e.preventDefault(); setPresenterOpen(!presenterOpen); }
      if (k === 'f') { e.preventDefault(); setFullBleed(!fullBleed); }
      if (k === 't') {
        e.preventDefault();
        if (traceOpen) { closeTrace(); return; }
        const last = [...messages].reverse().find((m) => m.traceId);
        if (last?.traceId) openTrace(last.traceId);
      }
      if (e.key === 'Escape') { closeTrace(); setPresenterOpen(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presenterOpen, setPresenterOpen, fullBleed, setFullBleed, traceOpen, closeTrace, openTrace, traces, messages]);

  return (
    <>
      <PhoneFrame>
        <HomeScreen />
        <ChatSheet />
      </PhoneFrame>
      <PresenterPanel />
      <TraceOverlay />
      {!fullBleed && (
        <p className="pointer-events-none fixed inset-x-0 bottom-1.5 text-center text-[11px] text-[#98A0AC]">
          Prototype · press <b>P</b> for presenter controls, <b>T</b> for the turn trace, <b>F</b> for full-bleed
        </p>
      )}
    </>
  );
}
