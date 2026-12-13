/**
 * Đóng gói các thư viện chạy mô hình (src/runtime/*.ts) thành MỖI thư viện MỘT tệp UMD không phụ thuộc gì,
 * rồi đưa vào ứng dụng dưới dạng chuỗi, ví dụ `import source from 'virtual:lup-runtime'`:
 *   - lup-runtime.js (window.LUP): văn bản, bảng số;
 *   - lup-vision.js (window.LUPVision): ảnh, kèm TensorFlow.js.
 * Ứng dụng chép chuỗi này vào gói mô hình (.zip); kiểm thử chạy thẳng chuỗi này để chắc bản phát hành đúng.
 * Dùng rolldown (trình đóng gói của Vite 8), cùng bí danh "@/" với ứng dụng.
 */
import { rolldown } from 'rolldown';
import type { Plugin } from 'vite';

export interface RuntimeBundle {
  /** Tên module ảo, ví dụ 'virtual:lup-runtime'. */
  readonly module: string;
  readonly entry: string;
  /** Tên biến toàn cục khi nạp bằng thẻ <script>, ví dụ 'LUP' → window.LUP. */
  readonly globalName: string;
}

/** Tiền tố quy ước của Rollup/Vite cho module ảo (ký tự NUL): các plugin khác bỏ qua. */
const VIRTUAL_PREFIX = String.fromCharCode(0);

export async function bundleRuntime(entry: string, srcDir: string, globalName: string): Promise<{ code: string; files: string[] }> {
  const bundle = await rolldown({
    input: entry,
    platform: 'browser',
    resolve: { alias: { '@': srcDir } },
    // TensorFlow.js đọc process.env.NODE_ENV: thay sẵn để tệp chạy được trong trình duyệt không có process.
    transform: { define: { 'process.env.NODE_ENV': '"production"' } },
    logLevel: 'warn',
  });
  try {
    const { output } = await bundle.generate({ format: 'umd', name: globalName, minify: true, exports: 'named' });
    const chunk = output[0];
    return { code: chunk.code, files: chunk.moduleIds.filter((id) => !id.startsWith(VIRTUAL_PREFIX)) };
  } finally {
    await bundle.close();
  }
}

export function runtimeBundlePlugin(bundles: readonly RuntimeBundle[], srcDir: string): Plugin {
  const byResolvedId = new Map(bundles.map((b) => [`${VIRTUAL_PREFIX}${b.module}`, b]));
  return {
    name: 'lup-runtime-bundle',
    resolveId: (id) => (bundles.some((b) => b.module === id) ? `${VIRTUAL_PREFIX}${id}` : null),
    async load(id) {
      const runtime = byResolvedId.get(id);
      if (!runtime) return null;
      const { code, files } = await bundleRuntime(runtime.entry, srcDir, runtime.globalName);
      // Sửa mã nguồn runtime khi đang chạy dev → đóng gói lại.
      files.forEach((file) => this.addWatchFile(file));
      return `export default ${JSON.stringify(code)};`;
    },
  };
}
