import type { PhotoProps } from './photo-props';

/** Ảnh mịn con voi tai to trên đồng cỏ khô (khung 140×140). */
export function ElephantPhoto({ className, style }: PhotoProps) {
  return (
    <svg viewBox="0 0 140 140" className={className} style={style} preserveAspectRatio="none">
      <defs>
        <linearGradient id="elephant-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd9a8" />
          <stop offset="1" stopColor="#fff3e0" />
        </linearGradient>
        <radialGradient id="elephant-skin" cx="0.45" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#b4bfd0" />
          <stop offset="1" stopColor="#7d8aa1" />
        </radialGradient>
      </defs>
      <rect width="140" height="140" fill="url(#elephant-sky)" />
      <rect y="116" width="140" height="24" fill="#d6b06a" />
      {/* tai */}
      <ellipse cx="28" cy="62" rx="28" ry="36" fill="#8794ab" />
      <ellipse cx="112" cy="62" rx="28" ry="36" fill="#8794ab" />
      <ellipse cx="30" cy="64" rx="16" ry="23" fill="#d6a4b2" />
      <ellipse cx="110" cy="64" rx="16" ry="23" fill="#d6a4b2" />
      {/* đầu */}
      <ellipse cx="70" cy="58" rx="33" ry="36" fill="url(#elephant-skin)" />
      {/* vòi */}
      <path d="M70 80 C 70 100, 64 114, 74 128" stroke="#95a1b6" strokeWidth="18" fill="none" strokeLinecap="round" />
      {/* ngà */}
      <path d="M56 86 q -6 10 2 16" stroke="#fffaf0" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M84 86 q 6 10 -2 16" stroke="#fffaf0" strokeWidth="5" fill="none" strokeLinecap="round" />
      {/* mắt */}
      <circle cx="56" cy="52" r="5" fill="#1d1a2b" />
      <circle cx="84" cy="52" r="5" fill="#1d1a2b" />
      <circle cx="57.5" cy="50.5" r="1.6" fill="#ffffff" />
      <circle cx="85.5" cy="50.5" r="1.6" fill="#ffffff" />
    </svg>
  );
}
