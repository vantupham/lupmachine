/**
 * Tên và đoạn nối các khớp (cơ thể: MoveNet, bàn tay: MediaPipe Hand Landmark). Tệp nhẹ, KHÔNG nhập TensorFlow.js,
 * để phần chuẩn hóa tọa độ dùng được trong lup-runtime.js (không phụ thuộc gì).
 */
export interface Keypoint {
  readonly x: number;
  readonly y: number;
  /** Độ tin cậy 0–1 mà mô hình gán cho điểm này. */
  readonly score: number;
}

export const BODY_KEYPOINTS = [
  'nose', 'leftEye', 'rightEye', 'leftEar', 'rightEar',
  'leftShoulder', 'rightShoulder', 'leftElbow', 'rightElbow', 'leftWrist', 'rightWrist',
  'leftHip', 'rightHip', 'leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle',
] as const;

export const HAND_KEYPOINTS = [
  'wrist',
  'thumbCmc', 'thumbMcp', 'thumbIp', 'thumbTip',
  'indexMcp', 'indexPip', 'indexDip', 'indexTip',
  'middleMcp', 'middlePip', 'middleDip', 'middleTip',
  'ringMcp', 'ringPip', 'ringDip', 'ringTip',
  'pinkyMcp', 'pinkyPip', 'pinkyDip', 'pinkyTip',
] as const;

/** Các đoạn nối để vẽ khung xương. */
export const BODY_EDGES: readonly (readonly [number, number])[] = [
  [0, 1], [0, 2], [1, 3], [2, 4], [5, 6], [5, 7], [7, 9], [6, 8], [8, 10],
  [5, 11], [6, 12], [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
];

export const HAND_EDGES: readonly (readonly [number, number])[] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

