import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, MinusCircle, X, XCircle } from 'lucide-react';
import { useStore } from '../state/context';

export function TraceOverlay() {
  const { traceOpen, closeTrace } = useStore();

  return (
    <AnimatePresence>
      {traceOpen && (
        <motion.aside
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', stiffness: 340, damping: 36 }}
          className="fixed inset-y-0 end-0 z-[70] flex w-[560px] max-w-[96vw] flex-col border-s border-line bg-white shadow-2xl"
          aria-label="Turn trace"
        >
          <header className="flex items-start justify-between border-b border-line px-4 py-3">
            <div className="min-w-0">
              <h2 className="text-[15px]" style={{ fontWeight: 800 }}>Turn trace</h2>
              <p className="truncate font-mono text-[11px] text-muted">“{traceOpen.utterance}”</p>
            </div>
            <button
              type="button"
              onClick={closeTrace}
              aria-label="Close trace"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-appbg"
            >
              <X size={17} strokeWidth={2} />
            </button>
          </header>

          <div className="thin-scrollbar flex-1 overflow-y-auto px-4 py-4 font-mono text-[12px]">
            <Row label="language" value={traceOpen.language} />
            <Row label="intent" value={traceOpen.intent} />
            <Row
              label="confidence"
              value={traceOpen.confidence.toFixed(2)}
              tone={traceOpen.confidence >= 0.75 ? 'good' : traceOpen.confidence >= 0.45 ? 'warn' : 'bad'}
            />
            <Row label="query fn" value={`query.${traceOpen.queryFn}()`} />
            <Row label="latency" value={`${traceOpen.latencyMs} ms`} tone={traceOpen.latencyMs < 4000 ? 'good' : 'bad'} />
            <Row label="signals" value={traceOpen.matchedSignals.join(', ') || '—'} />
            {traceOpen.inherited.length > 0 && <Row label="inherited" value={traceOpen.inherited.join(', ')} tone="warn" />}
            <Row label="blocks" value={traceOpen.blockTypes.join(' → ')} />

            <Heading>entities</Heading>
            <Json value={traceOpen.entities} />

            <Heading>offer decision</Heading>
            <div className="mb-3 rounded-lg border border-line">
              {traceOpen.offerDecision.suppressedBy && (
                <p className="flex items-start gap-2 border-b border-line bg-[#FFF7EC] px-3 py-2 text-[11px] leading-[1.5] text-[#8A5A11]">
                  <MinusCircle size={13} className="mt-[2px] shrink-0" />
                  {traceOpen.offerDecision.suppressedBy}
                </p>
              )}
              {traceOpen.offerDecision.ruleEvaluations.length === 0 && !traceOpen.offerDecision.suppressedBy && (
                <p className="px-3 py-2 text-[11px] text-muted">no rules evaluated</p>
              )}
              <ul>
                {traceOpen.offerDecision.ruleEvaluations.map((r, i) => (
                  <li key={i} className="flex items-start gap-2 border-b border-line px-3 py-2 last:border-b-0">
                    {r.passed
                      ? <CheckCircle2 size={13} className="mt-[2px] shrink-0 text-[var(--success)]" />
                      : <XCircle size={13} className="mt-[2px] shrink-0 text-[#C2C8D2]" />}
                    <span className="min-w-0">
                      <span className="block text-[11px] text-ink" style={{ fontWeight: 700 }}>{r.ruleId}</span>
                      <span className="block text-[11px] leading-[1.45] text-muted">{r.reason}</span>
                    </span>
                  </li>
                ))}
              </ul>
              {traceOpen.offerDecision.offer && (
                <p className="border-t border-line bg-[#F2FAF6] px-3 py-2 text-[11px] text-[#166B4A]">
                  rendered {traceOpen.offerDecision.offer.archetype} · amount computed from{' '}
                  {traceOpen.offerDecision.offer.evidenceTxnIds.length} ledger rows
                </p>
              )}
            </div>

            <Heading>stages</Heading>
            <ul className="mb-3 rounded-lg border border-line">
              {traceOpen.stages.map((s) => (
                <li key={s.stage} className="flex justify-between border-b border-line px-3 py-1.5 text-[11px] last:border-b-0">
                  <span className="text-ink-soft">{s.stage}</span>
                  <span className="text-muted">{s.ms} ms</span>
                </li>
              ))}
            </ul>

            <Heading>ResultObject</Heading>
            <Json value={traceOpen.result} />
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-1.5 mt-4 text-[10px] uppercase tracking-[0.14em] text-muted" style={{ fontWeight: 800 }}>
      {children}
    </h3>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'warn' | 'bad' }) {
  const color = tone === 'good' ? 'var(--success)' : tone === 'warn' ? '#B4791A' : tone === 'bad' ? '#C0392B' : 'var(--ink)';
  return (
    <div className="flex items-start gap-3 border-b border-line py-1.5">
      <span className="w-[86px] shrink-0 text-[11px] text-muted">{label}</span>
      <span className="min-w-0 flex-1 break-words text-[11px]" style={{ color, fontWeight: 600 }}>{value}</span>
    </div>
  );
}

/** Minimal JSON syntax highlighter — dark-on-light, developer-console styling. */
function Json({ value }: { value: unknown }) {
  const raw = JSON.stringify(value, null, 2) ?? 'null';
  const html = raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/("(?:\\.|[^"\\])*")(\s*:)?/g, (_m, str: string, colon?: string) =>
      colon
        ? `<span style="color:#8250DF">${str}</span>${colon}`
        : `<span style="color:#0A7C42">${str}</span>`)
    .replace(/\b(-?\d+\.?\d*)\b/g, '<span style="color:#B3541E">$1</span>')
    .replace(/\b(true|false|null)\b/g, '<span style="color:#0550AE">$1</span>');

  return (
    <pre
      className="thin-scrollbar mb-2 max-h-[340px] overflow-auto rounded-lg border border-line bg-[#FBFCFD] p-3 text-[11px] leading-[1.5]"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
