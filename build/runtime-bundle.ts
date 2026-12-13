/**
 * Đóng gói thư viện lup-runtime.js (src/runtime/lup-runtime.ts) thành MỘT tệp UMD không phụ thuộc gì,
 * rồi đưa vào ứng dụng dưới dạng chuỗi: `import source from 'virtual:lup-runtime'`.
 * Ứng dụng chép chuỗi này vào gói mô hình (.zip); kiểm thử chạy thẳng chuỗi này để chắc bản phát hành đúng.
 * Dùng rolldown (trình đóng gói của Vite 8), cùng bí danh "@/" với ứng dụng.
 */
import { rolldown } from 'rolldown';
import type { Plugin } from 'vite';

export const RUNTIME_MODULE = 'virtual:lup-runtime';
const RESOLVED_ID = `\0${RUNTIME_MODULE}`;
/** Tên biến toàn cục khi nạp bằng thẻ <script> (window.LUP). */
const GLOBAL_NAME = 'LUP';

export async function bundleRuntime(entry: string, srcDir: string): Promise<{ code: string; files: string[] }> {
  const bundle = await rolldown({ input: entry, platform: 'browser', resolve: { alias: { '@': srcDir } }, logLevel: 'warn' });
  try {
    const { output } = await bundle.generate({ format: 'umd', name: GLOBAL_NAME, minify: true, exports: 'named' });
    const chunk = output[0];
    return { code: chunk.code, files: chunk.moduleIds.filter((id) => !id.startsWith('\0')) };
  } finally {
    await bundle.close();
  }
}

export function runtimeBundlePlugin(entry: string, srcDir: string): Plugin {
  return {
    name: 'lup-runtime-bundle',
    resolveId: (id) => (id === RUNTIME_MODULE ? RESOLVED_ID : null),
    async load(id) {
      if (id !== RESOLVED_ID) return null;
      const { code, files } = await bundleRuntime(entry, srcDir);
      // Sửa mã nguồn runtime khi đang chạy dev → đóng gói lại.
      files.forEach((file) => this.addWatchFile(file));
      return `export default ${JSON.stringify(code)};`;
    },
  };
}
