import { configure, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { unzipSync } from 'fflate';
import i18n from '@/i18n';
import { CURRENT_FORMAT_VERSION } from '@/storage/schemas/manifest';
import type { Assignment, Submission } from '@/storage/schemas/assignment';
import type { ProjectBundle } from '@/storage/project-file/bundle';
import { createTestRepository, renderWithRepositories } from '../../../tests/setup/render';
import { sampleAssignment } from '../../../tests/setup/sample-assignment';

configure({ asyncUtilTimeout: 10_000 });

const project: ProjectBundle = {
  manifest: { formatVersion: CURRENT_FORMAT_VERSION, appVersion: '0.1.0', projectType: 'image', name: 'x', createdAt: '2026-11-25T10:00:00.000Z' },
  classes: [],
  images: [],
  clips: [],
  poses: [],
  table: null,
  runs: [],
  modelCard: null,
  notes: [],
  trials: [],
};

const levelAssignment: Assignment = {
  ...sampleAssignment,
  id: '3c2b1a09-8f7e-4d6c-9b5a-4f3e2d1c0b9a',
  title: 'Dạy máy nhận rác',
  grading: 'levels',
  requireReflection: true,
  rubric: [
    { criterion: 'Dữ liệu', description: '', maxPoints: 3, levels: ['', '', ''] },
    { criterion: 'Trách nhiệm', description: '', maxPoints: 3, levels: ['', '', ''] },
  ],
};

function submission(assignment: Assignment, students: string, className: string, submittedAt: string, extra: Partial<Submission> = {}): Submission {
  return {
    assignment,
    submitter: { students, className },
    answers: ['a', 'b'],
    submittedAt,
    includesData: false,
    summary: { projectType: 'image', classes: [], table: null, latestRun: null },
    ...extra,
  };
}

async function seed() {
  const r = createTestRepository();
  const first = await r.submissions.add(submission(sampleAssignment, 'An', '7A', '2026-11-20T10:00:00.000Z'), project, 'a1.lups');
  await r.submissions.saveGrade(first.record.id, { scores: [3.5, 5], comment: 'Dữ liệu tốt' });
  const reflection = { expected: 'Nhận đúng rác', actual: 'Hay nhầm nhựa', next: 'Chụp thêm nhựa' };
  const group = await r.submissions.add(submission(levelAssignment, 'An, Bình', '7A', '2026-12-01T10:00:00.000Z', { reflection }), project, 'g.lups');
  await r.submissions.saveGrade(group.record.id, { scores: [3, 2], comment: 'Nhóm làm đều tay' });
  await r.submissions.add(submission(sampleAssignment, 'Chi', '7B', '2026-11-21T10:00:00.000Z'), project, 'c.lups');
  return r;
}

describe('Góc giáo viên – hồ sơ học sinh', () => {
  let created: Blob[];

  beforeEach(async () => {
    await i18n.changeLanguage('vi');
    created = [];
    vi.stubGlobal('URL', Object.assign(URL, {
      createObjectURL: vi.fn((blob: Blob) => {
        created.push(blob);
        return 'blob:lup-test';
      }),
      revokeObjectURL: vi.fn(),
    }));
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('chưa có bài nộp thì chỉ cách nhận bài', async () => {
    renderWithRepositories('/giao-vien?tab=ho-so', createTestRepository());
    expect(screen.getByRole('tab', { name: 'Hồ sơ học sinh' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('Chưa nhận bài nộp nào. Nhận bài ở tab Chấm bài.')).toBeInTheDocument();
  });

  test('hồ sơ qua nhiều bài tập, bài nhóm vào hồ sơ từng bạn, báo cáo lớp theo tiêu chí, lọc lớp', async () => {
    const user = userEvent.setup();
    renderWithRepositories('/giao-vien?tab=ho-so', await seed());

    const students = await screen.findByRole('navigation', { name: 'Học sinh' });
    expect(within(students).getAllByRole('button').map((b) => b.textContent)).toEqual(['An (2 bài) · 7A', 'Bình (1 bài) · 7A', 'Chi (1 bài) · 7B']);

    const report = screen.getByTestId('criteria-report');
    const dataRow = within(report).getByRole('rowheader', { name: 'Dữ liệu' }).closest('tr')!;
    // bài nhóm 2 bạn: tính cho cả 2
    expect(within(dataRow).getAllByRole('cell').map((c) => c.textContent)).toEqual(['2', '0', '0']);

    await user.click(within(students).getByRole('button', { name: 'Xem hồ sơ An' }));
    const profile = screen.getByRole('region', { name: 'Hồ sơ của An' });
    expect(within(profile).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Phân loại rác bằng ảnh', 'Dạy máy nhận rác']);
    expect(within(profile).getByText('8,5/10')).toBeInTheDocument();
    expect(within(profile).getByText('Làm cùng: Bình')).toBeInTheDocument();
    expect(within(profile).getByText('Nhóm làm đều tay')).toBeInTheDocument();
    expect(within(profile).getByText('Hay nhầm nhựa')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Lớp'), '7B');
    expect(within(students).getAllByRole('button').map((b) => b.textContent)).toEqual(['Chi (1 bài)']);
    expect(screen.queryByRole('region', { name: 'Hồ sơ của An' })).toBeNull();
    expect(screen.getByText('Chưa có bài chấm theo mức nào.')).toBeInTheDocument();
  });

  test('xuất Excel: mỗi học sinh một dòng, mỗi bài tập một cột', async () => {
    const user = userEvent.setup();
    renderWithRepositories('/giao-vien?tab=ho-so', await seed());
    await user.click(await screen.findByRole('button', { name: 'Xuất Excel hồ sơ lớp (.xlsx)' }));
    await waitFor(() => expect(created).toHaveLength(1));
    const files = unzipSync(new Uint8Array(await created[0]!.arrayBuffer()));
    const sheet = new TextDecoder().decode(files['xl/worksheets/sheet1.xml']);
    const strings = new TextDecoder().decode(files['xl/sharedStrings.xml'] ?? new Uint8Array());
    const text = sheet + strings;
    for (const value of ['Phân loại rác bằng ảnh', 'Dạy máy nhận rác', '8,5/10', 'Hoàn thành tốt', 'chưa chấm']) expect(text).toContain(value);
  });
});
