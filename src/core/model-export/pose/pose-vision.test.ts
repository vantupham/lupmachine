/**
 * Bản lup-vision.js đặt vào gói tư thế: nạp mô hình nhận dạng khớp từ detector-data.js, tọa độ khớp phải trùng
 * LUP Machine trên ảnh thật, và mô hình tư thế dự đoán trùng Studio từ các khớp đó.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import visionSource from 'virtual:lup-vision';
import * as tf from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-cpu';
import type { RgbaImage } from '@/core/image/preprocess';
import { createBodyDetector, createHandDetector, handGuideBox, letterboxBox, loadPoseModel } from '@/core/pose/detectors';
import type { PoseKind } from '@/core/pose/features';
import type { Keypoint } from '@/core/pose/keypoints';
import { modelFromDisk, photo } from '../../../../tests/setup/model-fixtures';
import { POSE_DETECTORS } from '../schema';
import { detectorDataJs, detectorShardPaths, type DetectorModelJson } from './detector-data';

interface Detection {
  readonly keypoints: Keypoint[];
  readonly score: number;
  readonly box: { x: number; y: number; size: number } | null;
}
interface Vision {
  loadPoseDetector(data: unknown): Promise<{ kind: PoseKind; detectPixels(image: RgbaImage, options?: { guide?: boolean }): Promise<Detection>; dispose(): void }>;
}

const COORD_TOLERANCE = 1e-3;

function loadVision(): Vision {
  const module = { exports: {} as Record<string, unknown> };
  new Function('module', 'exports', visionSource)(module, module.exports);
  return module.exports as unknown as Vision;
}

function detectorData(pose: PoseKind): unknown {
  const dir = join(process.cwd(), 'public', 'models', POSE_DETECTORS[pose]);
  const modelJson = JSON.parse(readFileSync(join(dir, 'model.json'), 'utf8')) as DetectorModelJson;
  const shards = detectorShardPaths(modelJson).map((p) => new Uint8Array(readFileSync(join(dir, p))));
  const js = detectorDataJs(pose, { modelJson, shards });
  return new Function(`${js}; return LUP_POSE_DETECTOR;`)();
}

function expectSameKeypoints(got: readonly Keypoint[], expected: readonly Keypoint[]): void {
  expect(got).toHaveLength(expected.length);
  got.forEach((k, i) => {
    expect(Math.abs(k.x - expected[i]!.x)).toBeLessThan(COORD_TOLERANCE);
    expect(Math.abs(k.y - expected[i]!.y)).toBeLessThan(COORD_TOLERANCE);
    expect(Math.abs(k.score - expected[i]!.score)).toBeLessThan(COORD_TOLERANCE);
  });
}

describe('lup-vision.js: mô hình nhận dạng khớp trong gói tư thế', () => {
  beforeAll(async () => {
    await tf.setBackend('cpu');
  });

  test('cơ thể: tọa độ 17 khớp trùng LUP Machine', async () => {
    const image = photo('person-standing', 320, 438);
    const expected = await createBodyDetector(await loadPoseModel(modelFromDisk(POSE_DETECTORS.body)))(image);
    const detector = await loadVision().loadPoseDetector(detectorData('body'));
    expect(detector.kind).toBe('body');
    const got = await detector.detectPixels(image);
    expectSameKeypoints(got.keypoints, expected);
    expect(got.box).toBeNull();
    detector.dispose();
  }, 120_000);

  test('bàn tay: cả ảnh khi tải ảnh, khung hướng dẫn khi dùng camera — đúng như LUP Machine', async () => {
    const image = photo('open-hand', 240, 320);
    const reference = createHandDetector(await loadPoseModel(modelFromDisk(POSE_DETECTORS.hand)));
    const detector = await loadVision().loadPoseDetector(detectorData('hand'));
    const whole = await detector.detectPixels(image);
    expect(whole.box).toEqual(letterboxBox(240, 320));
    const expectedWhole = await reference(image, letterboxBox(240, 320));
    expectSameKeypoints(whole.keypoints, expectedWhole.keypoints);
    expect(whole.score).toBeCloseTo(expectedWhole.handScore, 5);
    const guided = await detector.detectPixels(image, { guide: true });
    expect(guided.box).toEqual(handGuideBox(240, 320));
    expectSameKeypoints(guided.keypoints, (await reference(image, handGuideBox(240, 320))).keypoints);
    detector.dispose();
  }, 120_000);

  test('dữ liệu sai định dạng thì báo lỗi rõ', async () => {
    await expect(loadVision().loadPoseDetector({ kind: 'foot' })).rejects.toThrow('không đúng định dạng');
    expect(() => detectorShardPaths({ modelTopology: {}, weightsManifest: [] })).toThrow('không đúng định dạng');
  });
});
