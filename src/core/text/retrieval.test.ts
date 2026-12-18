import { buildIndex, QUESTION_WORDS, rankMatches, reply, sharedTerms, unknownTerms, type QaPair } from './retrieval';

const PAIRS: QaPair[] = [
  { question: 'Mấy giờ vào lớp buổi sáng?', answer: '7 giờ.' },
  { question: 'Có được mang điện thoại vào lớp không?', answer: 'Được mang, tắt chuông.' },
  { question: 'Thư viện mở cửa lúc nào?', answer: 'Giờ ra chơi.' },
];
const index = buildIndex(PAIRS);

describe('chatbot truy xuất', () => {
  test('câu giống hệt một câu hỏi trong bộ: điểm 1 và trả đúng câu trả lời', () => {
    const r = reply(index, 'Thư viện mở cửa lúc nào?');
    expect(r.kind).toBe('answer');
    if (r.kind === 'answer') {
      expect(r.answer).toBe('Giờ ra chơi.');
      expect(r.match.score).toBeCloseTo(1, 10);
    }
  });

  test('hỏi cách khác vẫn tìm được câu gần nhất', () => {
    expect(rankMatches(index, 'mang điện thoại đi học được không')[0]?.index).toBe(1);
  });

  test('không chung từ nào thì nói chưa biết, không đoán bừa', () => {
    const r = reply(index, 'Bóng đá ai vô địch?');
    expect(r).toEqual({ kind: 'unknown', best: { index: 0, score: 0 } });
  });

  test('ngưỡng cao hơn thì khó trả lời hơn', () => {
    expect(reply(index, 'thư viện', 0.1).kind).toBe('answer');
    expect(reply(index, 'thư viện', 0.99).kind).toBe('unknown');
  });

  test('phần đóng góp của các từ chung cộng lại đúng bằng điểm cosin', () => {
    const query = 'điện thoại có được vào lớp không';
    const best = rankMatches(index, query)[0]!;
    const shared = sharedTerms(index, query, best.index);
    expect(shared.reduce((s, t) => s + t.contribution, 0)).toBeCloseTo(best.score, 10);
    expect(shared.map((s) => s.term)).toContain('điện thoại');
    expect(shared[0]!.contribution).toBeGreaterThanOrEqual(shared.at(-1)!.contribution);
  });

  test('từ lạ với bộ hỏi–đáp được liệt kê, mỗi từ một lần', () => {
    expect(unknownTerms(index, 'Căng tin căng tin mở lúc nào')).toEqual(['căng', 'tin']);
  });

  test('từ để hỏi: giữ lại thì câu khác chủ đề vẫn có điểm vì chung "có… không"; bỏ đi thì điểm về 0', () => {
    const query = 'Hôm nay trời có mưa không?';
    expect(rankMatches(index, query)[0]).toMatchObject({ index: 1 });
    expect(rankMatches(index, query)[0]!.score).toBeGreaterThan(0.2);
    const filtered = buildIndex(PAIRS, QUESTION_WORDS);
    expect(rankMatches(filtered, query)[0]!.score).toBe(0);
    expect(unknownTerms(filtered, query)).toEqual(['hôm', 'nay', 'trời', 'mưa']);
  });

  test('bộ rỗng: chưa biết', () => {
    expect(reply(buildIndex([]), 'gì cũng được')).toEqual({ kind: 'unknown', best: null });
  });
});
