/**
 * Ảnh minh họa ở trang chủ: con hà mã ngoi lên khỏi mặt nước (HippoPhoto.tsx),
 * chia thành 14×14 điểm ảnh. Mỗi ô là màu trung bình của vùng 10×10 tương ứng trong ảnh mịn,
 * rồi được đổi sang độ sáng 0–255 như máy tính thấy.
 */

const PIXEL_COLORS: readonly (readonly string[])[] = [
  ['#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6'],
  ['#d3ecf7', '#d3ecf7', '#d2ebf6', '#aab4ca', '#becfe0', '#d3ecf7', '#d3ecf7', '#d3ecf7', '#d3ecf7', '#becfe0', '#aeb3be', '#f8e19a', '#e3e7cd', '#d3ecf7'],
  ['#d5edf7', '#d5edf7', '#bccbdc', '#a37a9a', '#917f9f', '#bcc7db', '#aeb2cc', '#adb1cb', '#bac5d9', '#907e9e', '#a37a9a', '#dcc189', '#efe5b5', '#d5edf7'],
  ['#d8eef8', '#d8eef8', '#cadce9', '#a986a5', '#9988ad', '#9689b0', '#968ab0', '#9387ad', '#8e82a8', '#907fa4', '#a683a2', '#d3d9d3', '#daedf2', '#d8eef8'],
  ['#dbeff8', '#dbeff8', '#d1e1ed', '#9589af', '#c7c0d4', '#bfb8cc', '#9e91b7', '#998cb2', '#b8b1c5', '#c3bdd0', '#897ea3', '#cfdfec', '#dbeff8', '#dbeff8'],
  ['#ddf0f8', '#ddf0f8', '#b4b7cf', '#9285ab', '#a6a3b0', '#666173', '#9f92b8', '#998cb3', '#595467', '#afacb8', '#85799f', '#aeb1c9', '#ddf0f8', '#ddf0f8'],
  ['#e0f1f9', '#e0f1f9', '#afafc8', '#8f83a9', '#a89cbd', '#b5aac8', '#b4a8c8', '#b2a5c6', '#b0a4c3', '#a094b6', '#84789e', '#a8a9c2', '#e0f1f9', '#e0f1f9'],
  ['#e2f3f9', '#e2f3f9', '#c6c7db', '#bfb3d0', '#c9bed8', '#cdc2dc', '#cfc3dd', '#cdc1db', '#c8bdd8', '#c4b8d4', '#b9adcb', '#c2c3d8', '#e2f3f9', '#e2f3f9'],
  ['#e5f4fa', '#d8dfec', '#c0b4d1', '#c5bad5', '#807592', '#837995', '#d2c7e0', '#cfc4dd', '#817693', '#7d7290', '#bfb4d1', '#baaecc', '#d6ddeb', '#e5f4fa'],
  ['#e7f5fa', '#cdccdf', '#c7adc8', '#cbb1cc', '#c2b6d2', '#c4b9d4', '#c9bdd8', '#c7bcd7', '#c1b6d2', '#bdb1ce', '#c7adc8', '#c3a8c5', '#cac9dd', '#e7f5fa'],
  ['#e7f5fa', '#d7e2ee', '#c3aac6', '#c4aac6', '#bcb0ce', '#bab2d0', '#bbb3d0', '#beb2cf', '#bcb0ce', '#b9adcb', '#bda8c5', '#bea6c3', '#dee5ef', '#eaf6fb'],
  ['#5dacd2', '#56a8d0', '#6eabd0', '#7fa5ca', '#71a7cd', '#58a8d0', '#58a8d0', '#72a7cd', '#80a6cb', '#6ba7cd', '#57a8d0', '#5dabd2', '#8bc3de', '#99cae2'],
  ['#4f9dc7', '#64abcf', '#55a1c9', '#4698c3', '#4698c3', '#55a1ca', '#64abd0', '#5ba5cc', '#4698c3', '#499ac5', '#64aacf', '#61a9ce', '#4698c3', '#4698c3'],
  ['#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6'],
];

export const SPECIMEN_SIZE = PIXEL_COLORS.length;

export interface SpecimenPixel {
  readonly color: string;
  readonly gray: number;
}

/** Độ sáng 0–255 của một màu #rrggbb, theo trọng số mắt người (Rec. 601). */
export function toGray(hex: string): number {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) throw new Error(`Màu không hợp lệ: ${hex}`);
  const channel = (i: number) => parseInt(match[i] ?? '0', 16);
  const [r, g, b] = [channel(1), channel(2), channel(3)];
  return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
}

export const SPECIMEN_PIXELS: readonly SpecimenPixel[] = PIXEL_COLORS.flat().map((color) => ({ color, gray: toGray(color) }));

/** Các chặng của ảnh động, theo thứ tự chạy. */
export const SPECIMEN_STAGES = ['photo', 'pixels', 'gray', 'numbers'] as const;
export type SpecimenStage = (typeof SPECIMEN_STAGES)[number];

/** Thời gian dừng ở mỗi chặng (ms) trước khi sang chặng sau. */
export const STAGE_DURATION_MS: Readonly<Record<SpecimenStage, number>> = {
  photo: 2800,
  pixels: 2000,
  gray: 2000,
  numbers: 4500,
};

export function nextStage(stage: SpecimenStage): SpecimenStage {
  const index = SPECIMEN_STAGES.indexOf(stage);
  return SPECIMEN_STAGES[(index + 1) % SPECIMEN_STAGES.length] ?? 'photo';
}
