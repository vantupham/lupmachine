import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { RepositoriesProvider, type Repositories } from '@/storage/repository-context';
import { createTestRepository, type TestRepositories } from '../../../tests/setup/render';
import { NotebookProvider } from '@/features/notebook/NotebookContext';
import { IdeaSheet } from './IdeaSheet';
import { IDEA_FIELDS, ideaStep } from './idea-fields';

function asRepositories(r: TestRepositories): Repositories {
  return { ...r, projects: r.repository };
}

async function setup(existing: Record<string, string> = {}) {
  await i18n.changeLanguage('vi');
  const r = createTestRepository();
  const project = await r.repository.create({ name: 'Phân loại rác', projectType: 'image' });
  for (const [step, text] of Object.entries(existing)) await r.notebook.save(project.id, step, text);
  render(
    <RepositoriesProvider repositories={asRepositories(r)}>
      <NotebookProvider projectId={project.id} projectType="image">
        <IdeaSheet />
      </NotebookProvider>
    </RepositoriesProvider>,
  );
  return { r, project };
}

describe('Phiếu ý tưởng', () => {
  test('5 câu hỏi, mỗi câu lưu thành một ghi chép riêng', () => {
    expect(IDEA_FIELDS.map(ideaStep)).toEqual(['idea-problem', 'idea-users', 'idea-need-ai', 'idea-data', 'idea-risk']);
  });

  test('dự án chưa điền: mở sẵn, ghi số câu đã trả lời', async () => {
    await setup();
    const toggle = await screen.findByRole('button', { name: /Phiếu ý tưởng.*0\/5/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Việc này có cần AI không? Có cách nào đơn giản hơn không?')).toHaveValue('');
  });

  test('đã điền đủ thì thu gọn sẵn', async () => {
    const all = Object.fromEntries(IDEA_FIELDS.map((f) => [ideaStep(f), 'x']));
    await setup(all);
    const toggle = await screen.findByRole('button', { name: /Phiếu ý tưởng.*5\/5/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  test('gõ vào một câu thì tự lưu vào sổ tay của dự án', async () => {
    const user = userEvent.setup();
    const { r, project } = await setup({ 'idea-problem': 'Phân loại rác ở lớp' });
    expect(await screen.findByRole('button', { name: /Phiếu ý tưởng.*1\/5/ })).toHaveAttribute('aria-expanded', 'true');
    const field = screen.getByLabelText('Nếu máy đoán sai thì ai bị ảnh hưởng? Việc nào con người phải tự quyết định?');
    await user.type(field, 'Bạn trực nhật phải kiểm tra lại');
    await user.tab();
    await waitFor(async () => {
      const notes = await r.notebook.list(project.id);
      expect(notes.find((n) => n.step === 'idea-risk')?.text).toBe('Bạn trực nhật phải kiểm tra lại');
    });
    expect(screen.getByRole('button', { name: /Phiếu ý tưởng.*2\/5/ })).toBeInTheDocument();
  });
});
