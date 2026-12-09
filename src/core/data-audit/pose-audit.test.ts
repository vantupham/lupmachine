import { prepareVectors } from '@/core/ml/vector-classifier';
import type { Keypoint } from '@/core/pose/detectors';
import { poseFeatures, type PoseKind } from '@/core/pose/features';
import { BODY_POSES, HAND_POSES, poseDataset } from '@/core/pose/synthetic-poses';
import { auditPose, type PoseAuditSample } from './pose-audit';
import type { AuditReport, CategoryResult } from './types';

function samplePoses(kind: PoseKind = 'body'): PoseAuditSample[] {
  return poseDataset(kind).map((p, i) => ({ id: `p${i}`, label: p.pose, source: 'dataset', keypoints: p.keypoints }));
}

function audit(poses: readonly PoseAuditSample[], { kind = 'body' as PoseKind, seed = 1, classNames = [...BODY_POSES] as string[] } = {}): AuditReport {
  const withFeatures = poses.flatMap((p) => {
    const features = poseFeatures(kind, p.keypoints);
    return features ? [{ p, features }] : [];
  });
  const used = classNames.filter((n) => withFeatures.some((w) => w.p.label === n));
  const prepared = prepareVectors(withFeatures.map(({ p, features }) => ({ id: p.id, label: used.indexOf(p.label), features })), used, { testRatio: 0.2, seed });
  return auditPose({ kind, poses, classNames, data: prepared.ok ? prepared.data : null });
}

const category = (report: AuditReport, name: CategoryResult['category']) => report.categories.find((c) => c.category === name) as CategoryResult;
const codes = (report: AuditReport) => report.categories.flatMap((c) => c.findings.map((f) => f.code));
const errors = (report: AuditReport) => report.categories.flatMap((c) => c.findings.filter((f) => f.severity === 'error').map((f) => f.code));
const hide = (keypoints: readonly Keypoint[], which: (i: number) => boolean): Keypoint[] => keypoints.map((k, i) => (which(i) ? { ...k, score: 0.05 } : k));

describe('auditPose on the sample poses', () => {
  test.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('body and hand sample sets are "ready" with no serious problem (seed %i)', (seed) => {
    for (const report of [audit(samplePoses('body'), { seed }), audit(samplePoses('hand'), { kind: 'hand', seed, classNames: [...HAND_POSES] })]) {
      expect(report.verdict).toBe('ready');
      expect(errors(report)).toEqual([]);
      expect(report.measured).toBe(8);
    }
  });
});

describe('auditPose catches planted errors', () => {
  test('poses without shoulders or hips cannot be used; poses missing many joints are noisy', () => {
    const poses = samplePoses().map((p, i) => {
      if (i < 3) return { ...p, keypoints: hide(p.keypoints, (j) => j === 5 || j === 6) }; // không thấy hai vai
      if (i >= 15 && i < 19) return { ...p, keypoints: hide(p.keypoints, (j) => j < 5) }; // không thấy 5 điểm trên mặt
      return p;
    });
    const report = audit(poses);
    expect(category(report, 'missing').findings.find((f) => f.code === 'unusable-poses')).toMatchObject({ severity: 'warn', params: { count: 3 } });
    expect(category(report, 'noise').findings.find((f) => f.code === 'missing-joints')).toMatchObject({ params: { count: 4, percent: 25 } });
  });

  test('a burst of webcam frames: almost identical poses fall into both splits (leak)', () => {
    const poses = samplePoses();
    const burst = poses.map((p) => ({ ...p, id: `${p.id}-next`, keypoints: p.keypoints.map((k, j) => ({ ...k, x: k.x + ((j % 3) - 1) * 0.4, y: k.y + ((j % 2) - 0.5) * 0.4 })) }));
    const leak = category(audit([...poses, ...burst]), 'leak');
    expect(leak.status).toBe('error');
    expect(leak.findings.map((f) => f.code)).toEqual(expect.arrayContaining(['near-copy-across']));
  });

  test('legs hidden in every "arms up" pose only: hidden joints give the class away', () => {
    const poses = samplePoses()
      .filter((p) => p.label === 'arms-up' || p.label === 'arms-out')
      .map((p) => (p.label === 'arms-up' ? { ...p, keypoints: hide(p.keypoints, (j) => j >= 13) } : { ...p, keypoints: p.keypoints.map((k) => ({ ...k, score: Math.max(k.score, 0.5) })) }));
    expect(category(audit(poses, { classNames: ['arms-up', 'arms-out'] }), 'shortcut').findings[0]).toMatchObject({ code: 'hidden-joints-predicts' });
  });

  test('arms up saved as arms down (and back): suspects are only real mistakes', () => {
    const swap: Record<string, string> = { p0: 'arms-down', p5: 'arms-down', p10: 'arms-down', p45: 'arms-up', p50: 'arms-up', p55: 'arms-up' };
    const poses = samplePoses().map((p) => (swap[p.id] ? { ...p, label: swap[p.id] as string } : p));
    const label = category(audit(poses), 'label');
    // chỉ báo khi cả 5 láng giềng đồng thuận: mẫu đảo nằm cạnh nhau (p10 cạnh p0, p5) hay cạnh lớp giống
    // (buông tay gần chống hông) thì không bị gọi tên. Bắt ít nhưng không gọi nhầm mẫu đúng.
    expect(label.findings[0]?.code).toBe('label-suspects');
    const ids = label.findings[0]?.evidence.map((e) => (e.kind === 'sample' ? e.id : '')) ?? [];
    expect(ids.length).toBeGreaterThanOrEqual(2);
    expect(ids.every((id) => id in swap)).toBe(true);
  });

  test('the same pose saved twice with two labels is a label conflict (error)', () => {
    const poses = samplePoses();
    const twin = { ...(poses[0] as PoseAuditSample), id: 'twin', label: 'arms-down' };
    expect(category(audit([...poses, twin]), 'label').findings).toContainEqual(expect.objectContaining({ code: 'conflict-samples', severity: 'error' }));
  });

  test('every pose unusable: only the record checks run, and that is serious', () => {
    const poses = samplePoses().map((p) => ({ ...p, keypoints: hide(p.keypoints, (j) => j === 11 || j === 12) }));
    const report = audit(poses);
    expect(category(report, 'missing').findings[0]).toMatchObject({ code: 'unusable-poses', severity: 'error' });
    expect(category(report, 'leak')).toMatchObject({ status: 'na', skip: { reason: 'not-prepared' } });
    expect(codes(report)).not.toContain('hidden-joints-predicts');
  });
});
