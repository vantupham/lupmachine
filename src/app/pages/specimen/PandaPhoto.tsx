import type { PhotoProps } from './photo-props';

/** Ảnh mịn con gấu trúc giữa rừng tre (khung 140×140). Đen trắng rõ nên bảng số dễ đọc. */
export function PandaPhoto({ className, style }: PhotoProps) {
  return (
    <svg viewBox="0 0 140 140" className={className} style={style} preserveAspectRatio="none">
      <defs>
        <linearGradient id="panda-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cfe9bd" />
          <stop offset="1" stopColor="#eef8e6" />
        </linearGradient>
      </defs>
      <rect width="140" height="140" fill="url(#panda-bg)" />
      {/* tre */}
      <rect x="4" y="0" width="9" height="140" fill="#6fa858" />
      <rect x="127" y="0" width="9" height="140" fill="#6fa858" />
      <path d="M4 40 H13 M4 90 H13 M127 30 H136 M127 80 H136" stroke="#4f8a3c" strokeWidth="3" />
      {/* tai */}
      <circle cx="36" cy="34" r="15" fill="#1f1f24" />
      <circle cx="104" cy="34" r="15" fill="#1f1f24" />
      {/* tay */}
      <ellipse cx="26" cy="134" rx="22" ry="16" fill="#1f1f24" />
      <ellipse cx="114" cy="134" rx="22" ry="16" fill="#1f1f24" />
      {/* đầu */}
      <ellipse cx="70" cy="76" rx="47" ry="43" fill="#fbfbfb" stroke="#d9d9d9" strokeWidth="1.5" />
      {/* quầng mắt */}
      <ellipse cx="50" cy="70" rx="12" ry="17" transform="rotate(-25 50 70)" fill="#1f1f24" />
      <ellipse cx="90" cy="70" rx="12" ry="17" transform="rotate(25 90 70)" fill="#1f1f24" />
      <circle cx="52" cy="68" r="4.5" fill="#ffffff" />
      <circle cx="88" cy="68" r="4.5" fill="#ffffff" />
      <circle cx="53" cy="68" r="2.2" fill="#1f1f24" />
      <circle cx="87" cy="68" r="2.2" fill="#1f1f24" />
      {/* mũi, miệng */}
      <ellipse cx="70" cy="92" rx="8" ry="5.5" fill="#1f1f24" />
      <path d="M70 97 v 5 M62 104 q 8 6 16 0" stroke="#1f1f24" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}
