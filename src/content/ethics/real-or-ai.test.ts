import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseRealOrAiManifest, REAL_OR_AI_CLUES, scoreGuesses } from './real-or-ai';

const dir = join(process.cwd(), 'public', 'datasets', 'real-or-ai');
const onDisk = () => JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Record<string, unknown> & { images: Record<string, unknown>[] };

describe('Bộ ảnh Thật hay AI tạo', () => {
  test('manifest hợp lệ: nửa thật nửa AI, giấy phép mở, mọi tệp là JPEG, ảnh nào cũng có lời giải thích', () => {
    const m = parseRealOrAiManifest(onDisk());
    expect(m.images).toHaveLength(10);
    expect(m.images.filter((im) => im.kind === 'ai')).toHaveLength(5);
    expect(new Set(m.images.map((im) => im.credit.license))).toEqual(new Set(['Public domain', 'CC0']));
    for (const im of m.images) {
      const bytes = readFileSync(join(dir, im.file));
      expect([bytes[0], bytes[1]]).toEqual([0xff, 0xd8]);
      expect(im.credit.source).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
    }
    expect(Object.keys(REAL_OR_AI_CLUES).sort()).toEqual(m.images.map((im) => im.id).sort());
  });

  test('từ chối manifest có giấy phép khác, đường dẫn lạ, ảnh trùng hoặc thiếu lời giải thích', () => {
    const base = onDisk();
    const withImage = (patch: Record<string, unknown>) => ({ ...base, images: [{ ...base.images[0], ...patch }, ...base.images.slice(1)] });
    const credit = base.images[0]!['credit'] as Record<string, unknown>;
    expect(() => parseRealOrAiManifest(withImage({ credit: { ...credit, license: 'CC BY-SA 4.0' } }))).toThrow();
    expect(() => parseRealOrAiManifest(withImage({ file: '../secret.jpg' }))).toThrow();
    expect(() => parseRealOrAiManifest(withImage({ credit: { ...credit, source: 'javascript:alert(1)' } }))).toThrow();
    expect(() => parseRealOrAiManifest(withImage({ id: 'unknown-image' }))).toThrow(/lời giải thích/);
    expect(() => parseRealOrAiManifest({ ...base, images: [base.images[0], base.images[0]] })).toThrow(/trùng/);
  });

  test('chấm điểm chỉ trên ảnh đã đoán', () => {
    const images = parseRealOrAiManifest(onDisk()).images;
    const [first, second] = images;
    const wrong = second!.kind === 'ai' ? 'real' : 'ai';
    expect(scoreGuesses(images, {})).toEqual({ correct: 0, answered: 0 });
    expect(scoreGuesses(images, { [first!.id]: first!.kind, [second!.id]: wrong })).toEqual({ correct: 1, answered: 2 });
  });
});
