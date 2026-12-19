import { decide, isSameSituation, logDecision, MAX_LOG, type AgentPolicy } from './agent';

const policy: AgentPolicy = { actions: ['Bật đèn xanh', '', 'Phát chuông'], threshold: 0.7 };

describe('decide', () => {
  test('lớp cao nhất đủ chắc: làm hành động của lớp đó', () => {
    expect(decide(policy, [0.8, 0.1, 0.1])).toEqual({ classIndex: 0, confidence: 0.8, reason: 'rule', action: 'Bật đèn xanh' });
  });

  test('dưới ngưỡng: giao cho người, không tự làm', () => {
    expect(decide(policy, [0.5, 0.2, 0.3])).toEqual({ classIndex: 0, confidence: 0.5, reason: 'unsure', action: null });
  });

  test('lớp không có hành động: không làm gì', () => {
    expect(decide(policy, [0.05, 0.9, 0.05])).toMatchObject({ reason: 'no-action', action: null });
  });

  test('đúng bằng ngưỡng thì được tự làm; chưa có xác suất thì chưa quyết định', () => {
    expect(decide(policy, [0.1, 0.2, 0.7])?.reason).toBe('rule');
    expect(decide(policy, [])).toBeNull();
  });
});

describe('nhật ký: chỉ ghi khi tình huống đổi', () => {
  test('cùng tình huống liên tiếp chỉ ghi một lần, đổi thì ghi tiếp', () => {
    const a = decide(policy, [0.8, 0.1, 0.1]);
    const b = decide(policy, [0.9, 0.05, 0.05]);
    const c = decide(policy, [0.1, 0.1, 0.8]);
    let log = logDecision([], a);
    log = logDecision(log, b);
    expect(log).toHaveLength(1);
    expect(isSameSituation(a, b)).toBe(true);
    log = logDecision(log, c);
    log = logDecision(log, null);
    expect(log.map((e) => e.id)).toEqual([1, 2]);
  });

  test('sửa hành động không phải tình huống mới; từ chắc sang chưa chắc thì là tình huống mới', () => {
    const typing = decide({ ...policy, actions: ['B', '', ''] }, [0.8, 0.1, 0.1]);
    const typed = decide({ ...policy, actions: ['Bật đèn', '', ''] }, [0.8, 0.1, 0.1]);
    expect(isSameSituation(typing, typed)).toBe(true);
    expect(isSameSituation(typed, decide(policy, [0.6, 0.2, 0.2]))).toBe(false);
  });

  test('giữ tối đa MAX_LOG dòng mới nhất', () => {
    let log = logDecision([], null);
    for (let i = 0; i < MAX_LOG + 5; i++) log = logDecision(log, decide(policy, i % 2 ? [0.9, 0.05, 0.05] : [0.05, 0.05, 0.9]));
    expect(log).toHaveLength(MAX_LOG);
    expect(log.at(-1)?.id).toBe(MAX_LOG + 5);
  });
});
