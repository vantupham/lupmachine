import { curvePath, FALLBACK_SOURCES, measureFlow, type Box } from './flow-geometry';
import { flowPhaseOf } from './flow-phase';

const box = (left: number, top: number, right: number, bottom: number): Box => ({ left, top, right, bottom });

const container = box(100, 50, 1300, 650);
const cards = [box(100, 50, 500, 650), box(548, 50, 848, 400), box(896, 50, 1300, 300)] as const;

describe('curvePath', () => {
  test('đường cong chữ S: hai điểm điều khiển ở giữa theo phương ngang', () => {
    expect(curvePath({ x: 0, y: 10 }, { x: 40, y: 70 })).toBe('M 0 10 C 20 10, 20 70, 40 70');
  });
});

describe('measureFlow', () => {
  test('mỗi lớp một đường từ mép phải cột 1 tới nút học; tọa độ tính theo khung chứa', () => {
    const geometry = measureFlow({ container, cards, rows: [box(116, 100, 484, 140), box(116, 200, 484, 260)], hub: box(564, 90, 832, 130) })!;
    expect(geometry.width).toBe(1200);
    expect(geometry.height).toBe(600);
    expect(geometry.sources).toEqual([curvePath({ x: 400, y: 70 }, { x: 448, y: 60 }), curvePath({ x: 400, y: 180 }, { x: 448, y: 60 })]);
    expect(geometry.handoff).toBe(curvePath({ x: 748, y: 60 }, { x: 796, y: 28 }));
  });

  test('cột 1 không đánh dấu từng lớp (bảng số): chia đều mép cột; không có nút học thì nhắm phần đầu cột 2', () => {
    const geometry = measureFlow({ container, cards, rows: [], hub: null })!;
    expect(geometry.sources).toHaveLength(FALLBACK_SOURCES);
    expect(geometry.sources[0]).toBe(curvePath({ x: 400, y: 150 }, { x: 448, y: 28 }));
  });

  test('3 cột xếp dọc (màn hình hẹp) hoặc chưa đo được: không vẽ', () => {
    const stacked = [box(0, 0, 400, 100), box(0, 120, 400, 220), box(0, 240, 400, 340)] as const;
    expect(measureFlow({ container, cards: stacked, rows: [], hub: null })).toBeNull();
    const zero = box(0, 0, 0, 0);
    expect(measureFlow({ container: zero, cards: [zero, zero, zero], rows: [], hub: null })).toBeNull();
  });
});

describe('flowPhaseOf', () => {
  test('đang học > có mô hình mới > thiếu dữ liệu > sẵn sàng', () => {
    expect(flowPhaseOf({ isBlocked: false, isBusy: true, hasFreshModel: true })).toBe('training');
    expect(flowPhaseOf({ isBlocked: false, isBusy: false, hasFreshModel: true })).toBe('done');
    expect(flowPhaseOf({ isBlocked: true, isBusy: false, hasFreshModel: false })).toBe('blocked');
    expect(flowPhaseOf({ isBlocked: false, isBusy: false, hasFreshModel: false })).toBe('idle');
  });
});
