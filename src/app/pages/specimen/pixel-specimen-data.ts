/**
 * Ảnh minh họa ở trang chủ: một con vật (ảnh mịn) chia thành 14×14 điểm ảnh, rồi đổi sang độ sáng 0–255
 * như máy tính thấy. Mỗi lần mở trang bắt đầu từ một con ngẫu nhiên; hết một vòng thì sang con kế tiếp.
 */
import { ANIMAL_IDS, ANIMAL_PIXELS, type AnimalId } from './specimen-pixels';

export { ANIMAL_IDS, type AnimalId };

export const SPECIMEN_SIZE = 14;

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

/** Các điểm ảnh của một con vật, theo hàng từ trên xuống, mỗi hàng từ trái sang. */
export function specimenPixels(animal: AnimalId): readonly SpecimenPixel[] {
  return ANIMAL_PIXELS[animal].flat().map((color) => ({ color, gray: toGray(color) }));
}

/** Con vật bắt đầu, chọn ngẫu nhiên (`random` trả về số trong [0, 1)). */
export function randomAnimal(random: () => number = Math.random): AnimalId {
  const index = Math.min(ANIMAL_IDS.length - 1, Math.floor(random() * ANIMAL_IDS.length));
  return ANIMAL_IDS[index] ?? 'hippo';
}

/** Con vật kế tiếp sau khi hiển thị hết một vòng (quay lại con đầu khi hết danh sách). */
export function nextAnimal(animal: AnimalId): AnimalId {
  const index = ANIMAL_IDS.indexOf(animal);
  return ANIMAL_IDS[(index + 1) % ANIMAL_IDS.length] ?? 'hippo';
}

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
