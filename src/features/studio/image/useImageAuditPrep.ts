import { useEffect, useRef, useState } from 'react';
import type { ImageMeasures } from '@/core/data-audit/image-audit';
import { averageHash, blockContrast, borderBrightness, luminance } from '@/core/data/image-stats';
import type { SampleRecord } from '@/storage/db';
import { decodeStoredImage } from './image-codec.browser';

/** Cập nhật dòng tiến độ sau mỗi chừng này ảnh. */
const PROGRESS_EVERY = 8;

export interface MeasureProgress {
  readonly done: number;
  readonly total: number;
}

/** Phần chuẩn bị của phiếu ảnh, đặt ở trang dự án: khối làm nhanh và bước 1 dùng chung bộ nhớ số đo và tiến độ. */
export interface ImageAuditPrep {
  /** Số đo điểm ảnh theo id ảnh (null: ảnh không giải mã được). */
  readonly measures: ReadonlyMap<string, ImageMeasures | null>;
  /** Đang đo điểm ảnh: bao nhiêu / tổng số ảnh còn thiếu. */
  readonly progress: MeasureProgress | null;
  /** Lần phân tích gần nhất không đọc được đặc trưng (phiếu đó chỉ dựa vào điểm ảnh); chi tiết lỗi ở bước 3. */
  readonly isFeatureMissing: boolean;
  readonly setFeatureMissing: (isMissing: boolean) => void;
  /** Đo các ảnh chưa có số đo. Dừng khi rời trang. */
  readonly measureMissing: (samples: readonly SampleRecord[]) => Promise<void>;
}

/** Số đo điểm ảnh cho phiếu: dấu vân tay, độ tương phản, độ sáng cả ảnh và độ sáng viền. */
async function measure(sample: SampleRecord): Promise<ImageMeasures> {
  const rgba = await decodeStoredImage(sample.image);
  const gray = luminance(rgba.data, rgba.width);
  let sum = 0;
  for (const v of gray.values) sum += v;
  return { hash: averageHash(gray), contrast: blockContrast(gray), brightness: sum / Math.max(1, gray.values.length), border: borderBrightness(gray) };
}

export function useImageAuditPrep(): ImageAuditPrep {
  // một Map cố định suốt vòng đời trang (không đổi danh tính nên không cần vẽ lại khi thêm số đo)
  const [measures] = useState(() => new Map<string, ImageMeasures | null>());
  const isMounted = useRef(true);
  const [progress, setProgress] = useState<MeasureProgress | null>(null);
  const [isFeatureMissing, setFeatureMissing] = useState(false);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const measureMissing = async (samples: readonly SampleRecord[]) => {
    const todo = samples.filter((s) => !measures.has(s.id));
    setProgress({ done: 0, total: todo.length });
    for (const [i, sample] of todo.entries()) {
      if (!isMounted.current) throw new Error('cancelled');
      // ảnh không giải mã được: bỏ qua phần đo điểm ảnh của ảnh đó, vẫn phân tích phần còn lại
      measures.set(sample.id, await measure(sample).catch(() => null));
      if ((i + 1) % PROGRESS_EVERY === 0 || i === todo.length - 1) setProgress({ done: i + 1, total: todo.length });
    }
  };

  return { measures, progress, isFeatureMissing, setFeatureMissing, measureMissing };
}
