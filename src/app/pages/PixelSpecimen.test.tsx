import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PixelSpecimen } from './PixelSpecimen';
import { STAGE_DURATION_MS } from './pixel-specimen-data';

function mockReducedMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
}

function stageOf(container: HTMLElement): string | null {
  return container.querySelector('figure')?.getAttribute('data-stage') ?? null;
}

describe('PixelSpecimen', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('bắt đầu từ ảnh con hà mã rồi chuyển dần sang bảng số và lặp lại', () => {
    mockReducedMotion(false);
    vi.useFakeTimers();
    const { container } = render(<PixelSpecimen caption="cap" />);
    expect(stageOf(container)).toBe('photo');

    act(() => vi.advanceTimersByTime(STAGE_DURATION_MS.photo));
    expect(stageOf(container)).toBe('pixels');
    act(() => vi.advanceTimersByTime(STAGE_DURATION_MS.pixels));
    expect(stageOf(container)).toBe('gray');
    act(() => vi.advanceTimersByTime(STAGE_DURATION_MS.gray));
    expect(stageOf(container)).toBe('numbers');
    act(() => vi.advanceTimersByTime(STAGE_DURATION_MS.numbers));
    expect(stageOf(container)).toBe('photo');
  });

  it('người dùng giảm chuyển động thì đứng yên ở bảng số', () => {
    mockReducedMotion(true);
    vi.useFakeTimers();
    const { container } = render(<PixelSpecimen caption="cap" />);
    act(() => vi.advanceTimersByTime(20_000));
    expect(stageOf(container)).toBe('numbers');
    expect(container.textContent).toContain('cap');
  });
});
