/**
 * Gói mô hình ẢNH (.zip): thư mục tfjs/ kiểu Teachable Machine, mã mẫu dùng thư viện TM và ml5.js,
 * hướng dẫn đưa lên GitHub Pages để dùng với Scratch, README, thẻ mô hình. Không bao giờ chứa ảnh gốc.
 */
import { classSlugs } from '../class-slug';
import { hardwareFiles } from '../hardware/hardware-examples';
import { writeZip } from '@/core/project-file/zip';
import type { ModelCardFields } from '@/storage/schemas/model-card';
import { modelCardMarkdown, modelCardSection } from '../package/readme';
import type { TmImageFiles } from './tm-image-model';
import { imageModelDataJs } from './model-data';
import standaloneHtml from './templates/standalone-image.html?raw';
import teachableMachineHtml from './templates/teachable-machine.html?raw';
import ml5Html from './templates/ml5-p5.html?raw';

export interface ImagePackageInput {
  readonly tm: TmImageFiles;
  /** Mã nguồn đã đóng gói của lup-vision.js (kèm TensorFlow.js). */
  readonly vision: string;
  readonly project: string;
  readonly classNames: readonly string[];
  readonly appVersion: string;
  readonly createdAt: string;
  readonly metrics: { readonly train: number | null; readonly test: number | null };
  readonly modelCard: ModelCardFields | null;
}

const NOTICE = [
  'Gói mô hình này được tạo bằng LUP Machine — https://github.com/vantupham/lupmachine',
  '',
  'index.html, lup-vision.js, examples/ và các hướng dẫn: giấy phép MIT, bản quyền (c) các tác giả LUP Machine.',
  '',
  'lup-vision.js có kèm TensorFlow.js (https://github.com/tensorflow/tfjs), giấy phép Apache License 2.0,',
  'bản quyền (c) Google LLC.',
  '',
  'tfjs/weights.bin chứa trọng số MobileNetV2 (alpha 0.35, 224) của Keras Applications, huấn luyện trên ImageNet,',
  'giấy phép Apache License 2.0 (https://www.apache.org/licenses/LICENSE-2.0), bản chuyển sang TensorFlow.js của Google Teachable Machine.',
  'Sandler, M. et al. (2018). MobileNetV2: Inverted Residuals and Linear Bottlenecks. CVPR.',
  '',
  'Tầng phân loại cuối (dense_1) và thẻ mô hình thuộc về người đã huấn luyện mô hình.',
  '',
].join('\n');

