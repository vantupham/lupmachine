import type { TrainOptions } from '@/core/ml/softmax-regression';

/** Cài đặt huấn luyện mặc định của dự án ảnh (epoch 0 dùng trọng số khởi tạo theo seed này). */
export const DEFAULT_TRAIN_OPTIONS: TrainOptions = { epochs: 50, learningRate: 0.001, batchSize: 16, seed: 42 };
