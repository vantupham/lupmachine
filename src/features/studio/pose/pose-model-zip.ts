/**
 * Gói mô hình tư thế: lup-model.json như gói âm thanh, kèm lup-vision.js (TF.js) và mô hình nhận dạng khớp
 * (cùng tệp Studio đang dùng, thường đã có trong bộ nhớ đệm) gói thành detector-data.js để trang chạy ngoại tuyến.
 */
import type { ExportMeta } from '@/core/model-export/export-model';
import type { DetectorFiles, DetectorModelJson } from '@/core/model-export/pose/detector-data';
import { POSE_DETECTORS } from '@/core/model-export/schema';
import type { TrainedVectorModel, VectorData } from '@/core/ml/vector-classifier';
import type { PoseKind } from '@/core/pose/features';
import type { ModelCardFields } from '@/storage/schemas/model-card';

export const POSE_MODEL_ITEM_KEYS = ['export.model.poseItemPage', 'export.model.poseItemRuntime', 'export.model.itemReadme'] as const;

async function fetchOk(url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Không tải được mô hình nhận dạng khớp (${response.status})`);
  return response;
}

async function loadDetectorFiles(pose: PoseKind, shardPaths: (json: DetectorModelJson) => readonly string[]): Promise<DetectorFiles> {
  const dir = `${import.meta.env.BASE_URL}models/${POSE_DETECTORS[pose]}/`;
  const modelJson = (await (await fetchOk(`${dir}model.json`)).json()) as DetectorModelJson;
  const shards = await Promise.all(shardPaths(modelJson).map(async (p) => new Uint8Array(await (await fetchOk(`${dir}${p}`)).arrayBuffer())));
  return { modelJson, shards };
}

export function poseModelZip(pose: PoseKind, data: VectorData, trained: TrainedVectorModel) {
  return async (meta: ExportMeta, modelCard: ModelCardFields | null): Promise<Uint8Array> => {
    // lup-vision.js (~1,5 MB) và mô hình nhận dạng khớp (2–5 MB) chỉ tải khi bấm nút.
    const [{ exportPoseModel }, detectorData, { default: runtime }, { default: vision }, { buildModelPackage }] = await Promise.all([
      import('@/core/model-export/export-model'),
      import('@/core/model-export/pose/detector-data'),
      import('virtual:lup-runtime'),
      import('virtual:lup-vision'),
      import('@/core/model-export/package/build-package'),
    ]);
    const file = exportPoseModel(pose, data, trained, meta);
    const detector = await loadDetectorFiles(pose, detectorData.detectorShardPaths);
    return buildModelPackage({ file, runtime, modelCard, pose: { vision, detectorData: detectorData.detectorDataJs(pose, detector) } });
  };
}
