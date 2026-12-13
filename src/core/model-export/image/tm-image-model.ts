/**
 * Mô hình ảnh dạng TensorFlow.js giống Teachable Machine: Sequential[ MobileNetV2 (không có tầng phân loại),
 * GlobalAveragePooling2D, Dense(K, softmax) ]. Dùng được với thư viện @teachablemachine/image, ml5.js và TM2Scratch.
 *
 * Không chạy TF.js khi xuất: chỉ ghép cấu trúc JSON và nối byte trọng số
 * (MobileNet gốc + trọng số tầng Dense mà LUP Machine đã học), nên nhanh và kiểm thử được bằng hàm thuần.
 */
import { MODEL_INPUT_SIZE } from '@/core/image/preprocess';
import { FEATURE_DIM } from '@/core/ml/feature-model';
import type { SoftmaxParams } from '@/core/ml/softmax-regression';
import { UNSAFE_TEXT } from '../schema';

/** Mô hình nền đọc từ public/models/mobilenet-v2-035 (model.json + một tệp trọng số). */
export interface BaseImageModel {
  readonly modelJson: unknown;
  readonly weights: Uint8Array;
}

export interface TmImageInput {
  readonly base: BaseImageModel;
  readonly params: SoftmaxParams;
  readonly classNames: readonly string[];
  readonly project: string;
  readonly appVersion: string;
  /** Thời điểm xuất, ISO 8601 (TM2Scratch cần trường timeStamp). */
  readonly createdAt: string;
}

export interface TmImageFiles {
  readonly 'model.json': string;
  readonly 'weights.bin': Uint8Array;
  readonly 'metadata.json': string;
}

interface WeightSpec {
  readonly name: string;
  readonly shape: readonly number[];
  readonly dtype: string;
}

const POOL_LAYER = 'global_average_pooling2d_1';
const DENSE_LAYER = 'dense_1';
const BYTES_PER_FLOAT = 4;
const MAX_LABEL_LENGTH = 200;
/** Phiên bản mà thư viện @teachablemachine/image ghi vào metadata.json (các công cụ đọc gói dựa vào trường này). */
const TM_METADATA = { tfjsVersion: '1.3.1', tmVersion: '2.4.10', packageVersion: '0.8.5', packageName: '@teachablemachine/image' } as const;
const FAIL = 'Không xuất được mô hình ảnh';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isWeightSpec(value: unknown): value is WeightSpec {
  return (
    isRecord(value) &&
    typeof value.name === 'string' &&
    value.dtype === 'float32' &&
    Array.isArray(value.shape) &&
    value.shape.every((n) => Number.isInteger(n) && n > 0)
  );
}

/** Kiểm tra mô hình nền: đúng khuôn Keras LayersModel, một nhóm trọng số float32, đủ byte. */
function readBase(base: BaseImageModel): { config: unknown; specs: readonly WeightSpec[] } {
  const json = base.modelJson;
  const topology = isRecord(json) ? json.modelTopology : undefined;
  const config = isRecord(topology) ? topology.model_config : undefined;
  const manifest = isRecord(json) && Array.isArray(json.weightsManifest) ? json.weightsManifest : [];
  const group: unknown = manifest[0];
  const specs: unknown = isRecord(group) ? group.weights : undefined;
  if (!isRecord(config) || manifest.length !== 1 || !Array.isArray(specs) || !specs.every(isWeightSpec)) {
    throw new Error(`${FAIL}: mô hình nền không đúng định dạng`);
  }
  const bytes = specs.reduce((sum, s) => sum + s.shape.reduce((a, b) => a * b, 1) * BYTES_PER_FLOAT, 0);
  if (bytes !== base.weights.byteLength) throw new Error(`${FAIL}: tệp trọng số của mô hình nền bị thiếu hoặc thừa`);
  if (specs.some((s) => s.name.startsWith(`${DENSE_LAYER}/`))) throw new Error(`${FAIL}: mô hình nền đã có tầng ${DENSE_LAYER}`);
  return { config, specs };
}

