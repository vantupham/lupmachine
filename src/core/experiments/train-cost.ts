/**
 * Ước lượng chi phí tính toán và năng lượng của một lần huấn luyện, từ thời gian chạy đo được.
 * Chỉ là phép ước lượng thô để học sinh thấy thứ bậc độ lớn, không phải phép đo công suất thật.
 */

/** Công suất giả định của một máy tính xách tay đang tính toán (W). */
export const DEVICE_WATTS = 15;
/** Bóng đèn LED dùng để so sánh (W). */
export const LED_WATTS = 10;
/** Pin điện thoại thông minh điển hình (Wh). */
export const PHONE_BATTERY_WH = 15;
/**
 * Ước tính đã công bố cho lần huấn luyện một mô hình ngôn ngữ lớn (khoảng 175 tỉ tham số, năm 2020):
 * khoảng 1 287 MWh (Patterson và cộng sự, 2021).
 */
export const LARGE_MODEL_WH = 1_287_000_000;
/** Thời gian đo được tối đa nhận vào (ms): quá thì coi là số liệu hỏng. */
export const MAX_TRAIN_MS = 10_000_000;

const SECONDS_PER_HOUR = 3600;

export interface TrainCost {
  /** Thời gian huấn luyện (ms). */
  readonly ms: number;
  /** Năng lượng ước tính (Wh). */
  readonly wh: number;
  /** Số giây một bóng đèn LED sáng được với chừng ấy năng lượng. */
  readonly ledSeconds: number;
  /** Phần pin điện thoại (0–1). */
  readonly phoneShare: number;
  /** Mô hình ngôn ngữ lớn tốn gấp bao nhiêu lần. */
  readonly largeModelTimes: number;
}

/** Từ thời gian huấn luyện (ms) ra năng lượng ước tính và các phép so sánh. */
export function estimateTrainCost(ms: number): TrainCost {
  if (!Number.isFinite(ms) || ms < 0 || ms > MAX_TRAIN_MS) throw new RangeError(`Thời gian huấn luyện không hợp lệ: ${ms}`);
  // Đồng hồ trình duyệt có thể làm tròn về 0: tính tối thiểu 0,1 ms để phép chia luôn có nghĩa.
  const safeMs = Math.max(ms, 0.1);
  const wh = (DEVICE_WATTS * safeMs) / 1000 / SECONDS_PER_HOUR;
  return {
    ms,
    wh,
    ledSeconds: (wh * SECONDS_PER_HOUR) / LED_WATTS,
    phoneShare: wh / PHONE_BATTERY_WH,
    largeModelTimes: LARGE_MODEL_WH / wh,
  };
}

/** Đo thời gian chạy một hàm đồng bộ (ms), trả về cả kết quả. */
export function timed<T>(run: () => T, now: () => number = () => performance.now()): { readonly value: T; readonly ms: number } {
  const start = now();
  const value = run();
  return { value, ms: Math.max(0, now() - start) };
}

/** Số lần lớn gấp, làm tròn về bậc 10 gần nhất phía dưới (vd. 3,4 × 10^12 → 10^12) để dễ đọc. */
export function powerOfTen(value: number): number {
  if (!(value > 0) || !Number.isFinite(value)) throw new RangeError(`Cần một số dương: ${value}`);
  return Math.floor(Math.log10(value));
}
