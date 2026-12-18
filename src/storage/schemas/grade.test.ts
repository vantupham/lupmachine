import { assignmentSchema, type RubricCriterion } from './assignment';
import { gradeSchema, gradingMode, LEVEL_COUNT, levelRubric, overallLevel, rubricForMode } from './grade';
import { sampleAssignment } from '../../../tests/setup/sample-assignment';

const rubric: RubricCriterion[] = [
  { criterion: 'Dữ liệu', description: '', maxPoints: LEVEL_COUNT },
  { criterion: 'Mô hình', description: '', maxPoints: LEVEL_COUNT },
  { criterion: 'Cải tiến', description: '', maxPoints: LEVEL_COUNT },
  { criterion: 'Trách nhiệm', description: '', maxPoints: LEVEL_COUNT },
];

describe('gradingMode', () => {
  test('bài tập cũ không có trường grading được chấm bằng điểm số', () => {
    expect(gradingMode(sampleAssignment)).toBe('points');
  });

  test('bài tập chấm theo mức', () => {
    expect(gradingMode({ ...sampleAssignment, grading: 'levels' })).toBe('levels');
  });
});

describe('assignmentSchema với chấm theo mức', () => {
  test('nhận mô tả cho đủ 3 mức của một tiêu chí', () => {
    const parsed = assignmentSchema.parse({
      ...sampleAssignment,
      grading: 'levels',
      rubric: [{ criterion: 'Dữ liệu', description: '', maxPoints: 3, levels: ['Thiếu mẫu', 'Đủ mẫu', 'Đủ và cân bằng'] }],
    });
    expect(parsed.rubric[0]?.levels).toEqual(['Thiếu mẫu', 'Đủ mẫu', 'Đủ và cân bằng']);
  });

  test('từ chối mô tả mức không đủ 3 mục', () => {
    const result = assignmentSchema.safeParse({
      ...sampleAssignment,
      grading: 'levels',
      rubric: [{ criterion: 'Dữ liệu', description: '', maxPoints: 3, levels: ['Thiếu mẫu'] }],
    });
    expect(result.success).toBe(false);
  });

  test('từ chối kiểu chấm lạ', () => {
    expect(assignmentSchema.safeParse({ ...sampleAssignment, grading: 'stars' }).success).toBe(false);
  });
});

describe('levelRubric', () => {
  test('đặt điểm tối đa mỗi tiêu chí bằng số mức', () => {
    const result = levelRubric([{ criterion: 'A', description: '', maxPoints: 10 }]);
    expect(result[0]?.maxPoints).toBe(LEVEL_COUNT);
  });

  test('thêm mô tả mức trống cho tiêu chí chưa có', () => {
    expect(levelRubric([{ criterion: 'A', description: '', maxPoints: 2 }])[0]?.levels).toEqual(['', '', '']);
  });
});

describe('rubricForMode', () => {
  const withLevels: RubricCriterion = { criterion: 'A', description: 'd', maxPoints: 3, levels: ['x', 'y', 'z'] };

  test('chấm điểm số thì bỏ mô tả mức, giữ điểm tối đa', () => {
    expect(rubricForMode([{ ...withLevels, maxPoints: 5 }], 'points')).toEqual([{ criterion: 'A', description: 'd', maxPoints: 5 }]);
  });

  test('chấm theo mức thì giữ mô tả mức đã có', () => {
    expect(rubricForMode([withLevels], 'levels')).toEqual([withLevels]);
  });
});

describe('gradeSchema theo mức', () => {
  test('chỉ nhận mức nguyên 1, 2, 3 hoặc chưa chấm', () => {
    const schema = gradeSchema(rubric, 'levels');
    expect(schema.safeParse({ scores: [1, 2, 3, null], comment: '' }).success).toBe(true);
    expect(schema.safeParse({ scores: [0, 2, 3, 3], comment: '' }).success).toBe(false);
    expect(schema.safeParse({ scores: [2.5, 2, 3, 3], comment: '' }).success).toBe(false);
  });

  test('chấm bằng điểm số vẫn nhận 0 và số lẻ', () => {
    expect(gradeSchema(rubric).safeParse({ scores: [0, 2.5, 3, 1], comment: '' }).success).toBe(true);
  });
});

describe('overallLevel', () => {
  test('chưa chấm đủ tiêu chí thì chưa có mức chung', () => {
    expect(overallLevel([3, 3, null, 3])).toBeNull();
  });

  test('một tiêu chí chưa hoàn thành thì mức chung là chưa hoàn thành', () => {
    expect(overallLevel([3, 3, 3, 1])).toBe(1);
  });

  test('từ một nửa số tiêu chí đạt mức tốt thì mức chung là hoàn thành tốt', () => {
    expect(overallLevel([3, 3, 2, 2])).toBe(3);
  });

  test('ít hơn một nửa mức tốt thì là hoàn thành', () => {
    expect(overallLevel([3, 2, 2, 2])).toBe(2);
  });

  test('không có tiêu chí nào thì chưa có mức chung', () => {
    expect(overallLevel([])).toBeNull();
  });
});
