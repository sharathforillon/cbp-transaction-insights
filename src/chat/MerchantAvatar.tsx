/* ------------------------------------------------------------------ *
 * Merchant marks.
 *
 * Every mark below is drawn from scratch as inline SVG in the brand's
 * own colours — no logo files are fetched, scraped or bundled, so the
 * app still makes zero network requests and carries no third-party
 * image assets. Merchants without a drawn mark fall back to a tinted
 * lettermark.
 * ------------------------------------------------------------------ */

import type { ReactNode } from 'react';
import { avatarStyle } from '../engine/merchants';

interface Mark {
  bg: string;
  /** drawn inside a 32×32 viewBox */
  glyph: ReactNode;
  ring?: boolean;
}

const W = '#FFFFFF';

const LOGOS: Record<string, Mark> = {
  /* ------------------------------ shopping ------------------------------ */
  amazon: {
    bg: '#131A22',
    glyph: (
      <>
        <path d="M8 20.4c3.4 2.2 8.9 2.4 12.6.4" stroke="#FF9900" strokeWidth="2.1" strokeLinecap="round" fill="none" />
        <path d="M19.6 19.1l2.1 1.4-2.4.6" fill="#FF9900" />
        <text x="16" y="15.5" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={W} fontFamily="inherit">a</text>
      </>
    ),
  },
  noon: {
    bg: '#FEEE00',
    glyph: (
      <>
        <text x="16" y="21" textAnchor="middle" fontSize="14" fontWeight="800" fill="#1A1A1A" fontFamily="inherit">n</text>
        <circle cx="22" cy="11" r="2" fill="#1A1A1A" />
      </>
    ),
  },
  ikea: {
    bg: '#0058A3',
    glyph: (
      <>
        <ellipse cx="16" cy="16" rx="11" ry="7.5" fill="#FFDA1A" />
        <text x="16" y="19.4" textAnchor="middle" fontSize="8" fontWeight="800" fill="#0058A3" fontFamily="inherit">IKEA</text>
      </>
    ),
  },
  sharafdg: {
    bg: '#E4002B',
    glyph: <text x="16" y="20.5" textAnchor="middle" fontSize="11" fontWeight="800" fill={W} fontFamily="inherit">DG</text>,
  },
  dkny: {
    bg: '#111111',
    glyph: <text x="16" y="20" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={W} fontFamily="inherit">DKNY</text>,
  },

  /* ------------------------------ groceries ------------------------------ */
  carrefour: {
    bg: '#FFFFFF',
    ring: true,
    glyph: (
      <>
        <path d="M16 5.5 L9 16 L16 26.5 L12.5 16 Z" fill="#004E9E" />
        <path d="M16 5.5 L23 16 L16 26.5 L19.5 16 Z" fill="#E4002B" />
      </>
    ),
  },
  lulu: {
    bg: '#00954F',
    glyph: <text x="16" y="21" textAnchor="middle" fontSize="14" fontWeight="800" fill={W} fontFamily="inherit">L</text>,
  },
  spinneys: {
    bg: '#0C4B33',
    glyph: <text x="16" y="21" textAnchor="middle" fontSize="14" fontWeight="800" fill={W} fontFamily="inherit">S</text>,
  },
  unioncoop: {
    bg: '#1B6AA5',
    glyph: <text x="16" y="20.5" textAnchor="middle" fontSize="11" fontWeight="800" fill={W} fontFamily="inherit">UC</text>,
  },
  waitrose: {
    bg: '#4C9C2E',
    glyph: <text x="16" y="21" textAnchor="middle" fontSize="14" fontWeight="800" fill={W} fontFamily="inherit">W</text>,
  },

  /* -------------------------------- dining -------------------------------- */
  talabat: {
    bg: '#FF5A00',
    glyph: (
      <>
        <path d="M15 8.5v12.2c0 1.6 1 2.5 2.6 2.5h1.6" stroke={W} strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <path d="M11.6 13.2h7.6" stroke={W} strokeWidth="2.4" strokeLinecap="round" />
      </>
    ),
  },
  deliveroo: {
    bg: '#00CCBC',
    glyph: (
      <>
        <path d="M11 21.5 13 10l4.6 1.1L19 6.5l3.4.8-2.6 14.2z" fill={W} />
        <circle cx="16.4" cy="15.6" r="1.15" fill="#00CCBC" />
      </>
    ),
  },
  starbucks: {
    bg: '#006241',
    glyph: (
      <>
        <circle cx="16" cy="16" r="8" fill="none" stroke={W} strokeWidth="1.6" />
        <path d="M16 10.6l1.55 3.3 3.45.45-2.6 2.4.72 3.55L16 18.5l-3.12 1.8.72-3.55-2.6-2.4 3.45-.45z" fill={W} />
      </>
    ),
  },
  brews: {
    bg: '#8A5A2B',
    glyph: (
      <>
        <path d="M10 12h10v5.5a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4z" fill={W} />
        <path d="M20 13.5h1.6a2.2 2.2 0 0 1 0 4.4H20" stroke={W} strokeWidth="1.5" fill="none" />
      </>
    ),
  },
  shakeshack: {
    bg: '#4C9C2E',
    glyph: (
      <>
        <path d="M9.5 14.5c0-3 3-5 6.5-5s6.5 2 6.5 5z" fill={W} />
        <rect x="9.5" y="15.8" width="13" height="2.2" rx="1.1" fill={W} />
        <path d="M9.5 19.4h13c0 2.2-1.8 3.4-4 3.4h-5c-2.2 0-4-1.2-4-3.4z" fill={W} />
      </>
    ),
  },
  zuma: {
    bg: '#1A1A1A',
    glyph: <text x="16" y="21" textAnchor="middle" fontSize="14" fontWeight="800" fill={W} fontFamily="inherit">Z</text>,
  },

  /* ------------------------------- transport ------------------------------ */
  careem: {
    bg: '#3FB68B',
    glyph: (
      <>
        <path d="M20.5 12.4a5.6 5.6 0 1 0 0 7.2" stroke={W} strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <circle cx="21.6" cy="10.4" r="1.7" fill={W} />
      </>
    ),
  },
  uber: {
    bg: '#000000',
    glyph: <text x="16" y="20.5" textAnchor="middle" fontSize="11" fontWeight="800" fill={W} fontFamily="inherit">Uber</text>,
  },
  salik: {
    bg: '#0B3C74',
    glyph: (
      <>
        <rect x="9" y="12" width="2.6" height="10" rx="1.1" fill={W} />
        <rect x="20.4" y="12" width="2.6" height="10" rx="1.1" fill={W} />
        <rect x="9" y="10" width="14" height="2.8" rx="1.4" fill="#F5B335" />
      </>
    ),
  },
  enoc: {
    bg: '#0E7C5A',
    glyph: (
      <>
        <path d="M16 7.5c3.4 4 5.4 6.7 5.4 9.4a5.4 5.4 0 1 1-10.8 0c0-2.7 2-5.4 5.4-9.4z" fill={W} />
      </>
    ),
  },
  adnoc: {
    bg: '#00558C',
    glyph: (
      <>
        <path d="M16 7.5c3.4 4 5.4 6.7 5.4 9.4a5.4 5.4 0 1 1-10.8 0c0-2.7 2-5.4 5.4-9.4z" fill={W} />
        <path d="M16 12.5c1.6 2 2.6 3.4 2.6 4.7a2.6 2.6 0 1 1-5.2 0c0-1.3 1-2.7 2.6-4.7z" fill="#00558C" />
      </>
    ),
  },
  nol: {
    bg: '#B01F24',
    glyph: <text x="16" y="20.5" textAnchor="middle" fontSize="11" fontWeight="800" fill={W} fontFamily="inherit">nol</text>,
  },

  /* ------------------------------- utilities ------------------------------ */
  dewa: {
    bg: '#00843D',
    glyph: (
      <>
        <path d="M17.6 6.5 10.5 17.2h4.3l-1.4 8.3 7.5-11.2h-4.4z" fill="#FFD200" />
      </>
    ),
  },
  du: {
    bg: '#00B0B9',
    glyph: <text x="16" y="21" textAnchor="middle" fontSize="13" fontWeight="800" fill={W} fontFamily="inherit">du</text>,
  },
  etisalat: {
    bg: '#8DC63F',
    glyph: (
      <>
        <circle cx="16" cy="16" r="7.5" fill="none" stroke={W} strokeWidth="2.4" strokeDasharray="34 12" transform="rotate(-38 16 16)" />
      </>
    ),
  },
  netflix: {
    bg: '#111111',
    glyph: (
      <>
        <path d="M11.8 7.5h3.6l5 17h-3.6z" fill="#E50914" />
        <path d="M11.8 7.5h3.5v17h-3.5z" fill="#B1060F" opacity="0.85" />
        <path d="M16.9 7.5h3.5v17h-3.5z" fill="#E50914" />
      </>
    ),
  },
  spotify: {
    bg: '#1DB954',
    glyph: (
      <>
        <path d="M10 12.6c4-1.3 8.6-1 12.2 1" stroke={W} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        <path d="M10.8 16.6c3.3-1 7-.7 10 1" stroke={W} strokeWidth="1.9" strokeLinecap="round" fill="none" />
        <path d="M11.6 20.4c2.6-.8 5.5-.6 8 .8" stroke={W} strokeWidth="1.7" strokeLinecap="round" fill="none" />
      </>
    ),
  },

  /* --------------------------- cash and transfers -------------------------- */
  atm: {
    bg: '#5C6672',
    glyph: (
      <>
        <rect x="8" y="11" width="16" height="10" rx="2" fill="none" stroke={W} strokeWidth="1.8" />
        <circle cx="16" cy="16" r="2.4" fill={W} />
      </>
    ),
  },
  tfr_pak: {
    bg: '#01411C',
    glyph: (
      <>
        <path d="M19.5 12.5a4.6 4.6 0 1 0 0 7 5.6 5.6 0 1 1 0-7z" fill={W} />
        <path d="M21.2 13.4l.7 1.6 1.7.2-1.3 1.2.4 1.7-1.5-.9-1.5.9.4-1.7-1.3-1.2 1.7-.2z" fill={W} />
      </>
    ),
  },
  tfr_ind: {
    bg: '#FF9933',
    glyph: (
      <>
        <rect x="6" y="10" width="20" height="4" fill="#FF9933" />
        <rect x="6" y="14" width="20" height="4" fill={W} />
        <rect x="6" y="18" width="20" height="4" fill="#138808" />
        <circle cx="16" cy="16" r="1.9" fill="none" stroke="#000080" strokeWidth="1.1" />
      </>
    ),
  },
  salary: {
    bg: '#1E9E6A',
    glyph: (
      <>
        <path d="M16 8v11" stroke={W} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M12 15.5l4 4 4-4" stroke={W} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M10 23h12" stroke={W} strokeWidth="2.2" strokeLinecap="round" />
      </>
    ),
  },
};

