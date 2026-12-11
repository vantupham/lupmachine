/**
 * "Ảnh đi qua mạng" (bước 4, dự án ảnh): số thật của một ảnh ở từng tầng MobileNetV2,
 * phép lấy trung bình 7 × 7 → 1.280 số, và tầng Dense đang học. Các hàm thuần.
 */
import type { ActivationTensor } from '@/core/ml/feature-maps';
import { computeLogits, softmax, type SoftmaxParams } from '@/core/ml/softmax-regression';

export type LayerDepth = 'early' | 'middle' | 'late';

export interface NetworkStageInfo {
  /** Cạnh ảnh ở đầu ra tầng, trùng một nhóm khối của sơ đồ phễu. */
  readonly size: number;
  readonly layer: string;
  readonly depth: LayerDepth;
}

/** Năm nhóm khối của phễu (112 → 7) và tầng có bản đồ đặc trưng thật ở cuối mỗi nhóm. */
export const NETWORK_STAGES: readonly NetworkStageInfo[] = [
  { size: 112, layer: 'Conv1_relu', depth: 'early' },
  { size: 56, layer: 'block_3_expand_relu', depth: 'early' },
  { size: 28, layer: 'block_6_expand_relu', depth: 'middle' },
  { size: 14, layer: 'block_13_expand_relu', depth: 'middle' },
  { size: 7, layer: 'out_relu', depth: 'late' },
];

/** Vị trí nhóm khối có cạnh ảnh `size`, -1 nếu không có. */
export function stageIndexOfSize(size: number): number {
  return NETWORK_STAGES.findIndex((s) => s.size === size);
}

function checkChannel(t: ActivationTensor, channel: number): void {
  if (!(Number.isInteger(channel) && channel >= 0 && channel < t.channels)) {
    throw new RangeError(`Kênh ${channel} không tồn tại ở tầng ${t.layer}`);
  }
}

export interface ChannelMean {
  readonly channel: number;
  /** H × W số của kênh, theo hàng. */
  readonly values: Float32Array;
  readonly sum: number;
  readonly mean: number;
}

/** Một kênh của tầng cuối: cộng H × W số rồi chia đều, ra đúng một ô của vector 1.280 số. */
export function channelMean(t: ActivationTensor, channel: number): ChannelMean {
  checkChannel(t, channel);
  const cells = t.height * t.width;
  const values = Float32Array.from({ length: cells }, (_, i) => t.data[i * t.channels + channel]!);
  const sum = values.reduce((a, b) => a + b, 0);
  return { channel, values, sum, mean: cells > 0 ? sum / cells : 0 };
}

/** Lấy trung bình mọi vị trí của từng kênh (GlobalAveragePooling2D): H × W × C → C số. */
export function globalAveragePool(t: ActivationTensor): Float32Array {
  const cells = t.height * t.width;
  const out = new Float32Array(t.channels);
  if (cells === 0) return out;
  for (let i = 0; i < t.data.length; i++) out[i % t.channels]! += t.data[i]!;
  return out.map((v) => v / cells);
}

export interface DenseTerm {
  readonly index: number;
  readonly weight: number;
  readonly x: number;
  readonly product: number;
}

export interface DenseSteps {
  readonly cls: number;
  /** Các tích W[k, j]·x[j] lớn nhất (theo trị tuyệt đối) của lớp `cls`. */
  readonly terms: readonly DenseTerm[];
  readonly bias: number;
  readonly logits: Float64Array;
  readonly proba: Float64Array;
}

/** Điểm (logit) của lớp `cls` viết thành tổng các tích, rồi softmax ra xác suất mọi lớp. */
export function denseSteps(params: SoftmaxParams, x: ArrayLike<number>, cls: number, shown: number): DenseSteps {
  if (x.length !== params.dim) throw new RangeError(`Vector dài ${x.length}, tầng Dense cần ${params.dim}`);
  if (!(Number.isInteger(cls) && cls >= 0 && cls < params.numClasses)) throw new RangeError(`Lớp ${cls} không tồn tại`);
  const offset = cls * params.dim;
  const terms = Array.from({ length: params.dim }, (_, j) => {
    const weight = params.weights[offset + j]!;
    const value = x[j] as number;
    return { index: j, weight, x: value, product: weight * value };
  })
    .sort((a, b) => Math.abs(b.product) - Math.abs(a.product) || a.index - b.index)
    .slice(0, Math.max(0, shown));
  const logits = computeLogits(params, x);
  return { cls, terms, bias: params.bias[cls]!, logits, proba: softmax(logits) };
}
