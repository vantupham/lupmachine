import type { Prediction } from '@/core/model-export/predict';

/** Kết quả hiện trên trang Chạy mô hình (và gửi qua Serial). */
export type RunnerOutput =
  | { readonly kind: 'class'; readonly label: string; readonly slug: string; readonly scores: readonly { readonly label: string; readonly probability: number }[] }
  | { readonly kind: 'value'; readonly value: number }
  /** Không dự đoán được vì đầu vào chưa đủ rõ (ví dụ không thấy rõ khớp): lời nhắc, không phải lỗi. */
  | { readonly kind: 'hint'; readonly message: string };

export function fromPrediction(prediction: Prediction, classNames: readonly string[]): RunnerOutput {
  if ('value' in prediction) return { kind: 'value', value: prediction.value };
  return {
    kind: 'class',
    label: prediction.label,
    slug: prediction.slug,
    scores: classNames.map((label, k) => ({ label, probability: prediction.probabilities[k] ?? 0 })),
  };
}

/** Chạy một lần dự đoán; RangeError (đầu vào chưa đủ rõ, sai cỡ) thành lời nhắc, lỗi khác ném tiếp. */
export function runSafely(predict: () => RunnerOutput): RunnerOutput {
  try {
    return predict();
  } catch (error: unknown) {
    if (error instanceof RangeError) return { kind: 'hint', message: error.message };
    throw error;
  }
}
