/**
 * "Thật hay AI tạo?": bộ ảnh trong public/datasets/real-or-ai (dựng bằng scripts/build-real-or-ai.py),
 * nửa là ảnh chụp thật, nửa là ảnh do AI tạo, đều thuộc phạm vi công cộng hoặc CC0 trên Wikimedia Commons.
 * Lời giải thích dưới đây viết sau khi xem từng ảnh: chỉ nêu dấu hiệu thật sự nhìn thấy.
 */
import { z } from 'zod';

export const REAL_OR_AI_DATASET = 'real-or-ai';

export const REAL_OR_AI_INTRO = {
  title: 'Thật hay AI tạo?',
  lead: 'Mười tấm ảnh, nửa chụp thật, nửa do AI tạo. Em đoán từng tấm rồi xem dấu hiệu.',
  disclaimer: 'Mọi ảnh đều không có người. Ảnh thật và ảnh AI đều lấy từ Wikimedia Commons, ghi rõ nguồn dưới mỗi ảnh.',
} as const;

/** Dấu hiệu nhìn thấy trong từng ảnh (theo `id` trong manifest). */
export const REAL_OR_AI_CLUES: Readonly<Record<string, string>> = {
  'hedgehog-a': 'Gai và lông mặt hòa vào nhau mềm mượt, ánh sáng và hậu cảnh mờ đẹp như ảnh quảng cáo. Nhím thật có gai cứng, tách rời từng chiếc.',
  huts: 'Sơn bong tróc, rong biển và vết chân trên cát: những chi tiết lộn xộn của bãi biển Muizenberg (Nam Phi) mà AI hay làm quá sạch.',
  'soup-a': 'Bát đặt lệch trên mặt bếp, vành bát không đều, bánh như tan vào nước. Đồ vật đặt "không vững" là dấu hiệu hay gặp.',
  'apple-a': 'Quả to nhỏ khác nhau, có vết đốm, sợi mây đan có chỗ lỗi. Đồ thật thường không hoàn hảo.',
  plate: 'Món ăn bóng loáng, rau rắc khắp nơi, chai phía sau chỉ là mảng màu không có nhãn.',
  'hedgehog-b': 'Từng ngọn cỏ sắc nét, gai nhím tách rời, có cỏ khô dính vào người nhím.',
  'apple-b': 'Gần như không có dấu hiệu nào: quả táo quá đẹp, ánh sáng như trong phòng chụp. Nhiều ảnh AI không thể nhận ra bằng mắt.',
  'soup-b': 'Món suiton của Nhật: nấm, củ, bánh có hình dạng không đều, hoa văn trên viền bát liền mạch.',
  leek: 'Rễ trông như búi chỉ, không dính chút đất nào; lá chuyển màu mượt như tranh vẽ.',
  'soup-c': 'Canh bánh gạo của Hàn Quốc: rong biển, trứng thái sợi, ớt to nhỏ lộn xộn như ở bàn ăn thật.',
};

export const REAL_OR_AI_STEPS_TITLE = 'Khi gặp một tấm ảnh trên mạng';
export const REAL_OR_AI_STEPS: readonly string[] = [
  'Nhìn kỹ chỗ dễ sai: chữ, tay, mép đồ vật, bóng đổ, vật đặt có vững không.',
  'Hỏi ảnh từ đâu ra: ai chụp, đăng lần đầu ở đâu. Tìm ngược ảnh để xem nguồn gốc.',
  'Tìm ghi chú "ảnh do AI tạo" trong bài đăng hoặc trong thông tin của tệp ảnh.',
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
