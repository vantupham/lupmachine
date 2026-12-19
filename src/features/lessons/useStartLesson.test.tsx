import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import i18n from '@/i18n';
import type { Lesson, LessonStart } from '@/content/lessons';
import { RepositoriesProvider } from '@/storage/repository-context';
import { createTestRepository, type TestRepositories } from '../../../tests/setup/render';
import { useStartLesson } from './useStartLesson';

let repos: TestRepositories;

beforeEach(async () => {
  await i18n.changeLanguage('vi');
  repos = createTestRepository();
});

function lessonWith(start: LessonStart): Lesson {
  return { id: 'thu', minutes: 45, title: 'Bài thử', summary: '', track: 'words-tables', start, goals: [], steps: [], quiz: [], wrapUp: '', teacherNotes: [] };
}

function renderStart() {
  const r = repos;
  const repositories = {
    projects: r.repository, dataset: r.dataset, experiments: r.experiments, tables: r.tables, audio: r.audio, poses: r.poses, projectFiles: r.projectFiles,
    modelCards: r.modelCards, assignments: r.assignments, submissions: r.submissions, notebook: r.notebook, trials: r.trials, lectureVoices: r.lectureVoices,
  };
  const wrapper = ({ children }: { readonly children: ReactNode }) => <RepositoriesProvider repositories={repositories}>{children}</RepositoriesProvider>;
  return renderHook(() => useStartLesson(), { wrapper });
}

describe('useStartLesson', () => {
  test('bài câu chữ: tạo dự án văn bản mang tên bài, nạp sẵn bộ câu mẫu', async () => {
    const { result } = renderStart();
    let id: string | null = null;
    await act(async () => {
      id = await result.current.start(lessonWith({ kind: 'text', sample: 'can-tin' }));
    });
    const project = await repos.repository.findById(id!);
    expect(project).toMatchObject({ name: 'Bài thử', projectType: 'text' });
    const table = await repos.tables.get(id!);
    expect(table).toMatchObject({ fileName: 'can-tin.csv', sampleId: 'can-tin' });
    expect(table!.csv.split('\n').length).toBeGreaterThan(80);
    expect(result.current.state.phase).toBe('idle');
  });

  test('bài bảng số: tạo dự án bảng, nạp sẵn bảng mẫu', async () => {
    const { result } = renderStart();
    let id: string | null = null;
    await act(async () => {
      id = await result.current.start(lessonWith({ kind: 'tabular', sample: 'penguins' }));
    });
    expect((await repos.repository.findById(id!))?.projectType).toBe('tabular');
    expect((await repos.tables.get(id!))?.sampleId).toBe('penguins');
  });

  test.each(['audio', 'pose'] as const)('bài tự thu (%s): tạo dự án trống đúng loại', async (projectType) => {
    const { result } = renderStart();
    let id: string | null = null;
    await act(async () => {
      id = await result.current.start(lessonWith({ kind: 'new', projectType }));
    });
    expect(await repos.repository.findById(id!)).toMatchObject({ name: 'Bài thử', projectType });
  });

  test('lưu bảng lỗi: báo lỗi và không để lại dự án rỗng', async () => {
    vi.spyOn(repos.tables, 'saveTable').mockRejectedValueOnce(new Error('đầy bộ nhớ'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderStart();
    let id: string | null = 'x';
    await act(async () => {
      id = await result.current.start(lessonWith({ kind: 'text', sample: 'chu-de' }));
    });
    expect(id).toBeNull();
    expect(result.current.state).toEqual({ phase: 'error', message: 'đầy bộ nhớ' });
    expect(await repos.repository.findAll()).toHaveLength(0);
  });

  test('bài làm trên trang có sẵn: không tạo dự án', async () => {
    const { result } = renderStart();
    let id: string | null = 'x';
    await act(async () => {
      id = await result.current.start(lessonWith({ kind: 'page', path: '/dao-duc' }));
    });
    expect(id).toBeNull();
    expect(await repos.repository.findAll()).toHaveLength(0);
  });
});
