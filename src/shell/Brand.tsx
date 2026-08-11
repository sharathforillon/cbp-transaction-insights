/** Shared brand marks, drawn rather than imaged so nothing loads over the network. */

/**
 * The Mashreq mark: six leaves fanning out from a single point, each running
 * from yellow at the base to red-orange at the tip.
 *
 * Drawn from one leaf primitive rotated about a shared origin, so the shape
 * stays true at 22px in the header and at 28px in the chat.
 */
const ORIGIN = { x: 1010, y: 640 };

/** angle in degrees (clockwise from east), length, half-width */
const PETALS: [number, number, number][] = [
  [176, 1000, 104],
  [203, 880, 118],
  [250, 655, 110],
  [272, 600, 78],
  [295, 480, 92],
  [318, 430, 74],
];

/** A lens shape along +X: base at the origin, tip at `length`. */
function leafPath(length: number, halfWidth: number): string {
  const c = length * 0.52;
  return `M0 0 Q${c} ${-halfWidth} ${length} 0 Q${c} ${halfWidth} 0 0Z`;
}

function LotusPetals({ fill }: { fill: string }) {
  return (
    <g transform={`translate(${ORIGIN.x} ${ORIGIN.y})`}>
      {PETALS.map(([angle, length, halfWidth]) => (
        <path
          key={`${angle}-${length}`}
          d={leafPath(length, halfWidth)}
          transform={`rotate(${angle})`}
          fill={fill}
        />
      ))}
    </g>
  );
}

const VIEW_BOX = '0 0 1420 760';

export function LotusMark({ size = 22, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <svg
      width={size}
      height={size * 0.54}
      viewBox={VIEW_BOX}
      fill="none"
      aria-hidden="true"
      style={{ overflow: 'visible' }}
    >
      <LotusPetals fill={color} />
    </svg>
  );
}

export function LotusGradientMark({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size * 0.54}
      viewBox={VIEW_BOX}
      fill="none"
      aria-hidden="true"
      style={{ overflow: 'visible' }}
    >
      <defs>
        {/* Along the leaf, not the canvas: yellow where the leaves meet,
            red-orange at every tip. */}
        <linearGradient id="mashreqLeaf" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F9C513" />
          <stop offset="55%" stopColor="#EF7F1F" />
          <stop offset="100%" stopColor="#E0412A" />
        </linearGradient>
      </defs>
      <LotusPetals fill="url(#mashreqLeaf)" />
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
