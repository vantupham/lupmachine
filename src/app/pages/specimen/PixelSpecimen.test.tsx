import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import { PixelSpecimen } from './PixelSpecimen';
import { STAGE_DURATION_MS } from './pixel-specimen-data';

function mockReducedMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
}

const figureOf = (container: HTMLElement) => container.querySelector('figure')!;
const stageOf = (container: HTMLElement) => figureOf(container).getAttribute('data-stage');
const animalOf = (container: HTMLElement) => figureOf(container).getAttribute('data-animal');

/** Chạy hết một vòng: ảnh → điểm ảnh → độ sáng → con số → (ảnh của con kế tiếp). */
function runOneCycle() {
  for (const ms of [STAGE_DURATION_MS.photo, STAGE_DURATION_MS.pixels, STAGE_DURATION_MS.gray, STAGE_DURATION_MS.numbers]) {
    act(() => vi.advanceTimersByTime(ms));
  }
}

describe('PixelSpecimen', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('bắt đầu từ ảnh một con vật ngẫu nhiên rồi chuyển dần sang bảng số', async () => {
    await i18n.changeLanguage('vi');
    mockReducedMotion(false);
    vi.spyOn(Math, 'random').mockReturnValue(0.3);
    vi.useFakeTimers();
    const { container } = render(<PixelSpecimen caption="cap" />);
    expect(stageOf(container)).toBe('photo');
    expect(animalOf(container)).toBe('elephant');
    expect(container.textContent).toContain('1. Ảnh con voi');

    act(() => vi.advanceTimersByTime(STAGE_DURATION_MS.photo));
    expect(stageOf(container)).toBe('pixels');
    act(() => vi.advanceTimersByTime(STAGE_DURATION_MS.pixels));
    expect(stageOf(container)).toBe('gray');
    act(() => vi.advanceTimersByTime(STAGE_DURATION_MS.gray));
    expect(stageOf(container)).toBe('numbers');
    expect(animalOf(container)).toBe('elephant');
  });

  it('hiển thị hết một con thì chuyển sang con khác, lần lượt qua cả 5 con rồi quay lại', () => {
    mockReducedMotion(false);
    vi.spyOn(Math, 'random').mockReturnValue(0.7);
    vi.useFakeTimers();
    const { container } = render(<PixelSpecimen caption="cap" />);
    const seen = [animalOf(container)];
    for (let i = 0; i < 5; i++) {
      runOneCycle();
      expect(stageOf(container)).toBe('photo');
      seen.push(animalOf(container));
    }
    expect(seen).toEqual(['cat', 'panda', 'hippo', 'elephant', 'rabbit', 'cat']);
  });

  it('người dùng giảm chuyển động thì đứng yên ở bảng số của một con', () => {
    mockReducedMotion(true);
    vi.useFakeTimers();
    const { container } = render(<PixelSpecimen caption="cap" />);
    const animal = animalOf(container);
    act(() => vi.advanceTimersByTime(60_000));
    expect(stageOf(container)).toBe('numbers');
    expect(animalOf(container)).toBe(animal);
    expect(container.textContent).toContain('cap');
  });
});
