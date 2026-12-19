/**
 * "Thật hay AI tạo?": bộ ảnh món ăn và cảnh quê Việt Nam trong public/datasets/real-or-ai
 * (dựng bằng scripts/build-real-or-ai.py). Nửa là ảnh chụp thật thuộc phạm vi công cộng hoặc CC0 trên
 * Wikimedia Commons, nửa là ảnh dự án tạo bằng ChatGPT và phát hành theo CC0.
 * Lời giải thích dưới đây viết sau khi xem từng ảnh: chỉ nêu dấu hiệu thật sự nhìn thấy.
 */
import { z } from 'zod';

export const REAL_OR_AI_DATASET = 'real-or-ai';

export const REAL_OR_AI_INTRO = {
  title: 'Thật hay AI tạo?',
  lead: 'Mười sáu tấm ảnh, nửa chụp thật, nửa do AI tạo. Em đoán từng tấm rồi xem dấu hiệu.',
} as const;

/** Dấu hiệu nhìn thấy trong từng ảnh (theo `id` trong manifest). */
export const REAL_OR_AI_CLUES: Readonly<Record<string, string>> = {
  'chung-a': 'Lá dong đã luộc ngả màu xám, lạt buộc chồng chéo và thắt nút, bánh gói tay nên méo, không vuông vức.',
  'pho-a': 'Rất khó nhận ra. Nhìn kỹ góc trái: ống đựng đũa trống không, gạch lát nền có hoa văn méo mó.',
  'lua-a': 'Lúa xanh đều một màu như tấm thảm. Núi đá, mây mù, đường đất, dây điện: đủ mọi thứ đã ghi trong lời yêu cầu.',
  'banhmi-a': 'Vỏ bánh nứt lởm chởm, chả cá có chỗ cháy sém, hành tây nhét lộn xộn, khăn giấy nhăn.',
  'trau-a': 'Trâu và cò đứng yên như tạo dáng, quay về phía máy. Ảnh quá gọn gàng, đúng y lời yêu cầu "trâu, có cò bên cạnh".',
  'comtam-a': 'Đĩa cơm đã ăn dở: nước sốt loang, hạt cơm vương, miếng sườn có chỗ cháy, góc trái ảnh bị lóa.',
  sen: 'Lá úa và lối gạch được thêm vào vì lời yêu cầu có ghi. Nhiều nụ sen giống hệt nhau, đứng thẳng như cắm.',
  'pho-b': 'Bát phở đủ thứ: bò viên, gân, giò, hành lộn xộn. Mép trái còn vệt đen của vật che ống kính.',
  'bacthang-a': 'Nắng chiếu xiên, chỗ sáng chỗ tối. Bậc ruộng to nhỏ không đều, có mảnh đồi trơ đất.',
  'chung-b': 'Lạt buộc phẳng đều như băng dính, không thấy nút thắt. Đào, quất bày đủ như ảnh quảng cáo Tết.',
  'banhmi-b': 'Vỏ bánh nứt thành từng mảng đều như vảy cá, các lát ớt giống hệt nhau.',
  'lua-b': 'Trời mù, núi đá vôi chìm trong mây, cột điện cao thế ở xa. Ruộng có chỗ cấy thưa, chỗ dày.',
  'comtam-b': 'Hạt cơm tấm tròn đều như hạt cườm. Trứng, dưa leo, cà chua, đồ chua: món nào cũng bày đủ, không hề xô lệch.',
  'trau-b': 'Trâu cúi xuống uống nước, có dây thừng xỏ mũi, ảnh hơi nhòe. Con cò đứng khuất sau đám cỏ.',
  'bacthang-b': 'Mạ cấy thẳng hàng tăm tắp, khóm nào cũng giống nhau, kể cả ở những thửa xa.',
  'trau-c': 'Đàn trâu ngâm mình chỉ thò đầu lên, sợi dây thừng chăng qua mặt nước, bèo mọc ven bờ.',
};

export const REAL_OR_AI_STEPS_TITLE = 'Khi gặp một tấm ảnh trên mạng';
export const REAL_OR_AI_STEPS: readonly string[] = [
  'Nhìn kỹ chỗ dễ sai: chữ, tay, mép đồ vật, bóng đổ, vật đặt có vững không.',
  'Hỏi ảnh từ đâu ra: ai chụp, đăng lần đầu ở đâu. Tìm ngược ảnh để xem nguồn gốc.',
  'Tìm ghi chú "ảnh do AI tạo" trong bài đăng hoặc trong thông tin của tệp ảnh. Dấu này dễ mất khi ảnh bị lưu lại hay chụp màn hình.',
  'Không chắc thì đừng chia sẻ như ảnh thật. Ngay cả máy phát hiện ảnh AI cũng có lúc sai.',
];

const httpsUrl = z.string().max(500).regex(/^https:\/\/\S+$/, 'Chỉ chấp nhận liên kết https');

const manifestSchema = z.object({
  id: z.literal(REAL_OR_AI_DATASET),
  version: z.literal(1),
  size: z.number().int().positive(),
  changes: z.string().max(200),
  images: z
    .array(
      z.object({
        id: z.string().regex(/^[a-z0-9-]{1,30}$/),
        // Chỉ "NN.jpg": không có ../, không đường dẫn tuyệt đối, không URL.
        file: z.string().regex(/^\d{2}\.jpg$/, 'Đường dẫn ảnh không hợp lệ'),
        kind: z.enum(['real', 'ai']),
        credit: z.object({
          author: z.string().trim().min(1).max(200),
          source: httpsUrl,
          sourceLabel: z.enum(['Wikimedia Commons', 'LUP Machine']),
          license: z.enum(['Public domain', 'CC0']),
          licenseUrl: httpsUrl,
        }),
      }),
    )
    .min(2)
    .max(30),
});

export type RealOrAiManifest = z.infer<typeof manifestSchema>;
export type RealOrAiImage = RealOrAiManifest['images'][number];
export type RealOrAiKind = RealOrAiImage['kind'];

/** Kiểm tra manifest: đúng cấu trúc, không trùng ảnh, ảnh nào cũng có lời giải thích. */
export function parseRealOrAiManifest(json: unknown): RealOrAiManifest {
  const manifest = manifestSchema.parse(json);
  const ids = new Set<string>();
  const files = new Set<string>();
  for (const image of manifest.images) {
    if (ids.has(image.id) || files.has(image.file)) throw new Error(`Ảnh ${image.id} bị trùng`);
    if (!REAL_OR_AI_CLUES[image.id]) throw new Error(`Ảnh ${image.id} chưa có lời giải thích`);
    ids.add(image.id);
    files.add(image.file);
  }
  return manifest;
}

/** Số câu đoán đúng trên các ảnh đã đoán. */
export function scoreGuesses(images: readonly RealOrAiImage[], guesses: Readonly<Record<string, RealOrAiKind>>): { readonly correct: number; readonly answered: number } {
  const answered = images.filter((image) => guesses[image.id] !== undefined);
  return { correct: answered.filter((image) => guesses[image.id] === image.kind).length, answered: answered.length };
}
