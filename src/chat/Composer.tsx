import { useRef } from 'react';
import { ChevronRight } from 'lucide-react';
import { useStore } from '../state/context';

const MAX = 500;

export function Composer() {
  const { composer, setComposer, send } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const disabled = composer.trim().length === 0;

  return (
    <form
      className="flex items-center gap-2 border-t border-line bg-card px-4 pb-4 pt-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!disabled) send(composer);
      }}
    >
      <div className="flex flex-1 items-center gap-2 rounded-full bg-appbg px-4 py-3">
        <input
          ref={input}
          dir="auto"
          value={composer}
          maxLength={MAX}
          onChange={(e) => setComposer(e.target.value)}
          placeholder="Ask anything..."
          aria-label="Ask anything about your money"
          className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-muted"
        />
        <span className="shrink-0 text-[13px] text-muted tabular-nums">{composer.length}/{MAX}</span>
      </div>
      <button
        type="submit"
        disabled={disabled}
        aria-label="Send message"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-white transition-[opacity,transform] active:scale-95 disabled:opacity-40"
      >
        <ChevronRight size={22} strokeWidth={2.5} className="rtl:rotate-180" />
      </button>
    </form>
  );
}
