import type { StoredSubmission } from '@/storage/repositories/submission-repository';
import type { Assignment } from '@/storage/schemas/assignment';
import { sampleAssignment } from '../../../tests/setup/sample-assignment';
import { buildPortfolios, classNames, criteriaReport, portfolioSheet, splitStudents, type PortfolioLabels } from './portfolio';

const levelAssignment: Assignment = {
  ...sampleAssignment,
  id: '1f2e3d4c-5b6a-4798-8a7b-6c5d4e3f2a1b',
  title: 'Dạy máy nhận rác',
  grading: 'levels',
  rubric: [
    { criterion: 'Dữ liệu', description: '', maxPoints: 3, levels: ['', '', ''] },
    { criterion: 'Trách nhiệm', description: '', maxPoints: 3, levels: ['', '', ''] },
  ],
};

let counter = 0;
function stored(
  assignment: Assignment,
  students: string,
  className: string,
  scores: readonly (number | null)[],
  extra: Partial<StoredSubmission['submission']> = {},
  submittedAt = '2026-11-25T10:00:00.000Z',
): StoredSubmission {
  counter += 1;
  return {
    id: `s${counter}`,
    assignmentId: assignment.id,
    studentKey: `${students}|${className}`,
    fileName: `${counter}.lups`,
    receivedAt: submittedAt,
    submission: {
      assignment,
      submitter: { students, className },
      answers: [],
      submittedAt,
      includesData: false,
      summary: { projectType: 'image', classes: [], table: null, latestRun: null },
      ...extra,
    },
    modelCard: null,
    grade: { scores, comment: scores.every((s) => s !== null) ? 'Nhận xét' : '' },
  };
}

describe('splitStudents', () => {
  test('tách bài nhóm theo dấu phẩy, chấm phẩy, xuống dòng, dấu &', () => {
    expect(splitStudents('Nguyễn An, Trần Bình; Lê Chi\nPhạm Dung & Võ Em')).toEqual(['Nguyễn An', 'Trần Bình', 'Lê Chi', 'Phạm Dung', 'Võ Em']);
  });

  test('bỏ tên trống, gộp khoảng trắng thừa', () => {
    expect(splitStudents('  An  ,, ')).toEqual(['An']);
  });
});

describe('buildPortfolios', () => {
  test('mỗi học sinh một hồ sơ qua nhiều bài tập; bài nhóm vào hồ sơ từng bạn', () => {
    const list = [
      stored(sampleAssignment, 'Bình', '7A', [4, 5], {}, '2026-11-20T10:00:00.000Z'),
      stored(levelAssignment, 'An, Bình', '7A', [3, 2], {}, '2026-12-01T10:00:00.000Z'),
      stored(sampleAssignment, 'an', '7A ', [2, null], {}, '2026-11-21T10:00:00.000Z'),
    ];
    const portfolios = buildPortfolios(list);
    expect(portfolios.map((p) => [p.name, p.className, p.entries.length])).toEqual([
      ['an', '7A', 2],
      ['Bình', '7A', 2],
    ]);
    const binh = portfolios[1]!;
    // xếp theo thời gian nộp
    expect(binh.entries.map((e) => e.title)).toEqual(['Phân loại rác bằng ảnh', 'Dạy máy nhận rác']);
    expect(binh.entries[0]?.result).toEqual({ kind: 'points', total: 9, max: 10 });
    expect(binh.entries[1]?.result).toEqual({
      kind: 'levels',
      overall: 3,
      criteria: [
        { criterion: 'Dữ liệu', level: 3 },
        { criterion: 'Trách nhiệm', level: 2 },
      ],
    });
    expect(binh.entries[1]?.groupMembers).toEqual(['An']);
    expect(portfolios[0]?.entries[0]?.result).toEqual({ kind: 'points', total: null, max: 10 });
  });

  test('cùng tên khác lớp là hai hồ sơ', () => {
    const portfolios = buildPortfolios([stored(sampleAssignment, 'An', '7A', [1, 1]), stored(sampleAssignment, 'An', '7B', [1, 1])]);
    expect(portfolios.map((p) => p.className)).toEqual(['7A', '7B']);
  });

  test('mang theo nhận xét, khai báo dùng AI và phản tư', () => {
    const reflection = { expected: 'a', actual: 'b', next: 'c' };
    const [p] = buildPortfolios([stored(sampleAssignment, 'An', '7A', [1, 1], { aiUse: { used: false, entries: [] }, reflection })]);
    expect(p?.entries[0]).toMatchObject({ comment: 'Nhận xét', aiUse: { used: false, entries: [] }, reflection });
  });
});

describe('classNames', () => {
  test('các lớp khác nhau, sắp theo tiếng Việt', () => {
    expect(classNames([stored(sampleAssignment, 'A', '7B', []), stored(sampleAssignment, 'B', '7A', []), stored(sampleAssignment, 'C', '7A', [])])).toEqual(['7A', '7B']);
  });
});

describe('criteriaReport', () => {
  test('đếm mức theo tiêu chí qua các bài chấm theo mức; bỏ bài điểm số và tiêu chí chưa chấm', () => {
    const other: Assignment = { ...levelAssignment, id: '9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d', rubric: [{ criterion: 'dữ liệu ', description: '', maxPoints: 3 }] };
    const report = criteriaReport([
      stored(levelAssignment, 'An', '7A', [3, 2]),
      stored(levelAssignment, 'Bình, Chi', '7A', [1, null]),
      stored(other, 'An', '7A', [3]),
      stored(sampleAssignment, 'An', '7A', [4, 5]),
    ]);
    expect(report).toEqual([
      // bài nhóm 2 bạn tính cho cả 2
      { criterion: 'Dữ liệu', counts: { 1: 2, 2: 0, 3: 2 } },
      { criterion: 'Trách nhiệm', counts: { 1: 0, 2: 1, 3: 0 } },
    ]);
  });
});

describe('portfolioSheet', () => {
  const labels: PortfolioLabels = {
    index: 'STT',
    name: 'Họ tên',
    className: 'Lớp',
    level: (level) => ['Chưa hoàn thành', 'Hoàn thành', 'Hoàn thành tốt'][level - 1] ?? '',
    notGraded: 'chưa chấm',
    notSubmitted: '',
    formatNumber: (value) => String(value),
  };

  test('mỗi học sinh một dòng, mỗi bài tập một cột theo thứ tự thời gian', () => {
    const list = [stored(sampleAssignment, 'An', '7A', [4, 5], {}, '2026-11-20T10:00:00.000Z'), stored(levelAssignment, 'An', '7A', [3, 3], {}, '2026-12-01T10:00:00.000Z'), stored(levelAssignment, 'Bình', '7A', [null, null], {}, '2026-12-01T11:00:00.000Z')];
    const sheet = portfolioSheet(buildPortfolios(list), 'Hồ sơ 7A', labels);
    expect(sheet.header).toEqual(['STT', 'Họ tên', 'Lớp', 'Phân loại rác bằng ảnh', 'Dạy máy nhận rác']);
    expect(sheet.rows).toEqual([
      [1, 'An', '7A', '9/10', 'Hoàn thành tốt'],
      [2, 'Bình', '7A', '', 'chưa chấm'],
    ]);
    expect(sheet.widths).toHaveLength(sheet.header.length);
  });
});
