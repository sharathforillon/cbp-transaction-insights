import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, X, Zap } from 'lucide-react';
import { useStore } from '../state/context';
import { CARD_STEPS, EXTRAS, SCRIPT } from './script';
import { homeInsight } from '../engine/insights';

export function PresenterPanel() {
  const {
    presenterOpen, setPresenterOpen, typeAndSend, reset, skipAnimations, setSkipAnimations,
    eligibility, setEligibilityFlag, holdings, toggleHolding, seedFromInsight, fullBleed, setFullBleed,
  } = useStore();

  return (
    <AnimatePresence>
      {presenterOpen && (
        <motion.aside
          initial={{ x: '-100%' }}
          animate={{ x: 0 }}
          exit={{ x: '-100%' }}
          transition={{ type: 'spring', stiffness: 340, damping: 36 }}
          className="fixed inset-y-0 start-0 z-[70] flex w-[380px] max-w-[92vw] flex-col border-e border-line bg-white shadow-2xl"
          aria-label="Presenter controls"
        >
          <header className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <h2 className="text-[15px]" style={{ fontWeight: 800 }}>Presenter</h2>
              <p className="text-[11px] text-muted">P to toggle · T for the last trace · F for full-bleed</p>
            </div>
            <button
              type="button"
              onClick={() => setPresenterOpen(false)}
              aria-label="Close presenter controls"
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-appbg"
            >
              <X size={17} strokeWidth={2} />
            </button>
          </header>

          <div className="thin-scrollbar flex-1 overflow-y-auto px-4 py-4">
            <Section title="Eligibility & holdings">
              <p className="mb-2.5 text-[11px] leading-[1.45] text-muted">
                Flip a flag and re-run step 4. The offer disappears because the rule fails, not because
                the copy changed.
              </p>
              <Toggle
                label="Holds Cashback Card"
                hint="ON → RECOVER · OFF → UPGRADE"
                on={holdings.includes('cashback_card')}
                onChange={() => toggleHolding('cashback_card')}
              />
              <Toggle label="salaryVerified" on={eligibility.salaryVerified} onChange={(v) => setEligibilityFlag('salaryVerified', v)} />
              <Toggle label="creditPolicyPass" on={eligibility.creditPolicyPass} onChange={(v) => setEligibilityFlag('creditPolicyPass', v)} />
              <Toggle label="affordabilityPass" on={eligibility.affordabilityPass} onChange={(v) => setEligibilityFlag('affordabilityPass', v)} />
            </Section>

            <Section title="Demo script">
              <ul className="space-y-1.5">
                {SCRIPT.map((s) => (
                  <li key={s.n}>
                    <button
                      type="button"
                      onClick={() => (s.action === 'insightCard' ? seedFromInsight(homeInsight().id) : typeAndSend(s.utterance))}
                      className="w-full rounded-xl border border-line px-3 py-2 text-start transition-colors hover:border-brand hover:bg-[var(--tint)]"
                    >
                      <span className="flex items-baseline gap-2">
                        <span className="w-5 shrink-0 text-[11px] text-muted tabular-nums">{s.n}</span>
                        <span className="text-[13px] leading-[1.35] text-ink" style={{ fontWeight: 600 }}>{s.utterance}</span>
                      </span>
                      <span className="mt-0.5 block ps-7 text-[11px] text-muted">{s.expect}</span>
                      {s.note && (
                        <span className="mt-1 block ps-7 text-[11px] text-brand" style={{ fontWeight: 700 }}>↳ {s.note}</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </Section>

            <Section title="Card matching">
              <p className="mb-2.5 text-[11px] leading-[1.45] text-muted">
                All four cards priced against the same six months of real spend, net of fees.
              </p>
              <ul className="space-y-1.5">
                {CARD_STEPS.map((s) => (
                  <li key={s.n}>
                    <button
                      type="button"
                      onClick={() => typeAndSend(s.utterance)}
                      className="w-full rounded-xl border border-line px-3 py-2 text-start transition-colors hover:border-brand hover:bg-[var(--tint)]"
                    >
                      <span className="text-[13px] text-ink" style={{ fontWeight: 600 }}>{s.utterance}</span>
                      <span className="mt-0.5 block text-[11px] text-muted">{s.expect}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Section>

            <Section title="Spare questions">
              <ul className="space-y-1.5">
                {EXTRAS.map((s) => (
                  <li key={s.n}>
                    <button
                      type="button"
                      onClick={() => typeAndSend(s.utterance)}
                      className="w-full rounded-xl border border-line px-3 py-2 text-start transition-colors hover:border-brand hover:bg-[var(--tint)]"
                    >
                      <span className="text-[13px] text-ink" style={{ fontWeight: 600 }}>{s.utterance}</span>
                      <span className="mt-0.5 block text-[11px] text-muted">{s.expect}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Section>
          </div>

          <footer className="flex items-center gap-2 border-t border-line px-4 py-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3.5 py-2 text-[12px] text-white"
              style={{ fontWeight: 700 }}
            >
              <RotateCcw size={13} strokeWidth={2.25} />
              Reset demo
            </button>
            <button
              type="button"
              onClick={() => setSkipAnimations(!skipAnimations)}
              aria-pressed={skipAnimations}
              className={[
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12px]',
                skipAnimations ? 'border-brand bg-[var(--tint)] text-brand' : 'border-line text-ink-soft',
              ].join(' ')}
              style={{ fontWeight: 700 }}
            >
              <Zap size={13} strokeWidth={2.25} />
              Skip animations
            </button>
            <button
              type="button"
              onClick={() => setFullBleed(!fullBleed)}
              aria-pressed={fullBleed}
              className={[
                'ms-auto rounded-full border px-3 py-2 text-[12px]',
                fullBleed ? 'border-brand bg-[var(--tint)] text-brand' : 'border-line text-ink-soft',
              ].join(' ')}
              style={{ fontWeight: 700 }}
            >
              Full-bleed
            </button>
          </footer>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h3 className="mb-2 text-[11px] uppercase tracking-[0.12em] text-muted" style={{ fontWeight: 800 }}>
        {title}
      </h3>
      {children}
    </section>
  );
}

function Toggle({
  label, hint, on, onChange,
}: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="mb-1.5 flex w-full items-center justify-between rounded-xl border border-line px-3 py-2 text-start transition-colors hover:bg-appbg"
    >
      <span>
        <span className="block font-mono text-[12px] text-ink" style={{ fontWeight: 600 }}>{label}</span>
        {hint && <span className="block text-[11px] text-muted">{hint}</span>}
      </span>
      <span
        className={['relative h-5 w-9 shrink-0 rounded-full transition-colors', on ? 'bg-[var(--success)]' : 'bg-[#D2D7DF]'].join(' ')}
      >
        <span
          className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all"
          style={{ insetInlineStart: on ? 18 : 2 }}
        />
      </span>
    </button>
  );
}
