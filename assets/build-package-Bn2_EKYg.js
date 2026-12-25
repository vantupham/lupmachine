import{Dt as e,h as t,m as n,p as r,r as i,y as a}from"./index-BaNUUK6q.js";import{i as o,n as s,t as c}from"./lup-ui-NyhX4l9o.js";function l(e){return e.flatMap(e=>e.kind===`numeric`?[{column:e.name,category:null}]:e.categories.map(t=>({column:e.name,category:t})))}var u=e=>JSON.stringify(e);function d(e){return e.replace(new RegExp(a.source,`gu`),` `)}function f(e,t,n){let r=`x[${u(e.column)}]`;if(e.category===null)return`${r} <= ${String(t)}`;if(!(t>=0&&t<1))throw RangeError(`Ngưỡng ${t} không hợp lệ cho cột "${e.column}"`);return`${r} ${n===`js`?`!==`:`!=`} ${u(e.category)}`}function p(e,t){let n=0;return e.counts.forEach((t,r)=>{t>e.counts[n]&&(n=r)}),t[n]}function m(e,t,n){let r=n===`js`?`//`:`#`,i=e.counts.map((e,n)=>`${d(t[n])}: ${e}`).join(`, `);return`${r} ${e.samples} mẫu Huấn luyện (${i})`}function h(e,t,n,r,i,a){let o=e.model.nodes[n],s=`    `.repeat(r);if(o.split===null){a.push(`${s}return ${u(p(o,e.classNames))}${i===`js`?`;`:``}  ${m(o,e.classNames,i)}`);return}let c=f(t[o.split.feature],o.split.threshold,i);a.push(i===`js`?`${s}if (${c}) {`:`${s}if ${c}:`),h(e,t,o.split.left,r+1,i,a),a.push(i===`js`?`${s}} else {`:`${s}else:`),h(e,t,o.split.right,r+1,i,a),i===`js`&&a.push(`${s}}`)}function g(e){return e.model.type===`tree`}function _(e,t){let n=l(e.columns),r=t===`js`?[`// Cây quyết định dự đoán "${d(e.target)}" — xuất từ LUP Machine`,`function du_doan(x) {`]:[`# Cây quyết định dự đoán "${d(e.target)}" — xuất từ LUP Machine`,`def du_doan(x):`];return h(e,n,0,1,t,r),t===`js`&&r.push(`}`),`${r.join(`
`)}\n`}var v=`<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mô hình LUP Machine</title>
<link rel="stylesheet" href="lup-ui.css">
</head>
<body>
<header class="lup-top">
  <div class="lup-brand"><span class="lup-logo">LUP<b>·</b>Machine</span><span class="lup-chip" id="kind">Mô hình</span></div>
  <button type="button" class="lup-btn-ghost" id="present">Trình chiếu</button>
</header>
<main class="lup-main">
  <div class="lup-intro">
    <h1 id="title">Mô hình LUP Machine</h1>
    <p class="lup-muted" id="subtitle"></p>
  </div>
  <div class="lup-grid">
    <section class="lup-panel" aria-labelledby="try-title">
      <h2 class="lup-label" id="try-title">Thử mô hình</h2>
      <form id="form"></form>
    </section>
    <div class="lup-side">
      <section class="lup-panel lup-result-panel" aria-live="polite" aria-labelledby="result-title">
        <h2 class="lup-label" id="result-title">Kết quả</h2>
        <p class="lup-result is-muted" id="result">Nhập dữ liệu rồi bấm “Dự đoán”.</p>
        <div class="lup-bars" id="bars"></div>
      </section>
      <section class="lup-panel lup-serial" id="serial" aria-label="Gửi kết quả tới mạch"><p class="lup-muted">Đang chuẩn bị…</p></section>
    </div>
  </div>
</main>
<footer class="lup-foot">
  <p>Trang này chạy hoàn toàn trên máy của em, không gửi dữ liệu đi đâu. Xem README.md để dùng mô hình trong chương trình riêng.</p>
  <p>Tạo bằng LUP Machine</p>
</footer>
<!-- Nạp bằng thẻ script thường (không dùng fetch) để mở được bằng cách bấm đúp vào tệp. -->
<script src="lup-runtime.js"><\/script>
<script src="model-data.js"><\/script>
<script>
(function () {
  'use strict';
  // Gửi kết quả tới micro:bit, Yolo:Bit, Arduino qua Web Serial (chỉ khi đã bấm "Kết nối mạch").
  var serial = { send: function () {} };
  // Bảng số: mạch gửi số đo lên thì điền bảng và dự đoán (đặt sau khi dựng các ô).
  var onBoardLine = function () {};
  var form = document.getElementById('form');
  var view = null;

  function el(tag, text) {
    var node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function percent(p) { return Math.round(p * 100) + '%'; }
  function showError(message) {
    if (view) { view.showMessage(message, 'error'); return; }
    var result = document.getElementById('result');
    result.className = 'lup-result is-error';
    result.textContent = message;
  }

  var model;
  try {
    if (typeof LUP === 'undefined' || typeof LUP_MODEL === 'undefined') throw new Error('Thiếu tệp lup-runtime.js hoặc model-data.js cạnh trang này.');
    model = LUP.load(LUP_MODEL);
  } catch (error) {
    showError(error.message);
    return;
  }
  view = LUP.resultView(document.getElementById('result'), document.getElementById('bars'));
  LUP.presentButton(document.getElementById('present'));
  serial = LUP.serialPanel(document.getElementById('serial'), { slugs: model.classSlugs, onLine: function (line) { onBoardLine(line); } });
  var file = model.file;
  document.title = file.project + ' — mô hình LUP Machine';
  document.getElementById('title').textContent = file.project;
  var metric = file.metrics.test === null ? '' : (file.metrics.metric === 'accuracy' ? ' · đúng ' + percent(file.metrics.test) + ' trên tập Kiểm tra' : ' · R² = ' + file.metrics.test.toFixed(2) + ' trên tập Kiểm tra');
  document.getElementById('kind').textContent = file.kind === 'text' ? 'Mô hình văn bản' : 'Mô hình bảng số';
  document.getElementById('subtitle').textContent = (file.kind === 'text' ? 'Phân loại câu' : 'Dự đoán "' + file.target + '"') + metric;

  var read;
  if (file.kind === 'text') {
    var area = el('textarea');
    area.id = 'input-text';
    var label = el('label', 'Câu cần phân loại');
    label.htmlFor = area.id;
    form.append(label, area);
    read = function () { return area.value; };
  } else {
    var fields = file.columns.map(function (col, i) {
      var input;
      if (col.kind === 'categorical') {
        input = el('select');
        col.categories.forEach(function (c) { var option = el('option', c); option.value = c; input.append(option); });
      } else {
        input = el('input');
        input.type = 'text';
        input.inputMode = 'decimal';
        input.placeholder = 'trung bình ' + (Math.round(col.mean * 100) / 100);
      }
      input.id = 'input-' + i;
      var label = el('label', col.name);
      label.htmlFor = input.id;
      form.append(label, input);
      return { name: col.name, input: input };
    });
    read = function () {
      var row = {};
      fields.forEach(function (f) { row[f.name] = f.input.value; });
      return row;
    };
    var sensors = LUP.sensorInputs(file.columns);
    if (sensors.length > 0) {
      var hint = el('p', 'Mạch gửi số đo lên, ví dụ ');
      hint.className = 'lup-muted lup-sensor-hint';
      hint.append(el('code', LUP.sensorExample(sensors)), document.createTextNode(': trang tự điền bảng, dự đoán và gửi kết quả về mạch.'));
      form.append(hint);
    }
    onBoardLine = function (line) {
      var row = LUP.readSensorLine(file.columns, line);
      if (!row) return;
      fields.forEach(function (f) { if (row[f.name] !== undefined) f.input.value = row[f.name]; });
      form.requestSubmit();
    };
  }
  var button = el('button', 'Dự đoán');
  button.type = 'submit';
  form.append(button);

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    try {
      var p = model.predict(read());
      serial.send(p);
      if (p.value !== undefined) view.showValue(p.value);
      else view.showClass({ label: p.label, index: p.index, scores: LUP.scoresOf(file.classNames, p.probabilities) });
    } catch (error) {
      showError(error.message);
    }
  });
})();
<\/script>
</body>
</html>
`,y=`<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mô hình âm thanh LUP Machine</title>
<link rel="stylesheet" href="lup-ui.css">
</head>
<body>
<header class="lup-top">
  <div class="lup-brand"><span class="lup-logo">LUP<b>·</b>Machine</span><span class="lup-chip">Mô hình âm thanh</span></div>
  <button type="button" class="lup-btn-ghost" id="present">Trình chiếu</button>
</header>
<main class="lup-main">
  <div class="lup-intro">
    <h1 id="title">Mô hình âm thanh LUP Machine</h1>
    <p class="lup-muted" id="subtitle"></p>
  </div>
  <div class="lup-grid">
    <section class="lup-panel" aria-labelledby="try-title">
      <h2 class="lup-label" id="try-title">Thử mô hình</h2>
      <div class="lup-actions">
        <button type="button" id="record">Thu âm 1,5 giây</button>
        <label class="file">Chọn tệp âm thanh<input type="file" id="file" accept="audio/*"></label>
      </div>
      <p class="lup-muted" id="status">Bấm “Thu âm” rồi phát ra âm thanh, hoặc chọn một tệp ghi âm.</p>
    </section>
    <div class="lup-side">
      <section class="lup-panel lup-result-panel" aria-live="polite" aria-labelledby="result-title">
        <h2 class="lup-label" id="result-title">Kết quả</h2>
        <p class="lup-result is-muted" id="result">Chưa có âm thanh.</p>
        <div class="lup-bars" id="bars"></div>
      </section>
      <section class="lup-panel lup-serial" id="serial" aria-label="Gửi kết quả tới mạch"><p class="lup-muted">Đang chuẩn bị…</p></section>
    </div>
  </div>
</main>
<footer class="lup-foot">
  <p>Trang này chạy hoàn toàn trên máy của em: âm thanh không được lưu hay gửi đi đâu, không cần mạng. Xem README.md để dùng mô hình ở nơi khác.</p>
  <p>Tạo bằng LUP Machine</p>
</footer>
<!-- Nạp bằng thẻ script thường (không dùng fetch) để mở được bằng cách bấm đúp vào tệp. -->
<script src="lup-runtime.js"><\/script>
<script src="model-data.js"><\/script>
<script>
(function () {
  'use strict';
  // Gửi kết quả tới micro:bit, Yolo:Bit, Arduino qua Web Serial (chỉ khi đã bấm "Kết nối mạch").
  var serial = { send: function () {} };
  var SAMPLE_RATE = 16000;
  var RECORD_SECONDS = 1.5;
  var MAX_FILE_SECONDS = 30;
  var statusEl = document.getElementById('status');
  var recordButton = document.getElementById('record');
  var fileInput = document.getElementById('file');
  var AudioCtx = window.AudioContext || window.webkitAudioContext;
  var model;

  var result = null;
  function messageOf(error) { return error && error.message ? error.message : String(error); }
  function showError(message) {
    if (result) { result.showMessage(message, 'error'); return; }
    var p = document.getElementById('result');
    p.className = 'lup-result is-error';
    p.textContent = message;
  }

  function show(prediction) {
    serial.send(prediction);
    result.showClass({ label: prediction.label, index: prediction.index, scores: LUP.scoresOf(model.classNames, prediction.probabilities) });
  }

  /** Trộn về một kênh và đổi về 16 kHz, giống LUP Machine. */
  function to16k(buffer) {
    var length = Math.max(1, Math.ceil(buffer.duration * SAMPLE_RATE));
    var offline = new OfflineAudioContext(1, length, SAMPLE_RATE);
    var source = offline.createBufferSource();
    source.buffer = buffer;
    source.connect(offline.destination);
    source.start();
    return offline.startRendering().then(function (rendered) { return rendered.getChannelData(0).slice(); });
  }

  function predictBuffer(buffer) {
    return to16k(buffer).then(function (samples) {
      show(model.predict(samples));
      statusEl.textContent = 'Đã nghe ' + (Math.round(buffer.duration * 10) / 10) + ' giây âm thanh.';
    });
  }

  /** Thu âm và đọc tệp không chạy cùng lúc: một việc xong mới cho bấm tiếp. */
  function setBusy(isBusy) {
    recordButton.disabled = isBusy;
    fileInput.disabled = isBusy;
  }

  /** Chạy \`work(dọnDẹp)\`; mọi đường kết thúc (xong, lỗi, quá giờ) đều tắt micro, đóng AudioContext và mở lại nút. */
  function runTask(work) {
    var resources = { stream: null, ctx: null, timer: null };
    var done = false;
    function cleanup() {
      if (done) return;
      done = true;
      clearTimeout(resources.timer);
      if (resources.stream) resources.stream.getTracks().forEach(function (t) { t.stop(); });
      if (resources.ctx) resources.ctx.close().catch(function () {});
      setBusy(false);
    }
    setBusy(true);
    Promise.resolve().then(function () { return work(resources); }).catch(function (error) {
      statusEl.textContent = '';
      showError(messageOf(error));
    }).then(cleanup);
  }

  function record() {
    if (!AudioCtx || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { showError('Trình duyệt này không cho thu âm.'); return; }
    statusEl.textContent = 'Đang thu âm…';
    runTask(function (r) {
      return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).catch(function (error) {
        throw new Error('Không thu âm được: ' + messageOf(error) + '. Hãy cho phép trang dùng micro.');
      }).then(function (stream) {
        r.stream = stream;
        r.ctx = new AudioCtx();
        var ctx = r.ctx;
        var source = ctx.createMediaStreamSource(stream);
        // ScriptProcessorNode cũ nhưng chạy được ở mọi trình duyệt mà không cần tệp worklet riêng
        var processor = ctx.createScriptProcessor(4096, 1, 1);
        var target = Math.ceil(RECORD_SECONDS * ctx.sampleRate);
        var chunks = [];
        var collected = 0;
        var recorded = new Promise(function (resolve, reject) {
          // Không nhận được âm thanh (micro bị chặn, AudioContext không chạy): dừng thay vì chờ mãi.
          r.timer = setTimeout(function () { reject(new Error('Không nhận được âm thanh từ micro.')); }, (RECORD_SECONDS + 3) * 1000);
          processor.onaudioprocess = function (event) {
            try {
              if (collected >= target) return;
              var data = event.inputBuffer.getChannelData(0);
              chunks.push(data.slice(0, Math.min(data.length, target - collected)));
              collected += data.length;
              if (collected < target) return;
              processor.disconnect();
              source.disconnect();
              var merged = new Float32Array(chunks.reduce(function (n, c) { return n + c.length; }, 0));
              var offset = 0;
              chunks.forEach(function (c) { merged.set(c, offset); offset += c.length; });
              var buffer = ctx.createBuffer(1, merged.length, ctx.sampleRate);
              buffer.copyToChannel(merged, 0);
              resolve(buffer);
            } catch (error) {
              reject(error);
            }
          };
        });
        source.connect(processor);
        processor.connect(ctx.destination);
        return ctx.resume().then(function () { return recorded; });
      }).then(function (buffer) {
        // Thu xong: tắt micro ngay, rồi mới tính
        r.stream.getTracks().forEach(function (t) { t.stop(); });
        return predictBuffer(buffer);
      });
    });
  }

  function readFile() {
    var file = fileInput.files && fileInput.files[0];
    fileInput.value = ''; // chọn lại đúng tệp đó vẫn chạy
    if (!file) return;
    if (!AudioCtx) { showError('Trình duyệt này không đọc được âm thanh.'); return; }
    statusEl.textContent = 'Đang đọc tệp…';
    runTask(function (r) {
      r.ctx = new AudioCtx();
      return file.arrayBuffer().then(function (bytes) {
        return new Promise(function (resolve, reject) { r.ctx.decodeAudioData(bytes, resolve, reject); });
      }).catch(function (error) {
        throw new Error('Không đọc được tệp âm thanh: ' + messageOf(error));
      }).then(function (buffer) {
        if (buffer.duration > MAX_FILE_SECONDS) throw new Error('Tệp dài quá ' + MAX_FILE_SECONDS + ' giây.');
        return predictBuffer(buffer);
      });
    });
  }

  try {
    if (typeof LUP === 'undefined' || typeof LUP_MODEL === 'undefined') throw new Error('thiếu tệp lup-runtime.js hoặc model-data.js: hãy giải nén cả gói rồi mở index.html trong thư mục đó');
    model = LUP.load(LUP_MODEL);
    if (model.kind !== 'audio') throw new Error('trang này dành cho mô hình âm thanh');
  } catch (error) {
    setBusy(true);
    showError('Không mở được mô hình: ' + messageOf(error));
    return;
  }
  document.getElementById('title').textContent = model.file.project;
  document.title = model.file.project + ' — mô hình LUP Machine';
  result = LUP.resultView(document.getElementById('result'), document.getElementById('bars'));
  LUP.presentButton(document.getElementById('present'));
  serial = LUP.serialPanel(document.getElementById('serial'), { slugs: model.classSlugs });
  document.getElementById('subtitle').textContent = 'Phân loại âm thanh: ' + model.classNames.join(' · ');
  recordButton.addEventListener('click', record);
  fileInput.addEventListener('change', readFile);
})();
<\/script>
</body>
</html>
`,b=`<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mô hình tư thế LUP Machine</title>
<link rel="stylesheet" href="lup-ui.css">
</head>
<body>
<header class="lup-top">
  <div class="lup-brand"><span class="lup-logo">LUP<b>·</b>Machine</span><span class="lup-chip">Mô hình tư thế</span></div>
  <button type="button" class="lup-btn-ghost" id="present">Trình chiếu</button>
</header>
<main class="lup-main">
  <div class="lup-intro">
    <h1 id="title">Mô hình tư thế LUP Machine</h1>
    <p class="lup-muted" id="subtitle">Đang tải mô hình…</p>
  </div>
  <div class="lup-grid">
    <section class="lup-panel" aria-labelledby="try-title">
      <h2 class="lup-label" id="try-title">Thử mô hình</h2>
      <div class="lup-actions">
        <button type="button" id="camera" disabled>Bật camera</button>
        <label class="file disabled" id="fileLabel">Chọn ảnh<input type="file" id="file" accept="image/*" disabled></label>
      </div>
      <p class="lup-muted" id="guide" hidden>Đặt cả bàn tay vào khung vuông ở giữa.</p>
      <div id="frames"></div>
      <canvas class="lup-canvas" id="view" width="320" height="240" aria-label="Khung hình và các khớp mô hình nhìn thấy"></canvas>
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
<script src="lup-runtime.js"><\/script>
<script src="lup-vision.js"><\/script>
<script src="model-data.js"><\/script>
<script src="detector-data.js"><\/script>
<script>
(function () {
  'use strict';
  // Gửi kết quả tới micro:bit, Yolo:Bit, Arduino qua Web Serial (chỉ khi đã bấm "Kết nối mạch").
  var serial = { send: function () {} };
  /** Khớp có độ tin cậy dưới mức này không được vẽ (giống LUP Machine). */
  var MIN_SCORE = 0.3;
  var view = document.getElementById('view');
  var cameraButton = document.getElementById('camera');
  var fileInput = document.getElementById('file');
  var fileLabel = document.getElementById('fileLabel');
  var model = null;
  var detector = null;
  var stream = null;

  function el(tag, text) {
    var node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }
  var result = null;
  function messageOf(error) { return error && error.message ? error.message : String(error); }
  function showMessage(message, tone) {
    if (result) { result.showMessage(message, tone); return; }
    var p = document.getElementById('result');
    p.className = 'lup-result is-' + tone;
    p.textContent = message;
  }
  function showError(message) { showMessage(message, 'error'); }

  function show(prediction) {
    serial.send(prediction);
    result.showClass({ label: prediction.label, index: prediction.index, scores: LUP.scoresOf(model.classNames, prediction.probabilities) });
  }

  function drawFrame(source, mirror) {
    var ctx = view.getContext('2d');
    if (!ctx) return;
    view.width = source.videoWidth || source.naturalWidth || source.width;
    view.height = source.videoHeight || source.naturalHeight || source.height;
    ctx.save();
    if (mirror) { ctx.translate(view.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(source, 0, 0, view.width, view.height);
    ctx.restore();
  }

  /** Khung hướng dẫn bàn tay (khi dùng camera) và bộ xương mô hình nhìn thấy, vẽ đè lên khung hình. */
  function drawOverlay(detection, showGuide) {
    var ctx = view.getContext('2d');
    if (!ctx) return;
    var line = Math.max(2, view.width / 160);
    if (detection.box && showGuide) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = line;
      ctx.setLineDash([line * 3, line * 2]);
      ctx.strokeRect(detection.box.x, detection.box.y, detection.box.size, detection.box.size);
      ctx.setLineDash([]);
    }
    var points = detection.keypoints;
    var seen = function (k) { return points[k].score >= MIN_SCORE; };
    ctx.strokeStyle = '#14b8a6';
    ctx.lineWidth = line;
    LUPVision.POSE_EDGES[detector.kind].forEach(function (edge) {
      if (!seen(edge[0]) || !seen(edge[1])) return;
      ctx.beginPath();
      ctx.moveTo(points[edge[0]].x, points[edge[0]].y);
      ctx.lineTo(points[edge[1]].x, points[edge[1]].y);
      ctx.stroke();
    });
    ctx.fillStyle = '#f97316';
    points.forEach(function (p, k) {
      if (!seen(k)) return;
      ctx.beginPath();
      ctx.arc(p.x, p.y, line * 1.5, 0, 2 * Math.PI);
      ctx.fill();
    });
  }

  function predict(detection) {
    try {
      show(model.predict(detection.keypoints));
    } catch (error) {
      // Không thấy rõ các khớp cần thiết: nhắc cách đứng / đặt tay thay vì báo lỗi.
      if (error instanceof RangeError) showMessage(error.message, 'hint');
      else showError('Không dự đoán được: ' + messageOf(error));
    }
  }

  // Mỗi lần bật / tắt camera hay chọn ảnh tăng số phiên: kết quả của phiên cũ (getUserMedia, nhận dạng khớp
  // đang chạy) tự bỏ qua, nên bấm liên tục không để lại camera chạy ngầm hay kết quả lẫn lộn.
  var session = 0;

  function stopCamera() {
    session += 1;
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    stream = null;
    document.getElementById('frames').replaceChildren();
    cameraButton.disabled = detector === null;
    cameraButton.textContent = 'Bật camera';
    document.getElementById('guide').hidden = true;
  }

  function detectLoop(video, id) {
    if (id !== session) return;
    var next = function () { setTimeout(function () { detectLoop(video, id); }, 100); };
    if (video.videoWidth === 0) { next(); return; }
    // Vẽ khung hình (lật như gương) rồi nhận dạng chính khung đã vẽ: bộ xương luôn khớp với hình đang hiện.
    drawFrame(video, true);
    detector.detect(view, { guide: true }).then(function (detection) {
      if (id !== session) return;
      drawOverlay(detection, true);
      predict(detection);
      next();
    }).catch(function (error) {
      if (id !== session) return;
      stopCamera();
      showError('Không nhận dạng được khớp: ' + messageOf(error));
    });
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
      // Gắn vào trang (ẩn) để mọi trình duyệt, kể cả trên điện thoại, giải mã khung hình đều đặn.
      video.hidden = true;
      document.getElementById('frames').replaceChildren(video);
      return video.play().then(function () {
        if (id !== session) return;
        cameraButton.disabled = false;
        cameraButton.textContent = 'Tắt camera';
        document.getElementById('guide').hidden = detector.kind !== 'hand';
        detectLoop(video, id);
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
    fileInput.value = '';
    if (!file) return;
    stopCamera();
    var id = session;
    var img = new Image();
    var url = URL.createObjectURL(file);
    showMessage('Đang tìm các khớp…', 'muted');
    img.onload = function () {
      URL.revokeObjectURL(url);
      detector.detect(img).then(function (detection) {
        if (id !== session) return;
        // Ảnh lớn được thu nhỏ trước khi nhận dạng: vẽ đúng cỡ đó để tọa độ khớp trùng hình.
        view.width = detection.width;
        view.height = detection.height;
        var ctx = view.getContext('2d');
        if (ctx) ctx.drawImage(img, 0, 0, view.width, view.height);
        drawOverlay(detection, false);
        predict(detection);
      }).catch(function (error) {
        if (id === session) showError('Không nhận dạng được khớp: ' + messageOf(error));
      });
    };
    img.onerror = function () { URL.revokeObjectURL(url); if (id === session) showError('Không đọc được ảnh này.'); };
    img.src = url;
  });

  try {
    if (typeof LUP === 'undefined' || typeof LUP_MODEL === 'undefined' || typeof LUPVision === 'undefined' || typeof LUP_POSE_DETECTOR === 'undefined') {
      throw new Error('thiếu tệp lup-runtime.js, lup-vision.js, model-data.js hoặc detector-data.js: hãy giải nén cả gói rồi mở index.html trong thư mục đó');
    }
    model = LUP.load(LUP_MODEL);
    if (model.kind !== 'pose') throw new Error('trang này dành cho mô hình tư thế');
    if (model.file.pose !== LUP_POSE_DETECTOR.kind) throw new Error('detector-data.js không khớp với mô hình');
  } catch (error) {
    document.getElementById('subtitle').textContent = '';
    showError('Không mở được mô hình: ' + messageOf(error));
    return;
  }
  document.getElementById('title').textContent = model.file.project;
  document.title = model.file.project + ' — mô hình LUP Machine';
  result = LUP.resultView(document.getElementById('result'), document.getElementById('bars'));
  LUP.presentButton(document.getElementById('present'));
  serial = LUP.serialPanel(document.getElementById('serial'), { slugs: model.classSlugs });
  LUPVision.loadPoseDetector(LUP_POSE_DETECTOR).then(function (loaded) {
    detector = loaded;
    document.getElementById('subtitle').textContent = (detector.kind === 'hand' ? 'Phân loại cử chỉ bàn tay: ' : 'Phân loại tư thế cơ thể: ') + model.classNames.join(' · ');
    cameraButton.disabled = false;
    fileInput.disabled = false;
    fileLabel.classList.remove('disabled');
  }).catch(function (error) {
    document.getElementById('subtitle').textContent = '';
    showError('Không mở được mô hình nhận dạng khớp: ' + messageOf(error));
  });
})();
<\/script>
</body>
</html>
`,x=`"""Dự đoán bằng mô hình xuất từ LUP Machine (lup-model.json) — Python thuần, không cần cài thư viện nào.

Cách dùng nhanh (đặt tệp này cạnh lup-model.json):

    python predict.py                      # hỏi dữ liệu rồi in kết quả

Hoặc trong chương trình của em:

    from predict import load_model
    model = load_model("lup-model.json")
    print(model.predict("Hôm nay trời nắng đẹp"))            # mô hình văn bản
    print(model.predict({"Chiều cao": 150, "Cân nặng": 45}))  # mô hình bảng số

Mỗi phép tính ở đây làm ĐÚNG như LUP Machine, nên kết quả trùng với trang web.
"""

from __future__ import annotations

import json
import math
from decimal import Decimal
import re
import sys
import unicodedata
from typing import Any, Dict, List, Optional, Tuple, Union

Prediction = Dict[str, Any]

SUPPORTED_VERSION = 1
MISSING = {"", "na", "n/a", "nan", "null", "?", "-"}
NUMBER = re.compile(r"^[+-]?([0-9]+(\\.[0-9]*)?|\\.[0-9]+)([eE][+-]?[0-9]+)?$")
DECIMAL_COMMA = re.compile(r"^[+-]?[0-9]+,[0-9]+$")
TOO_LARGE = "Giá trị quá lớn, mô hình không tính được (số tràn)"


# ───────────────────────── các phép tính dùng chung ─────────────────────────

# Mọi phép cộng dồn viết bằng vòng lặp, cộng lần lượt từ trái sang như JavaScript
# (hàm sum() của Python 3.12+ cộng có bù sai số nên có thể lệch vài chữ số cuối).

def total(values: List[float]) -> float:
    acc = 0.0
    for v in values:
        acc += v
    return acc


def js_exp(x: float) -> float:
    """e mũ x như Math.exp của JavaScript: quá lớn thì ra vô cực (Python sẽ báo lỗi tràn số)."""
    try:
        return math.exp(x)
    except OverflowError:
        return math.inf


def softmax(scores: List[float]) -> List[float]:
    top = max(scores)
    exps = [js_exp(s - top) for s in scores]
    denominator = total(exps)
    return [e / denominator for e in exps]


def argmax(values: List[float]) -> int:
    """Vị trí giá trị lớn nhất (bằng nhau thì lấy vị trí đầu tiên)."""
    return values.index(max(values))


def logistic_proba(weights: List[List[float]], intercepts: List[float], x: List[float], num_classes: int) -> List[float]:
    """Hồi quy logistic: 2 lớp dùng hàm sigmoid, từ 3 lớp dùng softmax."""
    scores = []
    for row, b in zip(weights, intercepts):
        s = b
        for w, v in zip(row, x):
            s += w * v
        scores.append(s)
    if num_classes == 2:
        p = 1 / (1 + js_exp(-scores[0]))
        return [1 - p, p]
    return softmax(scores)


def euclidean(a: List[float], b: List[float]) -> float:
    return math.sqrt(total([(x - y) * (x - y) for x, y in zip(a, b)]))


def nearest(points: List[List[float]], query: List[float], k: int) -> List[Tuple[float, int]]:
    """k điểm gần nhất: (khoảng cách, vị trí), bằng nhau thì điểm đứng trước được chọn."""
    ranked = sorted(((euclidean(p, query), i) for i, p in enumerate(points)))
    return ranked[:k]


# ───────────────────────── văn bản ─────────────────────────

def tokenize(text: str) -> List[str]:
    """Chữ thường, tách thành âm tiết: chuỗi liên tiếp chữ cái, chữ số, dấu hoặc gạch dưới."""
    text = unicodedata.normalize("NFC", text).lower()
    tokens, current = [], []
    for ch in text:
        if ch == "_" or unicodedata.category(ch)[0] in "LNM":
            current.append(ch)
        elif current:
            tokens.append("".join(current))
            current = []
    if current:
        tokens.append("".join(current))
    return tokens


def terms_of(text: str, max_n: int) -> List[str]:
    """Âm tiết đơn rồi tới các cụm n âm tiết liền nhau (ví dụ "học sinh")."""
    tokens = tokenize(text)
    out = list(tokens)
    for n in range(2, max_n + 1):
        for i in range(len(tokens) - n + 1):
            out.append(" ".join(tokens[i:i + n]))
    return out


class TextModel:
    def __init__(self, data: Dict[str, Any]) -> None:
        self.data = data
        self.index = {term: i for i, term in enumerate(data["vocabulary"])}

    def predict(self, text: str) -> Prediction:
        if not isinstance(text, str):
            raise TypeError("Cần một câu (chuỗi chữ) để dự đoán")
        data, model = self.data, self.data["model"]
        counts = [0] * len(data["vocabulary"])
        for term in terms_of(text, data["maxN"]):
            i = self.index.get(term)
            if i is not None:
                counts[i] += 1
        if model["type"] == "naive-bayes":
            scores = []
            for prior, row in zip(model["classLogPrior"], model["featureLogProb"]):
                s = prior
                for lp, c in zip(row, counts):
                    s += lp * c
                scores.append(s)
            return class_result(data, softmax(scores))
        raw = [c * w for c, w in zip(counts, data["idf"])]
        norm = math.sqrt(total([v * v for v in raw]))
        x = raw if norm == 0 else [v / norm for v in raw]
        return class_result(data, logistic_proba(model["weights"], model["intercepts"], x, len(data["classNames"])))


# ───────────────────────── bảng số ─────────────────────────

def parse_number(cell: str) -> Optional[float]:
    s = cell.strip()
    if NUMBER.match(s):
        return float(s)
    if DECIMAL_COMMA.match(s):
        return float(s.replace(",", "."))
    return None


def is_missing(cell: str) -> bool:
    return cell.strip().lower() in MISSING


def js_number_text(x: float) -> str:
    """Viết số giống String(x) của JavaScript: 1.0 → "1", 0.00001 → "0.00001", 1.5e-7 → "1.5e-7"."""
    if x.is_integer() and abs(x) < 1e21:
        return str(int(x))
    text = repr(x)
    if "e" not in text:
        return text
    mantissa, exponent = text.split("e")
    power = int(exponent)
    if -6 <= power < 21:
        return format(Decimal(text), "f")
    return "%se%s%d" % (mantissa, "+" if power > 0 else "-", abs(power))


class TabularModel:
    def __init__(self, data: Dict[str, Any]) -> None:
        self.data = data
        self.inputs = [c["name"] for c in data["columns"]]

    def encode(self, row: Dict[str, Any]) -> Tuple[List[float], List[float]]:
        """Biến một dòng thành hai vector: giá trị gốc và giá trị đã chuẩn hóa."""
        raw, scaled = [], []
        for col in self.data["columns"]:
            value = row.get(col["name"])
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                try:
                    number = float(value)
                except OverflowError:
                    raise ValueError(TOO_LARGE) from None
                if math.isnan(number) or math.isinf(number):
                    raise ValueError('Thiếu giá trị ở cột "%s"' % col["name"])
                # viết số như JavaScript (để so với giá trị của cột phân loại)
                cell = js_number_text(number)
            else:
                # như LUP: giá trị không phải chữ hay số coi như bị thiếu
                cell = value if isinstance(value, str) else ""
                if is_missing(cell):
                    raise ValueError('Thiếu giá trị ở cột "%s"' % col["name"])
                number = parse_number(cell) if col["kind"] == "numeric" else None
            if col["kind"] == "numeric":
                if number is None:
                    raise ValueError('Cột "%s" cần một con số, nhận được "%s"' % (col["name"], cell))
                raw.append(number)
                scaled.append((number - col["mean"]) / col["std"])
            else:
                for category in col["categories"]:
                    bit = 1 if category == cell.strip() else 0
                    raw.append(bit)
                    scaled.append(bit)
        return raw, scaled

    def predict(self, row: Dict[str, Any]) -> Prediction:
        data, model = self.data, self.data["model"]
        raw, scaled = self.encode(row)
        if not all(math.isfinite(v) for v in scaled):
            raise ValueError(TOO_LARGE)
        kind = model["type"]
        if kind == "tree":
            node = model["nodes"][0]
            while node["split"] is not None:
                split = node["split"]
                node = model["nodes"][split["left"] if raw[split["feature"]] <= split["threshold"] else split["right"]]
            proba = [c / node["samples"] for c in node["counts"]]
            return class_result(data, proba, argmax(node["counts"]))
        if kind == "logistic":
            return class_result(data, logistic_proba(model["weights"], model["intercepts"], scaled, len(data["classNames"])))
        if kind == "knn":
            neighbors = nearest(model["points"], scaled, model["k"])
            votes = [0] * len(data["classNames"])
            for _, i in neighbors:
                votes[int(model["targets"][i])] += 1
            return class_result(data, [v / len(neighbors) for v in votes], argmax(votes))
        if kind == "linear":
            y = model["intercept"]
            for w, v in zip(model["weights"], raw):
                y += w * v
            return value_result(y)
        if kind == "knn-regression":
            neighbors = nearest(model["points"], scaled, model["k"])
            return value_result(total([model["targets"][i] for _, i in neighbors]) / len(neighbors))
        raise ValueError("Loại mô hình chưa hỗ trợ: %s" % kind)


# ───────────────────────── nạp mô hình ─────────────────────────

def value_result(value: float) -> Prediction:
    if not math.isfinite(value):
        raise ValueError(TOO_LARGE)
    return {"value": value}


def class_result(data: Dict[str, Any], proba: List[float], index: Optional[int] = None) -> Prediction:
    if not all(math.isfinite(p) for p in proba):
        raise ValueError(TOO_LARGE)
    if index is None:
        index = argmax(proba)
    return {
        "label": data["classNames"][index],
        "slug": data["classSlugs"][index],
        "index": index,
        "probabilities": proba,
    }


def load_model(path_or_data: Union[str, Dict[str, Any]] = "lup-model.json") -> Union[TextModel, TabularModel]:
    """Nạp mô hình từ đường dẫn tệp hoặc từ dict đã đọc sẵn."""
    if isinstance(path_or_data, dict):
        data = path_or_data
    else:
        with open(path_or_data, encoding="utf-8") as f:
            data = json.load(f)
    if data.get("format") != "lup-model":
        raise ValueError("Đây không phải tệp mô hình LUP Machine")
    if data.get("formatVersion") != SUPPORTED_VERSION:
        raise ValueError("Tệp này cần phiên bản predict.py mới hơn")
    if data["kind"] == "text":
        return TextModel(data)
    if data["kind"] == "tabular":
        return TabularModel(data)
    raise ValueError('Mô hình "%s" chưa chạy được bằng predict.py (hãy dùng index.html)' % data["kind"])


def describe(result: Prediction) -> str:
    if "value" in result:
        return "Dự đoán: %g" % result["value"]
    return "Dự đoán: %s (%.0f%%)" % (result["label"], 100 * result["probabilities"][result["index"]])


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    model = load_model()
    if isinstance(model, TextModel):
        print("Gõ một câu rồi nhấn Enter (để trống để thoát).")
        while True:
            text = input("> ").strip()
            if not text:
                break
            print(describe(model.predict(text)))
        return
    row = {name: input("%s: " % name) for name in model.inputs}
    print(describe(model.predict(row)))


if __name__ == "__main__":
    main()
`,S=`// Chạy mô hình xuất từ LUP Machine bằng Node.js (từ thư mục gốc của gói):
//   node examples/predict.js "Câu cần phân loại"          ← mô hình văn bản
//   node examples/predict.js '{"Chiều cao": 150}'         ← mô hình bảng số (một dòng dạng JSON)
const fs = require('fs');
const path = require('path');
const LUP = require('../lup-runtime.js');

const root = path.join(__dirname, '..');
const model = LUP.load(fs.readFileSync(path.join(root, 'lup-model.json'), 'utf8'));
const arg = process.argv[2];

if (arg === undefined) {
  console.log(model.kind === 'text' ? 'Cần một câu, ví dụ: node examples/predict.js "Hôm nay trời đẹp"' : 'Cần một dòng JSON với các cột: ' + model.inputs.join(', '));
  process.exit(1);
}

const result = model.predict(model.kind === 'text' ? arg : JSON.parse(arg));
if (result.value !== undefined) {
  console.log('Dự đoán:', result.value);
} else {
  console.log('Dự đoán:', result.label, '(' + Math.round(result.probabilities[result.index] * 100) + '%)');
  model.classNames.forEach((name, k) => console.log('  ' + name + ': ' + Math.round(result.probabilities[k] * 100) + '%'));
}
`,C=`Gói mô hình này được tạo bằng LUP Machine — https://lupmachine.com

lup-runtime.js, lup-ui.css, index.html và examples/: giấy phép MIT, bản quyền (c) các tác giả LUP Machine.
lup-runtime.js có kèm thư viện Zod (https://zod.dev), giấy phép MIT, bản quyền (c) Colin McDonnell.

Mô hình (lup-model.json, model-data.js) và thẻ mô hình thuộc về người đã huấn luyện mô hình.
`,w=`
lup-vision.js có kèm TensorFlow.js (https://github.com/tensorflow/tfjs), giấy phép Apache-2.0, bản quyền (c) Google LLC.
detector-data.js chứa mô hình nhận dạng khớp, giấy phép Apache-2.0, bản quyền (c) Google LLC:
  cơ thể: MoveNet SinglePose Lightning v4 (https://www.kaggle.com/models/google/movenet)
  bàn tay: MediaPipe Hand Landmark lite (https://github.com/google-ai-edge/mediapipe)
Toàn văn giấy phép Apache-2.0: https://www.apache.org/licenses/LICENSE-2.0
`;function T(e){return e.kind===`audio`?y:e.kind===`pose`?b:v}var E=new TextEncoder;function D(i){let{file:a,runtime:l,modelCard:u,pose:d}=i;if(a.kind===`pose`!=(d!==void 0))throw Error(`Gói tư thế cần lup-vision.js và detector-data.js (và chỉ gói tư thế)`);let f=JSON.stringify(a),p={"README.md":o(a,u),"NOTICE.txt":d?C+w:C,"index.html":T(a),"lup-ui.css":c,"lup-model.json":`${JSON.stringify(a,null,1)}\n`,"model-data.js":`// Mô hình "${e(a.project)}" — cùng nội dung với lup-model.json\nvar LUP_MODEL = ${f};\n`,"lup-runtime.js":l},m=a.kind===`tabular`?t(a.columns):[],h=a.kind===`tabular`&&n(a).ok?a:void 0;return Object.assign(p,r({project:a.project,classNames:a.classNames,classSlugs:a.classSlugs},m,h)),d&&(p[`lup-vision.js`]=d.vision,p[`detector-data.js`]=d.detectorData),(a.kind===`text`||a.kind===`tabular`)&&(p[`examples/predict.js`]=S,p[`examples/predict.py`]=x),a.kind===`tabular`&&g(a)&&(p[`examples/tree.js`]=`${_(a,`js`)}\nmodule.exports = { du_doan };\n`,p[`examples/tree.py`]=_(a,`python`)),u&&(p[`model-card.md`]=s(a.project,u)),p}function O(e){let t=D(e);return i(Object.fromEntries(Object.entries(t).map(([e,t])=>[e,E.encode(t)])))}export{O as buildModelPackage,D as packageFiles};
//# sourceMappingURL=build-package-Bn2_EKYg.js.map