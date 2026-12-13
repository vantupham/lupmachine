/**
 * lup-runtime.js — thư viện chạy mô hình xuất từ LUP Machine, dùng ở trang web riêng hoặc Node.js.
 * Được đóng gói (UMD, không phụ thuộc gì) từ CHÍNH mã nguồn của LUP Machine, nên dự đoán trùng khớp với Studio.
 *
 *   const model = LUP.load(window.LUP_MODEL);       // hoặc LUP.load(chuỗi JSON đọc từ lup-model.json)
 *   model.predict('Món này ngon quá');               // mô hình văn bản
 *   model.predict({ 'Chiều cao': 150, 'Cân nặng': 45 }); // mô hình bảng số
 *   model.predict(amThanh16kHz);                     // mô hình âm thanh (Float32Array, một kênh, 16 kHz)
 *   model.predict(cacKhop);                          // mô hình tư thế ([{ x, y, score }, …] từ mô hình nhận dạng khớp)
 */
import {
  createAudioPredictor,
  createPosePredictor,
  createTabularPredictor,
  createTextPredictor,
  type Prediction,
  type TabularInput,
} from '@/core/model-export/predict';
import { parseModelFile, type ModelFile } from '@/core/model-export/schema';
import type { Keypoint } from '@/core/pose/keypoints';

export type { ClassPrediction, Prediction, TabularInput, ValuePrediction } from '@/core/model-export/predict';

export const version = '1';

/** Gửi kết quả tới micro:bit, Yolo:Bit, Arduino qua Web Serial (xem README của gói). */
export { connectSerial, createSerialSender, SERIAL_BAUD_RATE, serialMessage, serialPanel, serialSupported, type SerialLink, type SerialPanel, type SerialSender, type SerialStatus } from './serial';

export interface LupModel {
  /** Nội dung đầy đủ của lup-model.json (đã kiểm tra). */
  readonly file: ModelFile;
  readonly kind: ModelFile['kind'];
  readonly task: ModelFile['task'];
  readonly classNames: readonly string[];
  readonly classSlugs: readonly string[];
  /** Bảng số: tên các cột cần nhập. Văn bản, âm thanh: rỗng. */
  readonly inputs: readonly string[];
  predict(input: string | TabularInput | ArrayLike<number> | readonly Keypoint[]): Prediction;
  /** Chỉ mô hình âm thanh, tư thế: dự đoán từ các con số đặc trưng đã tính sẵn. */
  predictFeatures?: (features: ArrayLike<number>) => Prediction;
}

function toObject(source: unknown): unknown {
  if (typeof source !== 'string') return source;
  try {
    return JSON.parse(source) as unknown;
  } catch {
    throw new Error('Tệp mô hình không phải JSON hợp lệ');
  }
}

/** Nạp mô hình từ đối tượng hoặc chuỗi JSON. Ném Error với thông báo tiếng Việt nếu tệp hỏng. */
export function load(source: unknown): LupModel {
  const parsed = parseModelFile(toObject(source));
  if (!parsed.ok) throw new Error(parsed.error);
  const file = parsed.model;
  const base = { file, kind: file.kind, task: file.task, classNames: file.classNames, classSlugs: file.classSlugs };
  if (file.kind === 'text') {
    const predictor = createTextPredictor(file);
    return { ...base, inputs: [], predict: (input) => predictor.predict(input as string) };
  }
  if (file.kind === 'audio') {
    const predictor = createAudioPredictor(file);
    return { ...base, inputs: [], predict: (input) => predictor.predict(input as ArrayLike<number>), predictFeatures: predictor.predictFeatures };
  }
  if (file.kind === 'pose') {
    const predictor = createPosePredictor(file);
    return { ...base, inputs: [], predict: (input) => predictor.predict(input as readonly Keypoint[]), predictFeatures: predictor.predictFeatures };
  }
  const predictor = createTabularPredictor(file);
  return { ...base, inputs: file.columns.map((c) => c.name), predict: (input) => predictor.predict(input as TabularInput) };
}
