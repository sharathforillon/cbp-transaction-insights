/** Shared brand marks, drawn rather than imaged so nothing loads over the network. */

export function LotusMark({ size = 22, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.5c2.6 2.4 3.9 5.1 3.9 8.1 0 2-.7 3.8-2 5.4 2.5-.5 4.4-1.9 5.7-4.2.5 3.9-1.4 7.1-5 8.7-1.9.8-3.4 1-5.2.5 1.1-.9 1.8-1.8 2.2-2.9-2.6.9-5 .4-7.2-1.5 2.3-.2 4-1 5.2-2.4-2.6-.6-4.3-2.2-5.1-4.7 1.9 1.1 3.7 1.4 5.4.9-1.6-1.6-2.3-3.5-2.1-5.7 1.4 1.2 2.7 1.9 4 2.1-.5-1.7-.4-3.3.2-4.3Z"
        fill={color}
      />
    </svg>
  );
}

export function LotusGradientMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="lotusGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--orange-grad-from)" />
          <stop offset="100%" stopColor="var(--orange-grad-to)" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.5c2.6 2.4 3.9 5.1 3.9 8.1 0 2-.7 3.8-2 5.4 2.5-.5 4.4-1.9 5.7-4.2.5 3.9-1.4 7.1-5 8.7-1.9.8-3.4 1-5.2.5 1.1-.9 1.8-1.8 2.2-2.9-2.6.9-5 .4-7.2-1.5 2.3-.2 4-1 5.2-2.4-2.6-.6-4.3-2.2-5.1-4.7 1.9 1.1 3.7 1.4 5.4.9-1.6-1.6-2.3-3.5-2.1-5.7 1.4 1.2 2.7 1.9 4 2.1-.5-1.7-.4-3.3.2-4.3Z"
        fill="url(#lotusGrad)"
      />
    </svg>
  );
}

export function UaeFlagAvatar({ size = 32 }: { size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ring-black/5"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg width={size} height={size} viewBox="0 0 24 24">
        <rect x="0" y="0" width="7" height="24" fill="#00732F" />
        <rect x="7" y="0" width="17" height="8" fill="#00732F" />
        <rect x="7" y="8" width="17" height="8" fill="#FFFFFF" />
        <rect x="7" y="16" width="17" height="8" fill="#000000" />
        <rect x="0" y="0" width="7" height="24" fill="#FF0000" />
      </svg>
    </span>
  );
}

/** The concave sweep where the white content area cuts up into the orange header. */
export function ConcaveDivider({ height = 34 }: { height?: number }) {
  return (
    <svg
      className="block w-full"
      style={{ height, marginBottom: -1 }}
      viewBox="0 0 375 34"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d="M0,34 L0,22 C120,-6 255,-6 375,22 L375,34 Z" fill="var(--bg)" />
    </svg>
  );
}

export function DirhamGlyph({ className = '' }: { className?: string }) {
  return <span className={className}>AED</span>;
}
