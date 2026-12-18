import type { PhotoProps } from './photo-props';

/** Ảnh mịn con mèo mướp cam mắt xanh (khung 140×140). */
export function CatPhoto({ className, style }: PhotoProps) {
  return (
    <svg viewBox="0 0 140 140" className={className} style={style} preserveAspectRatio="none">
      <defs>
        <linearGradient id="cat-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e4dcf6" />
          <stop offset="1" stopColor="#f7f4fd" />
        </linearGradient>
        <radialGradient id="cat-fur" cx="0.45" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#f6b465" />
          <stop offset="1" stopColor="#dc8634" />
        </radialGradient>
      </defs>
      <rect width="140" height="140" fill="url(#cat-bg)" />
      <rect y="122" width="140" height="18" fill="#b9a6dd" />
      {/* tai */}
      <path d="M24 66 L36 12 L68 40 Z" fill="#e08a36" />
      <path d="M116 66 L104 12 L72 40 Z" fill="#e08a36" />
      <path d="M34 56 L40 26 L58 42 Z" fill="#f7c3a6" />
      <path d="M106 56 L100 26 L82 42 Z" fill="#f7c3a6" />
      {/* đầu */}
      <ellipse cx="70" cy="80" rx="50" ry="42" fill="url(#cat-fur)" />
      {/* vằn trán */}
      <path d="M58 44 q 2 10 0 16 M70 40 v 18 M82 44 q -2 10 0 16" stroke="#b4621e" strokeWidth="4" fill="none" strokeLinecap="round" />
      {/* mắt */}
      <ellipse cx="50" cy="76" rx="10" ry="11" fill="#86c95e" />
      <ellipse cx="90" cy="76" rx="10" ry="11" fill="#86c95e" />
      <ellipse cx="50" cy="76" rx="3" ry="9" fill="#1d1a2b" />
      <ellipse cx="90" cy="76" rx="3" ry="9" fill="#1d1a2b" />
      {/* mõm, mũi, râu */}
      <ellipse cx="60" cy="100" rx="12" ry="9" fill="#fff1e3" />
      <ellipse cx="80" cy="100" rx="12" ry="9" fill="#fff1e3" />
      <path d="M64 90 L76 90 L70 97 Z" fill="#e57f98" />
      <path d="M46 98 H 22 M46 104 H 24 M94 98 H 118 M94 104 H 116" stroke="#7a4a20" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