/** Local transfers all share one mark — they are people, not brands. */
const PERSON_MARK: Mark = {
  bg: '#E7EEF9',
  glyph: (
    <>
      <circle cx="16" cy="13" r="4" fill="#2A5C9E" />
      <path d="M8.5 24.5c1.4-3.6 4.2-5.5 7.5-5.5s6.1 1.9 7.5 5.5z" fill="#2A5C9E" />
    </>
  ),
};

function markFor(key: string): Mark | null {
  if (LOGOS[key]) return LOGOS[key];
  if (key.startsWith('tfr_')) return PERSON_MARK;
  return null;
}

export function MerchantAvatar({ merchantKey, size = 32 }: { merchantKey: string; size?: number }) {
  const mark = markFor(merchantKey);

  if (mark) {
    return (
      <span
        aria-hidden="true"
        className="shrink-0 overflow-hidden rounded-full"
        style={{
          width: size,
          height: size,
          boxShadow: mark.ring ? 'inset 0 0 0 1px rgba(20,35,60,.12)' : undefined,
        }}
      >
        <svg width={size} height={size} viewBox="0 0 32 32" role="img">
          <rect width="32" height="32" rx="16" fill={mark.bg} />
          {mark.glyph}
        </svg>
      </span>
    );
  }

  const { bg, fg, glyph } = avatarStyle(merchantKey);
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full"
      style={{ width: size, height: size, background: bg, color: fg, fontSize: size * 0.46, fontWeight: 800 }}
    >
      {glyph}
    </span>
  );
}
