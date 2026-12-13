/**
 * Gói mô hình ảnh: đọc lại MobileNet gốc (cùng tệp Studio đang dùng, thường đã có trong bộ nhớ đệm),
 * ghép với tầng phân loại đã học thành mô hình kiểu Teachable Machine rồi ráp zip.
 */
import type { ExportMeta } from '@/core/model-export/export-model';
import type { BaseImageModel } from '@/core/model-export/image/tm-image-model';
import { FEATURE_MODEL_ID } from '@/core/ml/feature-model';
import type { SoftmaxParams } from '@/core/ml/softmax-regression';
import type { ModelCardFields } from '@/storage/schemas/model-card';

export const IMAGE_MODEL_ITEM_KEYS = ['export.model.imageItemPage', 'export.model.imageItemTfjs', 'export.model.imageItemExamples', 'export.model.imageItemPages'] as const;

export interface ImageHead {
  readonly params: SoftmaxParams;
  readonly classNames: readonly string[];
  readonly metrics: { readonly train: number | null; readonly test: number | null };
}

async function fetchOk(url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Không tải được mô hình nền MobileNet (${response.status})`);
  return response;
}

async function loadBaseModel(): Promise<BaseImageModel> {
  const dir = `${import.meta.env.BASE_URL}models/${FEATURE_MODEL_ID}/`;
  const modelJson: unknown = await (await fetchOk(`${dir}model.json`)).json();
  const paths = (modelJson as { weightsManifest?: { paths?: unknown }[] }).weightsManifest?.[0]?.paths;
  if (!Array.isArray(paths) || paths.length !== 1 || typeof paths[0] !== 'string') throw new Error('Mô hình nền MobileNet không đúng định dạng');
  const weights = new Uint8Array(await (await fetchOk(`${dir}${paths[0]}`)).arrayBuffer());
  return { modelJson, weights };
}

export function imageModelZip(head: ImageHead) {
  return async (meta: ExportMeta, modelCard: ModelCardFields | null): Promise<Uint8Array> => {
    // lup-vision.js (~1,4 MB, kèm TensorFlow.js) chỉ tải khi bấm nút.
    const [base, { default: vision }, { buildTmImageModel }, { buildImagePackage }] = await Promise.all([
      loadBaseModel(),
      import('virtual:lup-vision'),
      import('@/core/model-export/image/tm-image-model'),
      import('@/core/model-export/image/image-package'),
    ]);
    const tm = buildTmImageModel({ base, params: head.params, classNames: head.classNames, ...meta });
    return buildImagePackage({ tm, vision, ...meta, classNames: head.classNames, metrics: head.metrics, modelCard });
  };
}
