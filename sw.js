// Generated at build time by build/service-worker.ts - do not edit by hand.
const CACHE = "lup-machine-fa3bb78c9184";
const PRECACHE = ["./","assets/ImageLecturePanel-BW125Ubb.js","assets/TabularLecturePanel-B0-2RvzD.js","assets/TextLecturePanel-B5XxueJV.js","assets/VectorLecturePanel-nTwybUls.js","assets/__vite-browser-external-NkSIBfMg.js","assets/_virtual_lup-runtime-DFNpbDU_.js","assets/blazeface-CX5MlLRZ.js","assets/browser_util-B_14DCr6.js","assets/build-package-Bn2_EKYg.js","assets/bundle-CZkD49h6.js","assets/can-tin-le0ofApy.js","assets/chu-de-DpdRzgss.js","assets/cover.browser-B2sr2nRv.js","assets/data-oFlJEsBD.js","assets/detector-data-DSain5hF.js","assets/detectors-HuL9u9pb.js","assets/dist-BYYtTvMg.js","assets/dist-BeWuE86V.js","assets/dist-CBA55mBU.js","assets/dist-CENXbvAA.js","assets/dist-CIzJoDd_.js","assets/dist-Ci4xHP0m.js","assets/dist-kMmp-EFb.js","assets/dist-srJK6CbD.js","assets/export-model-DN9dhWqQ.js","assets/export-video.browser-DAryowNw.js","assets/feature-extractor-BWkZP84W.js","assets/feature-extractor-Dd2Fh-H3.js","assets/feature-worker.browser-CqVsbKeK.js","assets/i18n-CnoGhU5X.js","assets/image-package-Bc74erKk.js","assets/index-BaNUUK6q.js","assets/index-uhzRRAak.css","assets/iris-BqSYaYjn.js","assets/logistic-regression-Bnwwf3zL.js","assets/lup-ui-NyhX4l9o.js","assets/lup-vision-KsiA1xSy.js","assets/metrics-jdL7npNL.js","assets/package-VQ3NewzZ.js","assets/penguins-_GrUvw_r.js","assets/pixelate-BEPhO27A.js","assets/qr-DB_TWDZw.js","assets/react-BYpMd_nO.js","assets/result-card.browser-CJoVRGmV.js","assets/rolldown-runtime-BWaJ3C7D.js","assets/rolldown-runtime-XKyaHtl9.js","assets/sample-packages-BscRcjp8.js","assets/seeded-rng-kt2wPiA3.js","assets/seedrandom-B5umGacX.js","assets/selu_util-Cqb922Ji.js","assets/shared-BGsef4HH.js","assets/shared-Dn3spVH2.js","assets/speech-worker.browser-CYhN0LeJ.js","assets/src-CKxDCa1J.js","assets/tabular-lecture-input-CvPUskBt.js","assets/thoi-tiet-DkSXJo77.js","assets/tin-nhan-_mHICpZL.js","assets/tm-image-model-CU7mwgtd.js","assets/trial-runs-CJNVpD0c.js","assets/umap-D-lT93nO.js","assets/useImageLecture-BPWRMrbL.js","assets/xlsx-CZ-z53KS.js","favicon.svg","google2af940904a377061.html","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","index.html","manifest.webmanifest","models/face-detection-short-1/group1-shard1of1.bin","models/face-detection-short-1/model.json","models/hand-landmark-lite-1/group1-shard1of1.bin","models/hand-landmark-lite-1/model.json","models/mobilenet-v2-035/group1-shard1of1.bin","models/mobilenet-v2-035/model.json","models/movenet-lightning-4/group1-shard1of2.bin","models/movenet-lightning-4/group1-shard2of2.bin","models/movenet-lightning-4/model.json","theme-init.js"];
const LARGE_CACHE = "lup-large-files";
const LARGE_FILES = new Set(["assets/_virtual_lup-vision-ClBtmH67.js","assets/ort-wasm-simd-threaded-qh98TCA_.wasm","tts/vi_VN-csa-voice-piper-v3-medium.int8-b863e103.onnx"].map((f) => new URL(f, self.registration.scope).href));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all([
          ...keys.filter((k) => k.startsWith("lup-machine-") && k !== CACHE).map((k) => caches.delete(k)),
          keys.includes(LARGE_CACHE) ? pruneLargeFiles() : null,
        ]),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    // Trang: ưu tiên bản mới từ mạng; mất mạng thì dùng bản đã lưu.
    event.respondWith(fetch(request).catch(() => caches.match(new URL('index.html', self.registration.scope).href)));
    return;
  }
  // Mã, mô hình, ảnh: tên tệp có mã băm nên bản trong cache luôn đúng → dùng cache trước.
  // ignoreVary: thẻ <script crossorigin> gửi kèm Origin, còn bản lưu (tải lúc cài) có "Vary: Origin" → nếu không bỏ qua sẽ không khớp.
  event.respondWith(caches.match(request, { ignoreVary: true }).then((hit) => hit || fetchAndMaybeStore(event)));
});

// Tệp lớn của bản cũ (giọng máy hoặc onnxruntime đã đổi tên) không còn dùng: xóa để trả lại dung lượng.
function pruneLargeFiles() {
  return caches.open(LARGE_CACHE).then((cache) =>
    cache.keys().then((requests) => Promise.all(requests.filter((r) => !LARGE_FILES.has(r.url)).map((r) => cache.delete(r)))),
  );
}

// Bộ ảnh mẫu, giọng máy: lấy từ mạng lần đầu rồi lưu lại → lần sau mất mạng vẫn dùng được.
const ON_DEMAND = new URL("datasets/", self.registration.scope).href;
function fetchAndMaybeStore(event) {
  const request = event.request;
  return fetch(request).then((response) => {
    const target = LARGE_FILES.has(request.url) ? LARGE_CACHE : request.url.startsWith(ON_DEMAND) ? CACHE : null;
    if (response.ok && target) {
      const copy = response.clone();
      // waitUntil: giữ service worker sống tới khi ghi xong vào cache.
      event.waitUntil(caches.open(target).then((cache) => cache.put(request, copy)));
    }
    return response;
  });
}