function checkHead(params: SoftmaxParams, classNames: readonly string[]): void {
  const k = classNames.length;
  if (k < 2) throw new Error(`${FAIL}: cần ít nhất 2 lớp`);
  if (params.dim !== FEATURE_DIM || params.numClasses !== k || params.weights.length !== k * FEATURE_DIM || params.bias.length !== k) {
    throw new Error(`${FAIL}: số lớp hoặc kích thước tầng phân loại không khớp, hãy huấn luyện lại`);
  }
  if (!params.weights.every(Number.isFinite) || !params.bias.every(Number.isFinite)) throw new Error(`${FAIL}: trọng số không hợp lệ (NaN hoặc vô cực)`);
  for (const name of classNames) {
    if (name.trim() === '' || name.length > MAX_LABEL_LENGTH || UNSAFE_TEXT.test(name)) throw new Error(`${FAIL}: tên lớp "${name.slice(0, 40)}" không hợp lệ`);
  }
  if (new Set(classNames).size !== k) throw new Error(`${FAIL}: có hai lớp trùng tên`);
}

/** LUP lưu W theo hàng lớp (K × 1280); Keras Dense cần kernel [1280 × K]. */
export function denseKernel(params: SoftmaxParams): Float32Array {
  const { dim, numClasses, weights } = params;
  const kernel = new Float32Array(dim * numClasses);
  for (let k = 0; k < numClasses; k++) {
    for (let j = 0; j < dim; j++) kernel[j * numClasses + k] = weights[k * dim + j] as number;
  }
  return kernel;
}

function denseLayer(units: number): object {
  return {
    class_name: 'Dense',
    config: {
      name: DENSE_LAYER,
      trainable: true,
      units,
      activation: 'softmax',
      use_bias: true,
      kernel_initializer: { class_name: 'VarianceScaling', config: { scale: 1, mode: 'fan_avg', distribution: 'uniform', seed: null } },
      bias_initializer: { class_name: 'Zeros', config: {} },
      kernel_regularizer: null,
      bias_regularizer: null,
      activity_regularizer: null,
      kernel_constraint: null,
      bias_constraint: null,
    },
  };
}

function littleEndianBytes(values: Float32Array): Uint8Array {
  const out = new Uint8Array(values.length * BYTES_PER_FLOAT);
  const view = new DataView(out.buffer);
  values.forEach((v, i) => view.setFloat32(i * BYTES_PER_FLOAT, v, true));
  return out;
}

export function buildTmImageModel(input: TmImageInput): TmImageFiles {
  const { base, params, classNames } = input;
  const { config, specs } = readBase(base);
  checkHead(params, classNames);
  const k = classNames.length;

  const topology = {
    keras_version: '2.2.4',
    backend: 'tensorflow',
    model_config: {
      class_name: 'Sequential',
      config: {
        name: 'sequential_1',
        layers: [config, { class_name: 'GlobalAveragePooling2D', config: { name: POOL_LAYER, trainable: true, data_format: 'channels_last' } }, denseLayer(k)],
      },
    },
  };
  const weightSpecs = [...specs, { name: `${DENSE_LAYER}/kernel`, shape: [FEATURE_DIM, k], dtype: 'float32' }, { name: `${DENSE_LAYER}/bias`, shape: [k], dtype: 'float32' }];
  const kernel = littleEndianBytes(denseKernel(params));
  const bias = littleEndianBytes(Float32Array.from(params.bias));
  const weights = new Uint8Array(base.weights.byteLength + kernel.byteLength + bias.byteLength);
  weights.set(base.weights, 0);
  weights.set(kernel, base.weights.byteLength);
  weights.set(bias, base.weights.byteLength + kernel.byteLength);

  const modelJson = {
    format: 'layers-model',
    generatedBy: 'keras v2.2.4',
    convertedBy: `LUP Machine ${input.appVersion}`,
    modelTopology: topology,
    weightsManifest: [{ paths: ['weights.bin'], weights: weightSpecs }],
  };
  const metadata = {
    ...TM_METADATA,
    timeStamp: input.createdAt,
    userMetadata: { generatedBy: `LUP Machine ${input.appVersion}`, project: input.project },
    modelName: input.project,
    labels: [...classNames],
    imageSize: MODEL_INPUT_SIZE,
  };
  return { 'model.json': JSON.stringify(modelJson), 'weights.bin': weights, 'metadata.json': `${JSON.stringify(metadata, null, 1)}\n` };
}
