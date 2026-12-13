/**
 * Ráp "gói mô hình LUP" (.zip): lup-model.json, thư viện chạy, trang chạy độc lập, mã mẫu, README, thẻ mô hình.
 * Hàm thuần (không DOM): nhận nội dung lup-runtime.js từ nơi gọi để kiểm thử được.
 */
import { writeZip } from '@/core/project-file/zip';
import { fileSlug } from '@/core/file-name';
import type { ModelCardFields } from '@/storage/schemas/model-card';
import type { ModelFile } from '../schema';
import { isTreeFile, treeToCode } from '../tree-code';
import { hardwareFiles } from '../hardware/hardware-examples';
import { modelCardMarkdown, readmeMarkdown } from './readme';
import standaloneHtml from './standalone.html?raw';
import standaloneAudioHtml from './standalone-audio.html?raw';
import standalonePoseHtml from './standalone-pose.html?raw';
import predictPy from './predict.py?raw';
import predictJs from './predict-example.js?raw';

export interface PackageInput {
  readonly file: ModelFile;
  /** Mã nguồn đã đóng gói của lup-runtime.js. */
  readonly runtime: string;
  readonly modelCard: ModelCardFields | null;
  /** Chỉ gói tư thế: lup-vision.js (kèm TF.js) và detector-data.js (mô hình nhận dạng khớp). */
  readonly pose?: { readonly vision: string; readonly detectorData: string };
}

const NOTICE = [
  'Gói mô hình này được tạo bằng LUP Machine — https://github.com/vantupham/lupmachine',
  '',
  'lup-runtime.js, index.html và examples/: giấy phép MIT, bản quyền (c) các tác giả LUP Machine.',
  'lup-runtime.js có kèm thư viện Zod (https://zod.dev), giấy phép MIT, bản quyền (c) Colin McDonnell.',
  '',
  'Mô hình (lup-model.json, model-data.js) và thẻ mô hình thuộc về người đã huấn luyện mô hình.',
  '',
].join('\n');

const POSE_NOTICE = [
  '',
  'lup-vision.js có kèm TensorFlow.js (https://github.com/tensorflow/tfjs), giấy phép Apache-2.0, bản quyền (c) Google LLC.',
  'detector-data.js chứa mô hình nhận dạng khớp, giấy phép Apache-2.0, bản quyền (c) Google LLC:',
  '  cơ thể: MoveNet SinglePose Lightning v4 (https://www.kaggle.com/models/google/movenet)',
  '  bàn tay: MediaPipe Hand Landmark lite (https://github.com/google-ai-edge/mediapipe)',
  'Toàn văn giấy phép Apache-2.0: https://www.apache.org/licenses/LICENSE-2.0',
  '',
].join('\n');

function indexHtml(file: ModelFile): string {
  if (file.kind === 'audio') return standaloneAudioHtml;
  if (file.kind === 'pose') return standalonePoseHtml;
  return standaloneHtml;
}

const encoder = new TextEncoder();

/** Danh sách tệp (đường dẫn → nội dung chữ) — tách riêng để kiểm thử dễ đọc. */
export function packageFiles(input: PackageInput): Record<string, string> {
  const { file, runtime, modelCard, pose } = input;
  if ((file.kind === 'pose') !== (pose !== undefined)) throw new Error('Gói tư thế cần lup-vision.js và detector-data.js (và chỉ gói tư thế)');
  const json = JSON.stringify(file);
  const files: Record<string, string> = {
    'README.md': readmeMarkdown(file, modelCard),
    'NOTICE.txt': pose ? NOTICE + POSE_NOTICE : NOTICE,
    'index.html': indexHtml(file),
    'lup-model.json': `${JSON.stringify(file, null, 1)}\n`,
    // JSON cũng là JavaScript hợp lệ: trang mở bằng file:// đọc mô hình qua thẻ <script> (fetch bị chặn).
    'model-data.js': `// Mô hình "${fileSlug(file.project)}" — cùng nội dung với lup-model.json\nvar LUP_MODEL = ${json};\n`,
    'lup-runtime.js': runtime,
  };
  Object.assign(files, hardwareFiles({ project: file.project, classNames: file.classNames, classSlugs: file.classSlugs }));
  if (pose) {
    files['lup-vision.js'] = pose.vision;
    files['detector-data.js'] = pose.detectorData;
  }
  if (file.kind === 'text' || file.kind === 'tabular') {
    files['examples/predict.js'] = predictJs;
    files['examples/predict.py'] = predictPy;
  }
  if (file.kind === 'tabular' && isTreeFile(file)) {
    files['examples/tree.js'] = `${treeToCode(file, 'js')}\nmodule.exports = { du_doan };\n`;
    files['examples/tree.py'] = treeToCode(file, 'python');
  }
  if (modelCard) files['model-card.md'] = modelCardMarkdown(file.project, modelCard);
  return files;
}

export function buildModelPackage(input: PackageInput): Uint8Array {
  const files = packageFiles(input);
  return writeZip(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, encoder.encode(text)])));
}