const GITHUB_PAGES_GUIDE = [
  '# Đưa mô hình lên mạng bằng GitHub Pages (miễn phí)',
  '',
  'Sau khi làm xong, mô hình có một đường link dạng `https://ten-tai-khoan.github.io/ten-kho/`.',
  'Dán link này vào Scratch (phần mở rộng TM2Scratch), ml5.js, hoặc trang web của em.',
  '',
  '> **Trước khi làm:** kho (repository) công khai thì **ai cũng tải được mô hình**. Mô hình không chứa ảnh gốc,',
  '> nhưng tên các lớp và thẻ mô hình thì ai cũng đọc được. Hỏi thầy cô nếu mô hình liên quan đến khuôn mặt hay thông tin cá nhân.',
  '',
  '## 1. Tạo kho chứa mô hình',
  '',
  '1. Đăng nhập <https://github.com> (chưa có tài khoản thì đăng ký, cần email).',
  '2. Bấm **New repository**. Đặt tên không dấu, ví dụ `mo-hinh-meo-cho`. Chọn **Public** rồi bấm **Create repository**.',
  '',
  '## 2. Tải 3 tệp mô hình lên',
  '',
  '1. Trong kho vừa tạo, bấm **uploading an existing file** (hoặc **Add file → Upload files**).',
  '2. Kéo thả **3 tệp trong thư mục `tfjs/`**: `model.json`, `weights.bin`, `metadata.json`. Kéo các tệp, không kéo cả thư mục.',
  '3. Bấm **Commit changes**.',
  '',
  '## 3. Bật GitHub Pages',
  '',
  '1. Vào **Settings → Pages**.',
  '2. Ở **Source** chọn **Deploy from a branch**; ở **Branch** chọn `main` và thư mục `/ (root)`, bấm **Save**.',
  '3. Chờ 1–2 phút rồi tải lại trang Settings → Pages: link của em hiện ở đầu trang.',
  '',
  '## 4. Kiểm tra link',
  '',
  'Mở `https://ten-tai-khoan.github.io/ten-kho/metadata.json` trong trình duyệt: phải thấy tên các lớp của em.',
  'Link mô hình là phần **trước** `metadata.json`, **có dấu `/` ở cuối**.',
  '',
  '## 5. Dùng link',
  '',
  '- **Scratch (TM2Scratch):** mở bản Scratch có phần mở rộng TM2Scratch (ví dụ <https://stretch3.github.io/> hoặc Xcratch),',
  '  thêm phần mở rộng **TM2Scratch**, dùng khối đặt link mô hình phân loại ảnh (image classification model URL) và dán link (có `/` ở cuối).',
  '- **PictoBlox, OhStem…:** nếu nền tảng cho dán link mô hình Teachable Machine, dán link này. LUP Machine chưa kiểm chứng trên các nền tảng này.',
  '- **ml5.js / thư viện Teachable Machine:** trong `examples/`, thay `MODEL_URL` bằng link của em.',
  '',
  '## Muốn cập nhật mô hình?',
  '',
  'Huấn luyện lại trong LUP Machine, tải gói mới, rồi tải 3 tệp mới lên đè các tệp cũ trong kho. Link giữ nguyên.',
  '',
].join('\n');

function percent(v: number | null): string {
  return v === null ? '—' : `${Math.round(v * 100)} %`;
}

