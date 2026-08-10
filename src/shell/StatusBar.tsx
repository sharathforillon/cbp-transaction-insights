export function StatusBar() {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between px-6 pt-1 text-white" aria-hidden="true">
      <span className="text-[15px] font-700 tracking-[-0.01em]" style={{ fontWeight: 700 }}>
        12:04
      </span>
      <div className="flex items-center gap-1.5">
        {/* cellular */}
        <svg width="18" height="12" viewBox="0 0 18 12" fill="none">
          {[0, 1, 2, 3].map((i) => (
            <rect
              key={i}
              x={i * 4.5}
              y={9 - i * 2.6}
              width="3"
              height={3 + i * 2.6}
              rx="1"
              fill="white"
              opacity={i === 3 ? 0.45 : 1}
            />
          ))}
        </svg>
        {/* wifi */}
        <svg width="16" height="12" viewBox="0 0 16 12" fill="none">
          <path d="M1 4.2A11 11 0 0 1 15 4.2" stroke="white" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M3.6 6.9a7.2 7.2 0 0 1 8.8 0" stroke="white" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="8" cy="10" r="1.3" fill="white" />
        </svg>
        {/* battery */}
        <svg width="26" height="13" viewBox="0 0 26 13" fill="none">
          <rect x="0.6" y="0.6" width="21" height="11.8" rx="3.4" stroke="white" strokeOpacity="0.6" strokeWidth="1.1" />
          <rect x="2.2" y="2.2" width="15.5" height="8.6" rx="2.2" fill="white" />
          <path d="M23.4 4.4v4.2c1-.3 1.6-1 1.6-2.1s-.6-1.8-1.6-2.1Z" fill="white" fillOpacity="0.65" />
        </svg>
      </div>
    </div>
  );
}
