/**
 * Ảnh mịn con hà mã ngoi lên khỏi mặt nước (khung 140×140).
 * Lưới điểm ảnh trong pixel-specimen-data.ts được lấy mẫu từ chính hình này, nên hai lớp khớp nhau khi chuyển cảnh.
 */
import type { CSSProperties } from 'react';

interface HippoPhotoProps {
  readonly className?: string;
  readonly style?: CSSProperties;
}

export function HippoPhoto({ className, style }: HippoPhotoProps) {
  return (
    <svg viewBox="0 0 140 140" className={className} style={style} preserveAspectRatio="none">
      <defs>
        <linearGradient id="hippo-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cfeaf6" />
          <stop offset="1" stopColor="#f3fafc" />
        </linearGradient>
        <linearGradient id="hippo-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5fb2d8" />
          <stop offset="1" stopColor="#2f7fb0" />
        </linearGradient>
        <radialGradient id="hippo-skin" cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#a497bd" />
          <stop offset="1" stopColor="#74688f" />
        </radialGradient>
        <radialGradient id="hippo-snout" cx="0.45" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#d6cbe3" />
          <stop offset="1" stopColor="#a598bb" />
        </radialGradient>
      </defs>
      <rect width="140" height="140" fill="url(#hippo-sky)" />
      <circle cx="116" cy="22" r="11" fill="#ffe08a" />
      {/* tai */}
      <ellipse cx="38" cy="28" rx="11" ry="13" fill="#6b5f86" />
      <ellipse cx="102" cy="28" rx="11" ry="13" fill="#6b5f86" />
      <ellipse cx="38" cy="30" rx="5.5" ry="7" fill="#ee9fb4" />
      <ellipse cx="102" cy="30" rx="5.5" ry="7" fill="#ee9fb4" />
      {/* đầu */}
      <ellipse cx="70" cy="62" rx="46" ry="38" fill="url(#hippo-skin)" />
      {/* mắt */}
      <ellipse cx="50" cy="52" rx="9" ry="10" fill="#ffffff" />
      <ellipse cx="90" cy="52" rx="9" ry="10" fill="#ffffff" />
      <circle cx="52" cy="54" r="6" fill="#1d1a2b" />
      <circle cx="88" cy="54" r="6" fill="#1d1a2b" />
      <circle cx="54" cy="51" r="2" fill="#ffffff" />
      <circle cx="90" cy="51" r="2" fill="#ffffff" />
      {/* mõm */}
      <ellipse cx="70" cy="94" rx="56" ry="30" fill="url(#hippo-snout)" />
      <ellipse cx="50" cy="86" rx="7" ry="5" fill="#3b3150" />
      <ellipse cx="90" cy="86" rx="7" ry="5" fill="#3b3150" />
      <ellipse cx="30" cy="100" rx="8" ry="5" fill="#ee9fb4" opacity="0.7" />
      <ellipse cx="110" cy="100" rx="8" ry="5" fill="#ee9fb4" opacity="0.7" />
      {/* nước */}
      <path
        d="M0 112 Q 12 106 24 112 T 48 112 T 72 112 T 96 112 T 120 112 T 144 112 V 140 H 0 Z"
        fill="url(#hippo-water)"
      />
      <path
        d="M8 124 q 8 -4 16 0 M56 128 q 10 -5 20 0 M100 123 q 9 -4 18 0"
        stroke="#bfe6f5"
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
