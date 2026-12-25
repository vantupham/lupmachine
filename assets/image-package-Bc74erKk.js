import{g as e,l as t,p as n,r}from"./index-BaNUUK6q.js";import{n as i,r as a,t as o}from"./lup-ui-NyhX4l9o.js";var s=`<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mô hình ảnh LUP Machine</title>
<link rel="stylesheet" href="lup-ui.css">
</head>
<body>
<header class="lup-top">
  <div class="lup-brand"><span class="lup-logo">LUP<b>·</b>Machine</span><span class="lup-chip">Mô hình ảnh</span></div>
  <button type="button" class="lup-btn-ghost" id="present">Trình chiếu</button>
</header>
<main class="lup-main">
  <div class="lup-intro">
    <h1 id="title">Mô hình ảnh LUP Machine</h1>
    <p class="lup-muted" id="subtitle">Đang tải mô hình…</p>
  </div>
  <div class="lup-grid">
    <section class="lup-panel" aria-labelledby="try-title">
      <h2 class="lup-label" id="try-title">Thử mô hình</h2>
      <div class="lup-actions">
        <button type="button" id="camera" disabled>Bật camera</button>
        <label class="file">Chọn ảnh<input type="file" id="file" accept="image/*" disabled></label>
      </div>
      <div class="view" id="view"></div>
    </section>
    <div class="lup-side">
      <section class="lup-panel lup-result-panel" aria-live="polite" aria-labelledby="result-title">
        <h2 class="lup-label" id="result-title">Kết quả</h2>
        <p class="lup-result is-muted" id="result">Bật camera hoặc chọn một ảnh.</p>
        <div class="lup-bars" id="bars"></div>
      </section>
      <section class="lup-panel lup-serial" id="serial" aria-label="Gửi kết quả tới mạch"><p class="lup-muted">Đang chuẩn bị…</p></section>
    </div>
  </div>
</main>
<footer class="lup-foot">
  <p>Trang này chạy hoàn toàn trên máy của em: ảnh và camera không gửi đi đâu, không cần mạng. Xem README.md để dùng mô hình ở nơi khác.</p>
  <p>Tạo bằng LUP Machine</p>
</footer>
<!-- Nạp bằng thẻ script thường (không dùng fetch) để mở được bằng cách bấm đúp vào tệp. -->
<script src="lup-vision.js"><\/script>
<script src="model-data.js"><\/script>
<script>
(function () {
  'use strict';
  // Gửi kết quả tới micro:bit, Yolo:Bit, Arduino qua Web Serial (chỉ khi đã bấm "Kết nối mạch").
  var serial = { send: function () {} };
  var view = document.getElementById('view');
  var cameraButton = document.getElementById('camera');
  var fileInput = document.getElementById('file');
  var model = null;
  var stream = null;
  var result = null;

  function el(tag, text) {
    var node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function messageOf(error) { return error && error.message ? error.message : String(error); }
  function showError(message) {
    if (result) { result.showMessage(message, 'error'); return; }
    var p = document.getElementById('result');
    p.className = 'lup-result is-error';
    p.textContent = message;
  }

  function show(prediction) {
    serial.send(prediction);
    result.showClass({ label: prediction.label, index: prediction.index, scores: prediction.probabilities });
  }

  // Mỗi lần bật / tắt camera tăng số phiên: kết quả getUserMedia hay vòng dự đoán của phiên cũ tự dừng
  // (bấm liên tục hay chọn ảnh lúc camera đang mở cũng không để lại camera chạy ngầm).
  var session = 0;

  function stopCamera() {
    session += 1;
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    stream = null;
    cameraButton.disabled = model === null;
    cameraButton.textContent = 'Bật camera';
  }

  function predictLoop(video, id) {
    if (id !== session) return;
    try {
      if (video.videoWidth > 0) show(model.predict(video, { mirror: true }));
    } catch (error) {
      showError('Không dự đoán được: ' + messageOf(error));
    }
    setTimeout(function () { predictLoop(video, id); }, 150);
  }

  function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { showError('Trình duyệt này không cho dùng camera.'); return; }
    stopCamera();
    var id = session;
    cameraButton.disabled = true;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }).then(function (s) {
      if (id !== session) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = s;
      var video = el('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = s;
      view.replaceChildren(video);
      return video.play().then(function () {
        if (id !== session) return;
        cameraButton.disabled = false;
        cameraButton.textContent = 'Tắt camera';
        predictLoop(video, id);
      });
    }).catch(function (error) {
      if (id !== session) return;
      stopCamera();
      showError('Không bật được camera: ' + messageOf(error) + '. Hãy cho phép trang dùng camera.');
    });
  }

  cameraButton.addEventListener('click', function () {
    if (stream) stopCamera(); else startCamera();
  });

  fileInput.addEventListener('change', function () {
    var file = fileInput.files && fileInput.files[0];
    if (!file) return;
    stopCamera();
    var img = el('img');
    img.alt = 'Ảnh đã chọn';
    var url = URL.createObjectURL(file);
    img.onload = function () {
      try { show(model.predict(img)); } catch (error) { showError('Không dự đoán được: ' + messageOf(error)); }
      URL.revokeObjectURL(url);
    };
    img.onerror = function () { URL.revokeObjectURL(url); showError('Không đọc được ảnh này.'); };
    img.src = url;
    view.replaceChildren(img);
  });

  if (typeof LUPVision === 'undefined' || typeof LUP_IMAGE_MODEL === 'undefined') {
    showError('Thiếu tệp lup-vision.js hoặc model-data.js: hãy giải nén cả gói rồi mở index.html trong thư mục đó.');
    return;
  }
  document.getElementById('title').textContent = LUP_IMAGE_MODEL.project;
  document.title = LUP_IMAGE_MODEL.project + ' — mô hình LUP Machine';
  result = LUPVision.resultView(document.getElementById('result'), document.getElementById('bars'));
  LUPVision.presentButton(document.getElementById('present'));
  LUPVision.loadImageModel(LUP_IMAGE_MODEL).then(function (loaded) {
    model = loaded;
    serial = LUPVision.serialPanel(document.getElementById('serial'), { slugs: model.slugs });
    document.getElementById('subtitle').textContent = 'Phân loại ảnh: ' + model.labels.join(' · ');
    cameraButton.disabled = false;
    fileInput.disabled = false;
  }).catch(function (error) {
    document.getElementById('subtitle').textContent = '';
    showError('Không mở được mô hình: ' + messageOf(error));
  });
})();
<\/script>
</body>
</html>
`,c=`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Thử mô hình ảnh bằng thư viện Teachable Machine</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 40rem; margin: 2rem auto; padding: 0 1rem; line-height: 1.5; }
    #ket-qua div { display: flex; gap: .5rem; align-items: center; margin: .25rem 0; }
    #ket-qua span { min-width: 8rem; }
    #ket-qua meter { flex: 1; }
    .loi { color: #b00020; }
  </style>
</head>
<body>
  <h1>Thử mô hình ảnh</h1>
  <p>Trang này dùng thư viện <code>@teachablemachine/image</code> (tải từ Internet) để chạy mô hình trong thư mục <code>tfjs/</code>.
     Cần mở qua máy chủ web (xem README.md), không mở trực tiếp bằng cách bấm đúp.</p>
  <button type="button" id="bat-dau">Bật camera</button>
  <div id="camera"></div>
  <div id="ket-qua" aria-live="polite"></div>

  <script src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@1.3.1/dist/tf.min.js"><\/script>
  <script src="https://cdn.jsdelivr.net/npm/@teachablemachine/image@0.8.5/dist/teachablemachine-image.min.js"><\/script>
  <script>
    // Đường dẫn tới thư mục mô hình. Nếu đã đưa lên GitHub Pages, thay bằng link của em, ví dụ
    // "https://ten-tai-khoan.github.io/ten-kho/" (nhớ dấu "/" ở cuối).
    const MODEL_URL = '../tfjs/';
    const output = document.getElementById('ket-qua');

    function showError(message) {
      const p = document.createElement('p');
      p.className = 'loi';
      p.textContent = message;
      output.replaceChildren(p);
    }

    function render(predictions) {
      output.replaceChildren(...predictions.map(function (p) {
        const row = document.createElement('div');
        const name = document.createElement('span');
        name.textContent = p.className + ': ' + Math.round(p.probability * 100) + ' %';
        const bar = document.createElement('meter');
        bar.min = 0; bar.max = 1; bar.value = p.probability;
        row.append(name, bar);
        return row;
      }));
    }

    async function start() {
      document.getElementById('bat-dau').disabled = true;
      try {
        const model = await tmImage.load(MODEL_URL + 'model.json', MODEL_URL + 'metadata.json');
        const webcam = new tmImage.Webcam(224, 224, true); // true = lật ngang như gương
        await webcam.setup();
        await webcam.play();
        document.getElementById('camera').append(webcam.canvas);
        async function loop() {
          webcam.update();
          render(await model.predict(webcam.canvas));
          requestAnimationFrame(loop);
        }
        loop();
      } catch (error) {
        showError('Không chạy được: ' + (error && error.message ? error.message : error) + '. Kiểm tra đã mở trang qua máy chủ web và cho phép dùng camera chưa.');
        document.getElementById('bat-dau').disabled = false;
      }
    }

    document.getElementById('bat-dau').addEventListener('click', start);
  <\/script>
</body>
</html>
`,l=`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Thử mô hình ảnh bằng ml5.js và p5.js</title>
  <script src="https://cdn.jsdelivr.net/npm/p5@1.9.4/lib/p5.min.js"><\/script>
  <script src="https://unpkg.com/ml5@0.12.2/dist/ml5.min.js"><\/script>
</head>
<body>
  <main></main>
  <script>
    // Đường dẫn tới model.json. Nếu đã đưa lên GitHub Pages, thay bằng link của em,
    // ví dụ "https://ten-tai-khoan.github.io/ten-kho/model.json".
    // ml5 tự đọc tên các lớp trong metadata.json nằm cùng thư mục.
    const MODEL_URL = '../tfjs/model.json';

    let classifier;
    let video;
    let label = 'Đang tải mô hình…';

    function preload() {
      classifier = ml5.imageClassifier(MODEL_URL);
    }

    function setup() {
      createCanvas(320, 280);
      video = createCapture(VIDEO);
      video.size(320, 240);
      video.hide();
      classifyVideo();
    }

    function classifyVideo() {
      classifier.classify(video, gotResult);
    }

    function gotResult(error, results) {
      if (error) {
        label = 'Lỗi: ' + error;
        return;
      }
      label = results[0].label + ' (' + Math.round(results[0].confidence * 100) + ' %)';
      classifyVideo();
    }

    function draw() {
      background(0);
      image(video, 0, 0);
      fill(255);
      textSize(18);
      textAlign(CENTER);
      text(label, width / 2, height - 12);
    }
  <\/script>
</body>
</html>
`,u=`Gói mô hình này được tạo bằng LUP Machine — https://lupmachine.com

index.html, lup-ui.css, lup-vision.js, examples/ và các hướng dẫn: giấy phép MIT, bản quyền (c) các tác giả LUP Machine.

lup-vision.js có kèm TensorFlow.js (https://github.com/tensorflow/tfjs), giấy phép Apache License 2.0,
bản quyền (c) Google LLC.

tfjs/weights.bin chứa trọng số MobileNetV2 (alpha 0.35, 224) của Keras Applications, huấn luyện trên ImageNet,
giấy phép Apache License 2.0 (https://www.apache.org/licenses/LICENSE-2.0), bản chuyển sang TensorFlow.js của Google Teachable Machine.
Sandler, M. et al. (2018). MobileNetV2: Inverted Residuals and Linear Bottlenecks. CVPR.

Tầng phân loại cuối (dense_1) và thẻ mô hình thuộc về người đã huấn luyện mô hình.
`,d=`# Đưa mô hình lên mạng bằng GitHub Pages (miễn phí)

Sau khi làm xong, mô hình có một đường link dạng \`https://ten-tai-khoan.github.io/ten-kho/\`.
Dán link này vào Scratch (phần mở rộng TM2Scratch), ml5.js, hoặc trang web của em.

> **Trước khi làm:** kho (repository) công khai thì **ai cũng tải được mô hình**. Mô hình không chứa ảnh gốc,
> nhưng tên các lớp và thẻ mô hình thì ai cũng đọc được. Hỏi thầy cô nếu mô hình liên quan đến khuôn mặt hay thông tin cá nhân.

## 1. Tạo kho chứa mô hình

1. Đăng nhập <https://github.com> (chưa có tài khoản thì đăng ký, cần email).
2. Bấm **New repository**. Đặt tên không dấu, ví dụ \`mo-hinh-meo-cho\`. Chọn **Public** rồi bấm **Create repository**.

## 2. Tải 3 tệp mô hình lên

1. Trong kho vừa tạo, bấm **uploading an existing file** (hoặc **Add file → Upload files**).
2. Kéo thả **3 tệp trong thư mục \`tfjs/\`**: \`model.json\`, \`weights.bin\`, \`metadata.json\`. Kéo các tệp, không kéo cả thư mục.
3. Bấm **Commit changes**.

## 3. Bật GitHub Pages

1. Vào **Settings → Pages**.
2. Ở **Source** chọn **Deploy from a branch**; ở **Branch** chọn \`main\` và thư mục \`/ (root)\`, bấm **Save**.
3. Chờ 1–2 phút rồi tải lại trang Settings → Pages: link của em hiện ở đầu trang.

## 4. Kiểm tra link

Mở \`https://ten-tai-khoan.github.io/ten-kho/metadata.json\` trong trình duyệt: phải thấy tên các lớp của em.
Link mô hình là phần **trước** \`metadata.json\`, **có dấu \`/\` ở cuối**.

## 5. Dùng link

- **Scratch (TM2Scratch):** mở bản Scratch có phần mở rộng TM2Scratch (ví dụ <https://stretch3.github.io/> hoặc Xcratch),
  thêm phần mở rộng **TM2Scratch**, dùng khối đặt link mô hình phân loại ảnh (image classification model URL) và dán link (có \`/\` ở cuối).
- **PictoBlox, OhStem…:** nếu nền tảng cho dán link mô hình Teachable Machine, dán link này. LUP Machine chưa kiểm chứng trên các nền tảng này.
- **ml5.js / thư viện Teachable Machine:** trong \`examples/\`, thay \`MODEL_URL\` bằng link của em.

## Muốn cập nhật mô hình?

Huấn luyện lại trong LUP Machine, tải gói mới, rồi tải 3 tệp mới lên đè các tệp cũ trong kho. Link giữ nguyên.
`;function f(e){return e===null?`—`:`${Math.round(e*100)} %`}function p(e){let{project:t,classNames:n,metrics:r,modelCard:i}=e;return[`# ${t} — mô hình ảnh xuất từ LUP Machine`,``,`- **Bài toán:** phân loại ảnh vào ${n.length} lớp: ${n.join(`, `)}`,`- **Mô hình:** MobileNetV2 (α = 0,35, ảnh 224 × 224) biến ảnh thành 1.280 con số, rồi một tầng Dense + softmax do em huấn luyện chọn lớp.`,`- **Kết quả lúc xuất:** độ chính xác ${f(r.train)} trên tập Huấn luyện, ${f(r.test)} trên tập Kiểm tra.`,`- **Xuất lúc:** ${e.createdAt} từ LUP Machine ${e.appVersion}`,``,`## Các tệp trong gói`,``,`| Tệp | Dùng để |`,`|---|---|`,"| `index.html` | Bấm đúp để thử mô hình bằng camera hoặc ảnh có sẵn (không cần mạng); nút **Trình chiếu** phóng to kết quả |","| `lup-ui.css` | Giao diện của `index.html` |","| `lup-vision.js`, `model-data.js` | Thư viện chạy mô hình (kèm TensorFlow.js) và mô hình viết thành tệp JavaScript, để `index.html` mở được trực tiếp |","| `tfjs/model.json`, `tfjs/weights.bin` | Mô hình TensorFlow.js, cùng khuôn với Teachable Machine |","| `tfjs/metadata.json` | Tên các lớp (theo đúng thứ tự đầu ra của mô hình) |","| `examples/teachable-machine.html` | Thử mô hình với camera bằng thư viện `@teachablemachine/image` |","| `examples/ml5-p5.html` | Thử mô hình với camera bằng ml5.js và p5.js |","| `HUONG-DAN-GITHUB-PAGES.md` | Đưa mô hình lên mạng để dùng với Scratch (TM2Scratch) |",'| `HUONG-DAN-MACH.md`, `examples/` (micro:bit, Yolo:Bit, Arduino) | Gửi kết quả tới mạch qua cáp USB hoặc Bluetooth (nút "Kết nối mạch", "Kết nối Bluetooth" trong `index.html`) |',``,`## Thử ngay trên máy`,``,"Giải nén gói rồi **bấm đúp `index.html`**: bật camera hoặc chọn một ảnh. Trang dùng đúng mô hình và cách xử lý ảnh của LUP Machine, không cần mạng. (Ảnh lưu trong LUP Machine được nén JPEG nên phần trăm với ảnh camera trực tiếp có thể lệch rất ít.)",``,"Hai trang trong `examples/` dùng thư viện khác (tải từ Internet) và cần một máy chủ web nhỏ, vì trình duyệt không cho trang mở bằng cách bấm đúp đọc tệp mô hình bên cạnh:",``,`1. Giải nén gói, mở cửa sổ lệnh (Terminal) **trong thư mục vừa giải nén**.`,"2. Chạy `python -m http.server 8000` (hoặc `npx serve`).",`3. Mở <http://localhost:8000/examples/teachable-machine.html>, bấm **Bật camera** và cho phép dùng camera.`,``,`## Dùng trong trang web của em`,``,"```js",`const model = await tmImage.load('tfjs/model.json', 'tfjs/metadata.json');`,`const ketQua = await model.predict(anhHoacCanvas); // [{ className, probability }, …]`,"```",``,`Mô hình nhận ảnh **224 × 224**, giá trị điểm ảnh đổi về khoảng −1 … 1. Ảnh không vuông nên được **cắt lấy phần vuông ở giữa** trước,`,`giống LUP Machine. Thư viện Teachable Machine và ml5.js chia cho 127 thay vì 127,5 nên phần trăm có thể lệch rất ít so với LUP Machine.`,``,...a(i),``,`## Giới hạn`,``,`- Mô hình chỉ biết các lớp em đã dạy. Ảnh không thuộc lớp nào vẫn bị xếp vào một lớp, thường với phần trăm thấp hơn.`,`- Ánh sáng, góc chụp, phông nền khác lúc thu thập có thể làm mô hình đoán sai.`,``,`**Quyền riêng tư:** gói **không chứa ảnh gốc** nào, chỉ chứa các con số của mô hình và tên các lớp.`,``].join(`
`)}function m(r){let a={"index.html":s,"lup-ui.css":o,"lup-vision.js":r.vision,"model-data.js":t(r.tm,r.project),"README.md":p(r),"NOTICE.txt":u,"HUONG-DAN-GITHUB-PAGES.md":d,"tfjs/model.json":r.tm[`model.json`],"tfjs/weights.bin":r.tm[`weights.bin`],"tfjs/metadata.json":r.tm[`metadata.json`],"examples/teachable-machine.html":c,"examples/ml5-p5.html":l};return Object.assign(a,n({project:r.project,classNames:r.classNames,classSlugs:e(r.classNames)})),r.modelCard&&(a[`model-card.md`]=i(r.project,r.modelCard)),a}var h=new TextEncoder;function g(e){let t=m(e);return r(Object.fromEntries(Object.entries(t).map(([e,t])=>[e,typeof t==`string`?h.encode(t):t])))}export{g as buildImagePackage,m as imagePackageFiles,p as imageReadme};
//# sourceMappingURL=image-package-Bc74erKk.js.map