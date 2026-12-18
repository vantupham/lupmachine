import type { PhotoProps } from './photo-props';

/** Ảnh mịn con thỏ nâu tai dài trên bãi cỏ (khung 140×140). */
export function RabbitPhoto({ className, style }: PhotoProps) {
  return (
    <svg viewBox="0 0 140 140" className={className} style={style} preserveAspectRatio="none">
      <defs>
        <linearGradient id="rabbit-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d3eef9" />
          <stop offset="1" stopColor="#f2fbff" />
        </linearGradient>
        <radialGradient id="rabbit-fur" cx="0.45" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#d8b48d" />
          <stop offset="1" stopColor="#a97f58" />
        </radialGradient>
      </defs>
      <rect width="140" height="140" fill="url(#rabbit-sky)" />
      <rect y="114" width="140" height="26" fill="#7cc062" />
      {/* tai */}
      <ellipse cx="50" cy="34" rx="13" ry="33" fill="#b88d64" />
      <ellipse cx="90" cy="34" rx="13" ry="33" fill="#b88d64" />
      <ellipse cx="50" cy="36" rx="6" ry="24" fill="#f3b3c3" />
      <ellipse cx="90" cy="36" rx="6" ry="24" fill="#f3b3c3" />
      {/* đầu */}
      <ellipse cx="70" cy="84" rx="42" ry="36" fill="url(#rabbit-fur)" />
      {/* mõm */}
      <ellipse cx="70" cy="100" rx="20" ry="14" fill="#f4e6d2" />
      {/* mắt */}
      <circle cx="52" cy="78" r="7" fill="#1d1a2b" />
      <circle cx="88" cy="78" r="7" fill="#1d1a2b" />
      <circle cx="54" cy="76" r="2.2" fill="#ffffff" />
      <circle cx="90" cy="76" r="2.2" fill="#ffffff" />
      {/* mũi, râu */}
      <path d="M64 92 L76 92 L70 99 Z" fill="#e57f98" />
      <path d="M48 100 H 30 M48 106 H 32 M92 100 H 110 M92 106 H 108" stroke="#7a5a3d" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