export function imageReadme(input: ImagePackageInput): string {
  const { project, classNames, metrics, modelCard } = input;
  return [
    `# ${project} — mô hình ảnh xuất từ LUP Machine`,
    '',
    `- **Bài toán:** phân loại ảnh vào ${classNames.length} lớp: ${classNames.join(', ')}`,
    '- **Mô hình:** MobileNetV2 (α = 0,35, ảnh 224 × 224) biến ảnh thành 1.280 con số, rồi một tầng Dense + softmax do em huấn luyện chọn lớp.',
    `- **Kết quả lúc xuất:** độ chính xác ${percent(metrics.train)} trên tập Huấn luyện, ${percent(metrics.test)} trên tập Kiểm tra.`,
    `- **Xuất lúc:** ${input.createdAt} từ LUP Machine ${input.appVersion}`,
    '',
    '## Các tệp trong gói',
    '',
    '| Tệp | Dùng để |',
    '|---|---|',
    '| `index.html` | Bấm đúp để thử mô hình bằng camera hoặc ảnh có sẵn (không cần mạng) |',
    '| `lup-vision.js`, `model-data.js` | Thư viện chạy mô hình (kèm TensorFlow.js) và mô hình viết thành tệp JavaScript, để `index.html` mở được trực tiếp |',
    '| `tfjs/model.json`, `tfjs/weights.bin` | Mô hình TensorFlow.js, cùng khuôn với Teachable Machine |',
    '| `tfjs/metadata.json` | Tên các lớp (theo đúng thứ tự đầu ra của mô hình) |',
    '| `examples/teachable-machine.html` | Thử mô hình với camera bằng thư viện `@teachablemachine/image` |',
    '| `examples/ml5-p5.html` | Thử mô hình với camera bằng ml5.js và p5.js |',
    '| `HUONG-DAN-GITHUB-PAGES.md` | Đưa mô hình lên mạng để dùng với Scratch (TM2Scratch) |',
    '| `HUONG-DAN-MACH.md`, `examples/` (micro:bit, Yolo:Bit, Arduino) | Gửi kết quả tới mạch qua cáp USB (nút "Kết nối mạch" trong `index.html`) |',
    '',
    '## Thử ngay trên máy',
    '',
    'Giải nén gói rồi **bấm đúp `index.html`**: bật camera hoặc chọn một ảnh. Trang dùng đúng mô hình và cách xử lý ảnh của LUP Machine, không cần mạng. (Ảnh lưu trong LUP Machine được nén JPEG nên phần trăm với ảnh camera trực tiếp có thể lệch rất ít.)',
    '',
    'Hai trang trong `examples/` dùng thư viện khác (tải từ Internet) và cần một máy chủ web nhỏ, vì trình duyệt không cho trang mở bằng cách bấm đúp đọc tệp mô hình bên cạnh:',
    '',
    '1. Giải nén gói, mở cửa sổ lệnh (Terminal) **trong thư mục vừa giải nén**.',
    '2. Chạy `python -m http.server 8000` (hoặc `npx serve`).',
    '3. Mở <http://localhost:8000/examples/teachable-machine.html>, bấm **Bật camera** và cho phép dùng camera.',
    '',
    '## Dùng trong trang web của em',
    '',
    '```js',
    "const model = await tmImage.load('tfjs/model.json', 'tfjs/metadata.json');",
    'const ketQua = await model.predict(anhHoacCanvas); // [{ className, probability }, …]',
    '```',
    '',
    'Mô hình nhận ảnh **224 × 224**, giá trị điểm ảnh đổi về khoảng −1 … 1. Ảnh không vuông nên được **cắt lấy phần vuông ở giữa** trước,',
    'giống LUP Machine. Thư viện Teachable Machine và ml5.js chia cho 127 thay vì 127,5 nên phần trăm có thể lệch rất ít so với LUP Machine.',
    '',
    ...modelCardSection(modelCard),
    '',
    '## Giới hạn',
    '',
    '- Mô hình chỉ biết các lớp em đã dạy. Ảnh không thuộc lớp nào vẫn bị xếp vào một lớp, thường với phần trăm thấp hơn.',
    '- Ánh sáng, góc chụp, phông nền khác lúc thu thập có thể làm mô hình đoán sai.',
    '',
    '**Quyền riêng tư:** gói **không chứa ảnh gốc** nào, chỉ chứa các con số của mô hình và tên các lớp.',
    '',
  ].join('\n');
}

export function imagePackageFiles(input: ImagePackageInput): Record<string, string | Uint8Array> {
  const files: Record<string, string | Uint8Array> = {
    'index.html': standaloneHtml,
    'lup-vision.js': input.vision,
    'model-data.js': imageModelDataJs(input.tm, input.project),
    'README.md': imageReadme(input),
    'NOTICE.txt': NOTICE,
    'HUONG-DAN-GITHUB-PAGES.md': GITHUB_PAGES_GUIDE,
    'tfjs/model.json': input.tm['model.json'],
    'tfjs/weights.bin': input.tm['weights.bin'],
    'tfjs/metadata.json': input.tm['metadata.json'],
    'examples/teachable-machine.html': teachableMachineHtml,
    'examples/ml5-p5.html': ml5Html,
  };
  Object.assign(files, hardwareFiles({ project: input.project, classNames: input.classNames, classSlugs: classSlugs(input.classNames) }));
  if (input.modelCard) files['model-card.md'] = modelCardMarkdown(input.project, input.modelCard);
  return files;
}

const encoder = new TextEncoder();

export function buildImagePackage(input: ImagePackageInput): Uint8Array {
  const files = imagePackageFiles(input);
  return writeZip(Object.fromEntries(Object.entries(files).map(([name, content]) => [name, typeof content === 'string' ? encoder.encode(content) : content])));
}
