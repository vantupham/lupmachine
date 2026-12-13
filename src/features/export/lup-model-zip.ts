/** Gói lup-model (văn bản, bảng số): dựng lup-model.json rồi ráp zip với lup-runtime.js, trang chạy, mã mẫu. */
import type { ExportMeta } from '@/core/model-export/export-model';
import type { ModelFile } from '@/core/model-export/schema';
import type { ModelCardFields } from '@/storage/schemas/model-card';

export const LUP_MODEL_ITEM_KEYS = ['export.model.itemPage', 'export.model.itemCode', 'export.model.itemReadme'] as const;
export const AUDIO_MODEL_ITEM_KEYS = ['export.model.audioItemPage', 'export.model.audioItemRuntime', 'export.model.itemReadme'] as const;

export function lupModelZip(build: (meta: ExportMeta) => ModelFile | Promise<ModelFile>) {
  return async (meta: ExportMeta, modelCard: ModelCardFields | null): Promise<Uint8Array> => {
    const file = await build(meta);
    // Thư viện chạy (~100 kB) và phần ráp gói (README, trang chạy, predict.py) chỉ tải khi bấm nút.
    const [{ default: runtime }, { buildModelPackage }] = await Promise.all([
      import('virtual:lup-runtime'),
      import('@/core/model-export/package/build-package'),
    ]);
    return buildModelPackage({ file, runtime, modelCard });
  };
}
