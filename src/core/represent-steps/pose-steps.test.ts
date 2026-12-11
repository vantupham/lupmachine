import type { Keypoint } from '@/core/pose/detectors';
import { poseFeatures } from '@/core/pose/features';
import { poseVectorSteps } from './pose-steps';

/** 17 khớp cơ thể: hông giữa (100, 200), vai giữa (100, 100) → thước 100 px; mũi mờ. */
function body(): Keypoint[] {
  const k: Keypoint[] = Array.from({ length: 17 }, () => ({ x: 100, y: 150, score: 0.9 }));
  k[0] = { x: 100, y: 60, score: 0.1 };
  k[5] = { x: 80, y: 100, score: 0.9 };
  k[6] = { x: 120, y: 100, score: 0.9 };
  k[9] = { x: 150, y: 150, score: 0.9 };
  k[11] = { x: 90, y: 200, score: 0.9 };
  k[12] = { x: 110, y: 200, score: 0.9 };
  return k;
}

describe('poseVectorSteps', () => {
  test('tâm, thước đo và tọa độ đã chuẩn hóa của một khớp', () => {
    const steps = poseVectorSteps('body', body())!;

    expect(steps.frame).toEqual({ cx: 100, cy: 200, scale: 100 });
    expect(steps.ruler).toEqual({ from: { x: 100, y: 200 }, to: { x: 100, y: 100 } });
    expect(steps.joints[9]).toMatchObject({ name: 'leftWrist', x: 150, y: 150, visible: true, nx: 0.5, ny: -0.5 });
  });

  test('khớp không thấy rõ thành 0, 0', () => {
    expect(poseVectorSteps('body', body())!.joints[0]).toMatchObject({ visible: false, nx: 0, ny: 0 });
  });

  test('duỗi thành [x0, y0, x1, y1, …] đúng như mô hình nhận', () => {
    const steps = poseVectorSteps('body', body())!;

    expect(steps.cells).toHaveLength(34);
    expect(steps.cells.map((c) => c.value)).toEqual(poseFeatures('body', body()));
    expect(steps.cells.slice(18, 20).map((c) => c.source)).toEqual([9, 9]);
  });

  test('bàn tay: gốc ở cổ tay, thước tới gốc ngón giữa', () => {
    const hand: Keypoint[] = Array.from({ length: 21 }, () => ({ x: 50, y: 50, score: 0.9 }));
    hand[0] = { x: 50, y: 100, score: 0.9 };
    hand[9] = { x: 50, y: 60, score: 0.9 };

    const steps = poseVectorSteps('hand', hand)!;
    expect(steps.frame).toEqual({ cx: 50, cy: 100, scale: 40 });
    expect(steps.ruler.to).toEqual({ x: 50, y: 60 });
    expect(steps.cells).toHaveLength(42);
  });

  test('trả null khi không chuẩn hóa được hoặc số khớp sai', () => {
    const k = body();
    k[11] = { x: 90, y: 200, score: 0 };
    expect(poseVectorSteps('body', k)).toBeNull();
    expect(poseVectorSteps('body', body().slice(1))).toBeNull();
  });
});
