/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'orange-from': 'var(--orange-grad-from)',
        'orange-to': 'var(--orange-grad-to)',
        brand: 'var(--brand-orange)',
        navy: 'var(--navy)',
        ink: 'var(--ink)',
        'ink-soft': 'var(--ink-soft)',
        muted: 'var(--muted)',
        appbg: 'var(--bg)',
        card: 'var(--card)',
        line: 'var(--border)',
        tint: 'var(--tint)',
        'bar-idle': 'var(--bar-idle)',
        success: 'var(--success)',
        gold: 'var(--gold)',
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        ar: ['IBM Plex Sans Arabic', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        hi: ['Noto Sans Devanagari', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      borderRadius: { card: '16px', sheet: '24px' },
      boxShadow: {
        card: '0 2px 10px rgba(20,35,60,.06)',
        sheet: '0 -8px 40px rgba(15,25,45,.18)',
        phone: '0 40px 90px rgba(15,25,45,.28), 0 6px 18px rgba(15,25,45,.16)',
      },
    },
  },
  plugins: [],
};
