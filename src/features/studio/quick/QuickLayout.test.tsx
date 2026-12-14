import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import i18n from '@/i18n';
import { QuickLayout } from './QuickLayout';
import { useReportFlowPhase, type FlowPhase } from './flow-phase';

/** jsdom không tính bố cục: gán khung cho từng phần tử theo thuộc tính đánh dấu, như 3 cột nằm cạnh nhau. */
function fakeLayout() {
  const rect = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height, width, height, x: left, y: top, toJSON: () => ({}) });
  return vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.hasAttribute('data-flow-source')) return rect(16, 60 + 60 * Number(this.getAttribute('data-row')), 360, 40);
    if (this.hasAttribute('data-flow-hub')) return rect(440, 60, 260, 48);
    if (this.hasAttribute('data-flow-card')) {
      const i = Array.from(this.parentElement!.querySelectorAll(':scope > [data-flow-card]')).indexOf(this);
      return rect([0, 424, 848][i]!, 0, 376, 400);
    }
    return rect(0, 0, 1224, 400);
  });
}

function Train() {
  const [phase, setPhase] = useState<FlowPhase>('blocked');
  useReportFlowPhase(phase);
  return (
    <div>
      <button type="button" data-flow-hub="" onClick={() => setPhase('training')}>Học</button>
      <button type="button" onClick={() => setPhase('done')}>Xong</button>
    </div>
  );
}

function renderLayout() {
  return render(
    <QuickLayout lead="Thử" columns={['1. Thu', '2. Học', '3. Thử']}>
      {[
        <div key="data">
          <div data-flow-source="" data-row="0">
            <img src="blob:test/a" alt="" />
            Nhựa
          </div>
          <div data-flow-source="" data-row="1">Giấy</div>
        </div>,
        <Train key="train" />,
        <p key="preview">Kết quả</p>,
      ]}
    </QuickLayout>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('vi');
});

describe('QuickLayout: đường nối và dữ liệu bay giữa 3 cột', () => {
  test('mỗi lớp một đường cong sang cột 2, một đường sang cột 3; thiếu dữ liệu thì nét đứt và không có gì bay', async () => {
    const spy = fakeLayout();
    renderLayout();
    const flow = await screen.findByTestId('quick-flow');
    expect(flow).toHaveAttribute('aria-hidden', 'true');
    expect(flow).toHaveAttribute('data-flow-phase', 'blocked');
    const paths = flow.querySelectorAll('path[d^="M "]');
    expect(paths).toHaveLength(3);
    expect(paths[0]).toHaveAttribute('stroke-dasharray', '3 5');
    expect(flow.querySelectorAll('[data-flow-chip]')).toHaveLength(0);
    spy.mockRestore();
  });

  test('đang học: ảnh / chấm của từng lớp bay vào cột 2; học xong: mô hình bay sang cột 3', async () => {
    const spy = fakeLayout();
    renderLayout();
    await userEvent.click(screen.getByRole('button', { name: 'Học' }));
    const flow = await screen.findByTestId('quick-flow');
    expect(flow).toHaveAttribute('data-flow-phase', 'training');
    const chips = flow.querySelectorAll<HTMLElement>('[data-flow-chip]');
    expect(chips).toHaveLength(4);
    expect(chips[0]!.style.offsetPath).toMatch(/^path\(["']M /);
    expect(chips[0]!.querySelector('img')).toHaveAttribute('src', 'blob:test/a');
    expect(chips[2]!.querySelector('img')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Xong' }));
    expect(flow).toHaveAttribute('data-flow-phase', 'done');
    const handoff = flow.querySelectorAll<HTMLElement>('[data-flow-chip]');
    expect(handoff).toHaveLength(1);
    expect(handoff[0]!.style.animationIterationCount).toBe('3');
    spy.mockRestore();
  });

  test('không đo được bố cục (3 cột xếp dọc): không vẽ đường cong', () => {
    renderLayout();
    expect(screen.queryByTestId('quick-flow')).toBeNull();
  });
});
