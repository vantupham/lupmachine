/// <reference types="vite/client" />

/** Mã nguồn đã đóng gói (UMD) của src/runtime/lup-runtime.ts — xem build/runtime-bundle.ts. */
declare module 'virtual:lup-runtime' {
  const source: string;
  export default source;
}

/** Mã nguồn đã đóng gói (UMD) của src/runtime/lup-vision.ts (kèm TensorFlow.js) — xem build/runtime-bundle.ts. */
declare module 'virtual:lup-vision' {
  const source: string;
  export default source;
}
