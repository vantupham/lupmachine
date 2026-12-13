/**
 * Chạy mô hình nhận dạng khớp xương (MoveNet SinglePose Lightning) và điểm mốc bàn tay (MediaPipe Hand Landmark lite)
 * bằng TF.js, trả về tọa độ theo PIXEL CỦA ẢNH GỐC. Ảnh không được lưu lại; chỉ tọa độ được dùng tiếp.
 */
import * as tf from '@tensorflow/tfjs-core';
import { loadGraphModel, type GraphModel } from '@tensorflow/tfjs-converter';
import type { RgbaImage } from '@/core/image/preprocess';

export { BODY_EDGES, BODY_KEYPOINTS, HAND_EDGES, HAND_KEYPOINTS, type Keypoint } from './keypoints';
import { BODY_KEYPOINTS, HAND_KEYPOINTS, type Keypoint } from './keypoints';

export const MOVENET_INPUT = 192;
export const HAND_INPUT = 224;

export { handGuideBox, letterboxBox, type SquareBox } from './boxes';
import { letterboxBox, type SquareBox } from './boxes';

function toTensor(image: RgbaImage): tf.Tensor3D {
  const rgb = new Uint8Array(image.width * image.height * 3);
  for (let i = 0, j = 0; i < image.data.length; i += 4, j += 3) {
    rgb[j] = image.data[i] as number;
    rgb[j + 1] = image.data[i + 1] as number;
    rgb[j + 2] = image.data[i + 2] as number;
  }
  return tf.tensor3d(rgb, [image.height, image.width, 3], 'int32');
}

/** Cắt (có thể vượt mép, phần ngoài ảnh là màu đen) một ô vuông rồi đổi kích thước về `out` × `out`. */
function cropSquare(image: tf.Tensor3D, box: SquareBox, out: number): tf.Tensor4D {
  const [h, w] = image.shape;
  const boxes = tf.tensor2d([[box.y / (h - 1), box.x / (w - 1), (box.y + box.size - 1) / (h - 1), (box.x + box.size - 1) / (w - 1)]]);
  const result = tf.image.cropAndResize(tf.expandDims(tf.cast(image, 'float32'), 0) as tf.Tensor4D, boxes, [0], [out, out], 'bilinear', 0);
  boxes.dispose();
  return result;
}

export interface PoseModels {
  detectBody(image: RgbaImage): Promise<Keypoint[]>;
  /** Điểm mốc bàn tay trong ô vuông `box`; `handScore` là xác suất có bàn tay trong ô. */
  detectHand(image: RgbaImage, box: SquareBox): Promise<{ keypoints: Keypoint[]; handScore: number }>;
  dispose(): void;
}

type ModelSource = string | tf.io.IOHandler;

export async function loadPoseModel(source: ModelSource): Promise<GraphModel> {
  return loadGraphModel(source);
}

export function createBodyDetector(model: GraphModel): (image: RgbaImage) => Promise<Keypoint[]> {
  return async (image) => {
    const box = letterboxBox(image.width, image.height);
    const output = tf.tidy(() => {
      const input = tf.cast(cropSquare(toTensor(image), box, MOVENET_INPUT), 'int32');
      return model.execute(input) as tf.Tensor;
    });
    const data = await output.data();
    output.dispose();
    // đầu ra [1, 1, 17, 3] = (y, x, độ tin cậy), tọa độ 0–1 trong ô vuông đã đệm
    return BODY_KEYPOINTS.map((_, k) => ({
      y: box.y + (data[k * 3] as number) * box.size,
      x: box.x + (data[k * 3 + 1] as number) * box.size,
      score: data[k * 3 + 2] as number,
    }));
  };
}

/** Tên đầu ra của mô hình bàn tay (theo model.json): tọa độ 21 điểm (pixel của ô 224) và xác suất có bàn tay. */
export const HAND_OUTPUTS = { landmarks: 'Identity_2:0', handFlag: 'Identity_1:0' } as const;

export function createHandDetector(model: GraphModel): (image: RgbaImage, box: SquareBox) => Promise<{ keypoints: Keypoint[]; handScore: number }> {
  return async (image, box) => {
    const [landmarks, flag] = tf.tidy(() => {
      const input = tf.div(cropSquare(toTensor(image), box, HAND_INPUT), 255);
      return model.execute(input, [HAND_OUTPUTS.landmarks, HAND_OUTPUTS.handFlag]) as tf.Tensor[];
    }) as [tf.Tensor, tf.Tensor];
    const [points, score] = await Promise.all([landmarks.data(), flag.data()]);
    landmarks.dispose();
    flag.dispose();
    const scale = box.size / HAND_INPUT;
    const handScore = score[0] as number;
    return {
      handScore,
      keypoints: HAND_KEYPOINTS.map((_, k) => ({
        x: box.x + (points[k * 3] as number) * scale,
        y: box.y + (points[k * 3 + 1] as number) * scale,
        score: handScore,
      })),
    };
  };
}
