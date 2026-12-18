import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { RepositoriesProvider, type Repositories } from '@/storage/repository-context';
import { createTestRepository, type TestRepositories } from '../../../tests/setup/render';
import { NotebookProvider } from '@/features/notebook/NotebookContext';
import { HumanDecisionPanel } from './HumanDecisionPanel';
import { ERROR_HUNT_NOTE_STEP, HUMAN_REVIEW_NOTE_STEP } from './decision-note';

const CLASSES = ['Vui', 'Buồn'];

function asRepositories(r: TestRepositories): Repositories {
  return { ...r, projects: r.repository };
}

async function setup(proba: readonly number[] | null, sample = 'trời đẹp quá') {
  await i18n.changeLanguage('vi');
  const r = createTestRepository();
  const project = await r.repository.create({ name: 'Cảm xúc', projectType: 'text' });
  const view = render(
    <RepositoriesProvider repositories={asRepositories(r)}>
      <NotebookProvider projectId={project.id} projectType="text">
        <HumanDecisionPanel classNames={CLASSES} proba={proba} sample={sample} />
      </NotebookProvider>
    </RepositoriesProvider>,
  );
  await screen.findByRole('heading', { name: 'Người quyết định' });
  return { r, project, view };
}

describe('Người quyết định', () => {
  test('máy dưới ngưỡng tin cậy thì nhắc em tự quyết định', async () => {
    await setup([0.4, 0.6]);
    const suggestion = screen.getByTestId('decision-suggestion');
    expect(suggestion).toHaveTextContent('Máy gợi ý: Buồn (60%)');
    expect(suggestion).toHaveTextContent('Dưới ngưỡng tin cậy');
  });

  test('máy trên ngưỡng thì không báo chưa chắc', async () => {
    await setup([0.9, 0.1]);
    expect(screen.getByTestId('decision-suggestion')).toHaveTextContent('Trên ngưỡng tin cậy');
  });

  test('chưa có dự đoán thì không có nút ghi', async () => {
    await setup(null);
    expect(screen.getByText('Máy chưa đoán được mẫu này.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ghi quyết định' })).not.toBeInTheDocument();
  });

  test('camera đang chạy: hiện lời nhắc dừng hình thay cho gợi ý', async () => {
    await i18n.changeLanguage('vi');
    render(<HumanDecisionPanel classNames={CLASSES} proba={null} waitingHint="Em dừng hình trước" />);
    expect(screen.getByText('Em dừng hình trước')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ghi quyết định' })).not.toBeInTheDocument();
  });

  test('duyệt: em sửa gợi ý của máy, nhật ký ghi lại và tóm tắt đếm đúng', async () => {
    const user = userEvent.setup();
    const { r, project } = await setup([0.9, 0.1]);
    expect(screen.getByRole('radio', { name: /Vui/ })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: /Buồn/ }));
    await user.click(screen.getByRole('button', { name: 'Ghi quyết định' }));

    const log = screen.getByTestId('decision-log-review');
    expect(within(log).getByText('trời đẹp quá')).toBeInTheDocument();
    expect(within(log).getByText('(em sửa)')).toBeInTheDocument();
    expect(screen.getByTestId('decision-summary')).toHaveTextContent('1 lần duyệt · 0 lần máy dưới ngưỡng · 1 lần em sửa máy · 1 lần máy chắc mà vẫn sai');

    await user.click(screen.getByRole('button', { name: 'Ghi vào Sổ tay' }));
    await screen.findByText(/Đã ghi nhật ký vào Sổ tay/);
    const notes = await r.notebook.list(project.id);
    const note = notes.find((n) => n.step === HUMAN_REVIEW_NOTE_STEP);
    expect(note?.text).toContain('Duyệt kết quả (ngưỡng tin cậy 80%)');
    expect(note?.text).toContain('1. Máy gợi ý Vui (90%), em chốt Buồn · "trời đẹp quá"');
  });

  test('săn lỗi: ghi đáp án đúng và em đã thử gì, đếm số lần lừa được máy', async () => {
    const user = userEvent.setup();
    const { r, project } = await setup([0.85, 0.15]);
    await user.click(screen.getByRole('button', { name: 'Săn lỗi' }));
    expect(screen.getByRole('button', { name: 'Săn lỗi' })).toHaveAttribute('aria-pressed', 'true');

    await user.selectOptions(screen.getByLabelText('Đáp án đúng là'), 'Buồn');
    await user.type(screen.getByLabelText('Em đã thử gì?'), 'câu mỉa mai');
    await user.click(screen.getByRole('button', { name: 'Ghi lần thử' }));

    expect(screen.getByText('Máy đoán sai. Em đã lừa được máy.')).toBeInTheDocument();
    expect(screen.getByTestId('decision-summary')).toHaveTextContent('Đã lừa được máy 1/3 lần sau 1 lần thử');
    expect(screen.getByTestId('decision-summary')).toHaveTextContent('Có 1 lần máy sai mà vẫn trên ngưỡng tin cậy');
    expect(screen.getByLabelText('Em đã thử gì?')).toHaveValue('');

    await user.type(screen.getByLabelText('Vì sao máy đoán sai?'), 'thiếu câu mỉa mai');
    await user.click(screen.getByRole('button', { name: 'Ghi vào Sổ tay' }));
    await waitFor(async () => {
      const notes = await r.notebook.list(project.id);
      const text = notes.find((n) => n.step === ERROR_HUNT_NOTE_STEP)?.text ?? '';
      expect(text).toContain('Săn lỗi: lừa được máy 1/3 lần sau 1 lần thử');
      expect(text).toContain('1. câu mỉa mai: đáp án đúng Buồn, máy đoán Vui (85%), máy sai');
      expect(text).toContain('Vì sao máy sai: thiếu câu mỉa mai');
    });
  });

  test('săn lỗi: máy vẫn đúng thì gợi ý thử cách khác; xóa nhật ký', async () => {
    const user = userEvent.setup();
    await setup([0.3, 0.7]);
    await user.click(screen.getByRole('button', { name: 'Săn lỗi' }));
    await user.click(screen.getByRole('button', { name: 'Ghi lần thử' }));
    expect(screen.getByText('Máy vẫn đoán đúng. Em thử cách khác.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xóa nhật ký' }));
    expect(screen.queryByTestId('decision-log-hunt')).not.toBeInTheDocument();
  });

  test('nhật ký duyệt và săn lỗi tách riêng', async () => {
    const user = userEvent.setup();
    await setup([0.9, 0.1]);
    await user.click(screen.getByRole('button', { name: 'Ghi quyết định' }));
    await user.click(screen.getByRole('button', { name: 'Săn lỗi' }));
    expect(screen.queryByTestId('decision-log-hunt')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Duyệt kết quả' }));
    expect(screen.getByTestId('decision-log-review')).toBeInTheDocument();
  });

  test('ngoài dự án (không có sổ tay) thì không có nút ghi sổ tay', async () => {
    await i18n.changeLanguage('vi');
    const user = userEvent.setup();
    render(<HumanDecisionPanel classNames={CLASSES} proba={[0.9, 0.1]} />);
    await user.click(screen.getByRole('button', { name: 'Ghi quyết định' }));
    expect(screen.getByTestId('decision-log-review')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ghi vào Sổ tay' })).not.toBeInTheDocument();
  });
});
