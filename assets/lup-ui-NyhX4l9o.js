import{b as e,wt as t}from"./index-BaNUUK6q.js";import{t as n}from"./export-model-DN9dhWqQ.js";var r={"naive-bayes":`Naive Bayes (đếm từ)`,logistic:`hồi quy logistic`,tree:`cây quyết định`,knn:`k láng giềng gần nhất (k-NN)`,linear:`hồi quy tuyến tính`,"knn-regression":`k-NN hồi quy`},i={purpose:`Mô hình dùng để làm gì`,data:`Dữ liệu từ đâu`,performance:`Làm tốt đến đâu`,limitations:`Khi nào dễ sai`,affected:`Ai bị ảnh hưởng`,misuse:`Không nên dùng để làm gì`};function a(e){return`${Math.round(e*100)} %`}function o(e){let{metric:t,train:n,test:r}=e.metrics;if(t===`accuracy`)return`Độ chính xác: ${n===null?`—`:a(n)} trên tập Huấn luyện, ${r===null?`—`:a(r)} trên tập Kiểm tra.`;let i=e=>e===null?`—`:e.toFixed(2).replace(`.`,`,`);return`R² (1 = dự đoán hoàn hảo): ${i(n)} trên tập Huấn luyện, ${i(r)} trên tập Kiểm tra.`}function s(t){let n=t.model;if(t.kind===`text`){let e=`${t.vocabulary.length.toLocaleString(`vi`)} từ / cụm từ`;return n.type===`naive-bayes`?[`- Bộ từ vựng ${e} lấy từ các câu Huấn luyện.`,`- Với mỗi lớp: log xác suất ban đầu của lớp, và log xác suất gặp từng từ trong lớp đó.`,`- Dự đoán = cộng log xác suất các từ trong câu, rồi đổi thành phần trăm (softmax).`]:[`- Bộ từ vựng ${e} và độ hiếm (idf) của từng từ.`,`- Một trọng số cho mỗi từ (và mỗi lớp): từ có trọng số dương đẩy câu về lớp đó.`,`- Dự đoán = biến câu thành vector TF-IDF, nhân với trọng số, cộng hệ số tự do, rồi đổi thành phần trăm.`]}if(t.kind===`audio`){let e=`- Cách biến âm thanh thành số: lấy 1 giây (16 kHz) bắt đầu ngay trước chỗ có tiếng, tính ảnh phổ mel 40 dải tần, rồi lấy trung bình độ to (dB) của mỗi dải trong 4 phần tư thời gian → 160 con số.`,n=t.model;return n.type===`logistic`?[e,`- Trung bình và độ lệch chuẩn của 160 con số trên tập Huấn luyện (để chuẩn hóa).`,`- Một trọng số cho mỗi con số (và mỗi lớp) cùng hệ số tự do.`]:[e,`- k = ${n.k} và 160 con số của TOÀN BỘ ${n.points.length} đoạn âm thanh Huấn luyện: k-NN "học" bằng cách nhớ dữ liệu.`]}if(t.kind===`pose`){let e=t.pose===`body`?`17 khớp cơ thể (MoveNet)`:`21 điểm mốc bàn tay (MediaPipe Hand Landmark)`,n=t.pose===`body`?`gốc ở giữa hai hông, đơn vị là chiều dài thân (giữa vai → giữa hông)`:`gốc ở cổ tay, đơn vị là khoảng cách cổ tay → gốc ngón giữa`,r=t.mean.length,i=`- Cách biến tư thế thành số: tọa độ ${e}, đổi về ${n} → ${r} con số (x, y của từng khớp; khớp không thấy rõ là 0).`,a=t.model;return a.type===`logistic`?[i,`- Trung bình và độ lệch chuẩn của ${r} con số trên tập Huấn luyện (để chuẩn hóa).`,`- Một trọng số cho mỗi con số (và mỗi lớp) cùng hệ số tự do.`]:[i,`- k = ${a.k} và ${r} con số của TOÀN BỘ ${a.points.length} tư thế Huấn luyện: k-NN "học" bằng cách nhớ dữ liệu.`]}let r=`- Cách biến dữ liệu thành số: ${`${t.columns.length} cột đầu vào (${e(t.columns)} con số sau khi mã hóa)`}. Cột số được chuẩn hóa bằng trung bình và độ lệch chuẩn của tập Huấn luyện; cột chữ thành các cột 0/1.`;switch(n.type){case`tree`:return[r,`- ${n.nodes.length} nút của cây: mỗi nút hỏi "cột này ≤ ngưỡng?"; nút lá cho biết số mẫu mỗi lớp. Xem thêm \`examples/tree.js\` và \`examples/tree.py\`.`];case`logistic`:return[r,`- Một trọng số cho mỗi cột (và mỗi lớp) cùng hệ số tự do.`];case`linear`:return[r,`- Công thức y = a₁·x₁ + a₂·x₂ + … + b với các hệ số a và b đã học (tính trên giá trị gốc).`];case`knn`:case`knn-regression`:return[r,`- k = ${n.k} và TOÀN BỘ ${n.points.length} dòng của tập Huấn luyện (đã mã hóa): k-NN "học" bằng cách nhớ dữ liệu.`];default:return[]}}function c(e){return e.kind===`text`?`model.predict("Câu cần phân loại")`:e.kind===`audio`?`model.predict(amThanh)`:e.kind===`pose`?`model.predict(cacKhop)`:`model.predict({${e.columns.map(e=>`${JSON.stringify(e.name)}: ${e.kind===`numeric`?String(Number(e.mean.toFixed(2))):JSON.stringify(e.categories[0])}`).join(`, `)}})`}function l(e){let n=t.filter(t=>e&&e[t].trim()!==``);return!e||n.length===0?[`## Thẻ mô hình`,``,`Thẻ mô hình chưa được điền. Quay lại LUP Machine để ghi mô hình dùng làm gì, dữ liệu từ đâu, khi nào dễ sai.`]:[`## Thẻ mô hình`,``,...e.authors.trim()?[`Người làm: ${e.authors.trim()}`,``]:[],"Xem đầy đủ trong `model-card.md`."]}function u(e,n){let r=[`# Thẻ mô hình — ${e}`,``];n.authors.trim()&&r.push(`**Người làm:** ${n.authors.trim()}`,``);for(let e of t)r.push(`## ${i[e]}`,``,n[e].trim()||`_(chưa điền)_`,``);return r.join(`
`)}function d(e){return["Với Node.js: `node examples/predict.js` (xem chú thích trong tệp).",``,`## Dùng bằng Python`,``,"Chép `examples/predict.py` ra cạnh `lup-model.json`, rồi chạy `python predict.py`. Không cần cài thêm thư viện nào. Trong chương trình riêng:",``,"```python",`from predict import load_model`,`model = load_model("lup-model.json")`,`print(${c(e)})`,"```",``]}function f(){return["`amThanh` là âm thanh **một kênh, 16 kHz** (16.000 số mỗi giây, từ −1 đến 1), dài bao nhiêu cũng được: mô hình tự lấy 1 giây bắt đầu ngay trước chỗ có tiếng, giống LUP Machine.","Thu âm bằng micro: tạo `new AudioContext()`, ghi khoảng 1,5 giây, rồi đổi về 16 kHz bằng `OfflineAudioContext` (xem mã trong `index.html`).",``,"Đã có sẵn 160 con số đặc trưng? Gọi `model.predictFeatures(dacTrung)`.",``]}function p(e){let t=e.mean.length/2,n=e.pose===`hand`;return[`\`cacKhop\` là mảng ${t} điểm \`{ x, y, score }\` (tọa độ theo pixel, độ tin cậy 0–1) do **đúng** mô hình \`${e.detector}\` trả về, theo đúng thứ tự của mô hình đó.`,``,`### Lấy các khớp từ camera`,``,"`lup-vision.js` (kèm TensorFlow.js) chạy mô hình nhận dạng khớp trong `detector-data.js`, giống hệt LUP Machine:",``,"```html",`<video id="camera" autoplay muted playsinline></video>`,`<script src="lup-runtime.js"><\/script>`,`<script src="lup-vision.js"><\/script>`,`<script src="model-data.js"><\/script>`,`<script src="detector-data.js"><\/script>`,`<script>`,`  const model = LUP.load(LUP_MODEL);`,`  LUPVision.loadPoseDetector(LUP_POSE_DETECTOR).then(async (detector) => {`,`    // ... bật camera cho thẻ video (navigator.mediaDevices.getUserMedia), rồi lặp lại:`,`    const { keypoints } = await detector.detect(camera, { mirror: true${n?`, guide: true`:``} });`,`    try { console.log(model.predict(keypoints).label); } catch (loi) { console.log(loi.message); /* không thấy rõ khớp */ }`,`  });`,`<\/script>`,"```",``,"- `mirror: true` lật khung hình như gương, giống camera trong LUP Machine.",...n?["- `guide: true`: mô hình bàn tay chỉ nhìn ô vuông giữa khung (cạnh bằng 70% cạnh ngắn), như khung hướng dẫn trong LUP Machine. Với ảnh tải lên thì bỏ `guide` để nhìn cả ảnh."]:[],"- Không thấy rõ các khớp cần thiết thì `model.predict` báo lỗi kèm lời nhắc (ví dụ: đứng lùi ra).",``,`Đã có sẵn ${e.mean.length} con số tọa độ đã chuẩn hóa? Gọi \`model.predictFeatures(dacTrung)\`.`,``]}var m={text:`phân loại câu`,audio:`phân loại âm thanh`,pose:`phân loại tư thế`};function h(e,t){let i=e.kind===`tabular`?e.task===`classification`?`phân loại "${e.target}"`:`dự đoán số "${e.target}"`:m[e.kind],a=e.kind===`text`||e.kind===`tabular`,u=e.classNames.length>0?[`- **Các lớp:** ${e.classNames.map((t,n)=>`${t} (\`${e.classSlugs[n]}\`)`).join(`, `)}`]:[],h=n(e)?e.kind===`audio`?`**Lưu ý quyền riêng tư:** gói không chứa âm thanh gốc, nhưng mô hình k-NN chứa 160 con số (ảnh phổ thu gọn) của từng đoạn âm thanh Huấn luyện. Chỉ chia sẻ nếu người thu âm đồng ý.`:e.kind===`pose`?`**Lưu ý quyền riêng tư:** gói không chứa ảnh hay video, nhưng mô hình k-NN chứa tọa độ khớp (đã chuẩn hóa) của từng tư thế Huấn luyện. Chỉ chia sẻ nếu người tạo dáng đồng ý.`:`**Lưu ý quyền riêng tư:** mô hình k-NN chứa toàn bộ các dòng dữ liệu Huấn luyện (đã mã hóa). Chỉ chia sẻ gói này nếu dữ liệu đó được phép công khai.`:e.kind===`text`?`**Lưu ý quyền riêng tư:** gói không chứa câu gốc, nhưng bộ từ vựng được lấy từ các câu Huấn luyện.`:e.kind===`audio`?`**Quyền riêng tư:** gói chỉ chứa các tham số của mô hình, không chứa âm thanh gốc nào.`:e.kind===`pose`?`**Quyền riêng tư:** gói chỉ chứa các tham số của mô hình, không chứa ảnh hay video nào.`:`**Quyền riêng tư:** gói chỉ chứa các tham số của mô hình, không chứa dòng dữ liệu gốc nào.`;return[`# ${e.project} — mô hình xuất từ LUP Machine`,``,`- **Bài toán:** ${i}`,`- **Mô hình:** ${r[e.model.type]}`,...u,`- **Kết quả lúc xuất:** ${o(e)}`,`- **Xuất lúc:** ${e.createdAt} từ LUP Machine ${e.appVersion}`,``,`## Các tệp trong gói`,``,`| Tệp | Dùng để |`,`|---|---|`,"| `index.html` | Bấm đúp để mở và thử mô hình ngay (không cần mạng); nút **Trình chiếu** phóng to kết quả cho máy chiếu |","| `lup-ui.css` | Giao diện của `index.html` |","| `lup-model.json` | Toàn bộ con số của mô hình (định dạng lup-model, phiên bản 1) |","| `lup-runtime.js` | Thư viện JavaScript chạy mô hình (không phụ thuộc gì) |","| `model-data.js` | Mô hình dưới dạng tệp JavaScript, để `index.html` mở được trực tiếp từ máy |",...e.kind===`pose`?["| `lup-vision.js` | Thư viện nhận dạng khớp trên ảnh / camera (kèm TensorFlow.js) |","| `detector-data.js` | Mô hình nhận dạng khớp (của Google, giấy phép Apache-2.0 — xem `NOTICE.txt`) |"]:[],`| \`examples/\` | ${a?`Mã mẫu JavaScript, Python và `:`Mã `}mẫu cho micro:bit, Yolo:Bit, Arduino |`,'| `HUONG-DAN-MACH.md` | Gửi kết quả tới micro:bit, Yolo:Bit, Arduino, ESP32 qua cáp USB hoặc Bluetooth (nút "Kết nối mạch", "Kết nối Bluetooth" trong `index.html`); có mục mô hình chạy ngay trên mạch nếu có `examples/tren-mach/` |',``,`## Mô hình gồm những gì`,``,...s(e),``,`## Dùng trong trang web của em`,``,"```html",`<script src="lup-runtime.js"><\/script>`,`<script src="model-data.js"><\/script>`,`<script>`,`  const model = LUP.load(LUP_MODEL);`,`  const ketQua = ${c(e)};`,`  console.log(ketQua.label ?? ketQua.value); // ketQua.slug là tên không dấu`,`<\/script>`,"```",``,...e.kind===`text`||e.kind===`tabular`?d(e):e.kind===`pose`?p(e):f(),`## Giới hạn`,``,`- Mô hình chỉ đáng tin với dữ liệu **giống** dữ liệu lúc huấn luyện. Dữ liệu khác hẳn (từ lạ, giá trị ngoài khoảng) có thể cho kết quả sai mà vẫn rất "tự tin".`,`- Phần trăm là mức tự tin của mô hình, không phải xác suất đúng thật.`,``,h,``,...l(t),``,`## Giấy phép`,``,"`lup-runtime.js` và `examples/` theo giấy phép MIT của LUP Machine (https://lupmachine.com). Xem `NOTICE.txt`.",``].join(`
`)}var g=`/* Giao diện chung của các trang index.html trong gói mô hình LUP Machine (cùng bảng màu với ứng dụng). */
:root {
  color-scheme: light dark;
  --lup-paper: #f7f5ef;
  --lup-surface: #fffdf8;
  --lup-ink: #1b2433;
  --lup-muted: #5b6474;
  --lup-rule: #d9d4c7;
  --lup-grid: rgb(29 78 216 / 0.06);
  --lup-primary: #1d4ed8;
  --lup-primary-ink: #fff;
  --lup-accent: #0f766e;
  --lup-warning: #b45309;
  --lup-danger: #b91c1c;
  --lup-ok: #15803d;
  --lup-radius: 0.875rem;
  --lup-shadow: 0 1px 2px rgb(27 36 51 / 0.06), 0 8px 24px -12px rgb(27 36 51 / 0.18);
  --lup-font: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  --lup-display: 'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif;
  --lup-mono: ui-monospace, 'Cascadia Mono', 'SF Mono', Menlo, Consolas, monospace;
}
@media (prefers-color-scheme: dark) {
  :root {
    --lup-paper: #0e1420;
    --lup-surface: #141c2b;
    --lup-ink: #e6e2d6;
    --lup-muted: #9aa3b2;
    --lup-rule: #263248;
    --lup-grid: rgb(96 165 250 / 0.07);
    --lup-primary: #7aa7ff;
    --lup-primary-ink: #0e1420;
    --lup-accent: #4fd1c5;
    --lup-warning: #f6b94a;
    --lup-danger: #f87171;
    --lup-ok: #4ade80;
    --lup-shadow: 0 1px 2px rgb(0 0 0 / 0.3), 0 8px 24px -12px rgb(0 0 0 / 0.6);
  }
}

* { box-sizing: border-box; }
html { background: var(--lup-paper); }
body {
  margin: 0;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  font: 16px/1.55 var(--lup-font);
  color: var(--lup-ink);
  background-color: var(--lup-paper);
  background-image: linear-gradient(var(--lup-grid) 1px, transparent 1px), linear-gradient(90deg, var(--lup-grid) 1px, transparent 1px);
  background-size: 24px 24px;
}
h1, h2, p { margin: 0; }

/* Đầu trang */
.lup-top {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem clamp(1rem, 4vw, 2.5rem);
  background: color-mix(in srgb, var(--lup-paper) 88%, transparent);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--lup-rule);
}
.lup-brand { display: flex; align-items: center; gap: 0.75rem; min-width: 0; }
.lup-logo { font: 700 1.25rem/1 var(--lup-display); white-space: nowrap; }
.lup-logo b { color: var(--lup-primary); }
.lup-chip {
  padding: 0.15rem 0.6rem;
  border: 1px solid var(--lup-rule);
  border-radius: 999px;
  font-size: 0.8rem;
  color: var(--lup-muted);
  white-space: nowrap;
}

/* Bố cục */
.lup-main { flex: 1; width: 100%; max-width: 72rem; margin: 0 auto; padding: clamp(1rem, 3vw, 2rem) clamp(1rem, 4vw, 2.5rem); }
.lup-intro { margin-bottom: 1.25rem; }
.lup-intro h1 { font: 700 clamp(1.75rem, 4vw, 2.5rem)/1.15 var(--lup-display); overflow-wrap: anywhere; }
.lup-intro p { margin-top: 0.35rem; }
.lup-grid { display: grid; gap: 1.25rem; align-items: start; }
@media (min-width: 56rem) {
  .lup-grid { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); }
}
.lup-side { display: grid; gap: 1.25rem; }
.lup-panel {
  display: grid;
  gap: 0.75rem;
  padding: 1.25rem;
  background: var(--lup-surface);
  border: 1px solid var(--lup-rule);
  border-radius: var(--lup-radius);
  box-shadow: var(--lup-shadow);
}
.lup-label {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--lup-muted);
}
.lup-muted { color: var(--lup-muted); font-size: 0.9rem; }
.lup-foot { padding: 1.25rem clamp(1rem, 4vw, 2.5rem) 2rem; text-align: center; font-size: 0.85rem; color: var(--lup-muted); }
.lup-foot p + p { margin-top: 0.25rem; }

/* Nút, ô nhập */
.lup-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
[hidden] { display: none !important; }
.lup-btn, button, .file {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  font: 600 0.95rem/1.2 var(--lup-font);
  padding: 0.6rem 1.1rem;
  border: 1px solid transparent;
  border-radius: 0.6rem;
  background: var(--lup-primary);
  color: var(--lup-primary-ink);
  cursor: pointer;
  position: relative;
  transition: filter 0.15s, transform 0.05s;
}
.lup-btn:hover, button:hover, .file:hover { filter: brightness(1.08); }
.lup-btn:active, button:active { transform: translateY(1px); }
.lup-btn-ghost, .file { background: transparent; color: var(--lup-ink); border-color: var(--lup-rule); }
button:disabled, .file.disabled, .file:has(input:disabled) { opacity: 0.5; cursor: default; filter: none; }
button:focus-visible, .file:focus-within, input:focus-visible, select:focus-visible, textarea:focus-visible {
  outline: 3px solid color-mix(in srgb, var(--lup-primary) 55%, transparent);
  outline-offset: 2px;
}
.file input { position: absolute; width: 1px; height: 1px; opacity: 0; }
form label { display: block; margin: 0.6rem 0 0.25rem; font-weight: 600; font-size: 0.9rem; }
input, select, textarea {
  width: 100%;
  font: inherit;
  padding: 0.55rem 0.7rem;
  color: inherit;
  background: var(--lup-paper);
  border: 1px solid var(--lup-rule);
  border-radius: 0.6rem;
}
textarea { min-height: 6rem; resize: vertical; }
form button[type='submit'] { margin-top: 1rem; }
.lup-sensor-hint { margin: 0.75rem 0 0; font-size: 0.85rem; }
.lup-sensor-hint code { font-family: var(--lup-mono, ui-monospace, monospace); }

/* Khung camera / ảnh */
.view, .lup-stage {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  max-width: 30rem;
  border-radius: 0.75rem;
  background: color-mix(in srgb, var(--lup-rule) 45%, transparent);
  overflow: hidden;
  display: grid;
  place-items: center;
}
.view:empty::after { content: 'Chưa có hình'; color: var(--lup-muted); font-size: 0.9rem; }
.view video, .view img { width: 100%; height: 100%; object-fit: cover; }
.view video { transform: scaleX(-1); }
canvas.lup-canvas { display: block; width: 100%; max-width: 40rem; height: auto; border-radius: 0.75rem; background: color-mix(in srgb, var(--lup-rule) 45%, transparent); }

/* Thẻ kết quả */
.lup-result-panel { border-top: 6px solid var(--lup-class, var(--lup-rule)); transition: border-color 0.2s; }
.lup-result { font-size: 1.1rem; font-weight: 600; min-height: 2.4rem; overflow-wrap: anywhere; }
.lup-result-kicker { display: block; font-size: 0.85rem; font-weight: 600; color: var(--lup-muted); }
.lup-result-label { display: inline; font: 700 clamp(2rem, 5vw, 3rem)/1.1 var(--lup-display); color: var(--lup-class, var(--lup-ink)); }
.lup-result-confidence { font-family: var(--lup-mono); font-size: 1.1rem; color: var(--lup-muted); margin-left: 0.25rem; }
.lup-result.is-muted { color: var(--lup-muted); font-weight: 500; }
.lup-result.is-hint { color: var(--lup-warning); }
.lup-result.is-error { color: var(--lup-danger); }
.lup-bars { display: grid; gap: 0.45rem; }
.lup-bar { display: grid; grid-template-columns: minmax(6rem, 10rem) 1fr 3.25rem; gap: 0.6rem; align-items: center; font-size: 0.92rem; }
.lup-bar.is-top { font-weight: 700; }
.lup-bar-name { display: flex; align-items: center; gap: 0.4rem; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lup-swatch { flex: none; width: 0.7rem; height: 0.7rem; border-radius: 0.2rem; }
.lup-bar-track { height: 0.8rem; border-radius: 999px; background: color-mix(in srgb, var(--lup-rule) 60%, transparent); overflow: hidden; }
.lup-bar-fill { display: block; height: 100%; border-radius: 999px; transition: width 0.15s ease-out; }
.lup-bar-value { text-align: right; font-family: var(--lup-mono); }

/* Gửi tới mạch */
.lup-serial-title { display: flex; align-items: center; gap: 0.5rem; font-size: 1rem; }
.lup-dot { width: 0.7rem; height: 0.7rem; border-radius: 50%; background: var(--lup-muted); box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 0%, transparent); }
[data-state='connecting'] .lup-dot, [data-state='waiting'] .lup-dot { background: var(--lup-warning); animation: lup-pulse 1s infinite; }
[data-state='sent'] .lup-dot { background: var(--lup-ok); }
[data-state='failed'] .lup-dot, [data-state='lost'] .lup-dot { background: var(--lup-danger); }
[data-state='lost'] [role='status'], [data-state='failed'] [role='status'] { color: var(--lup-danger); }
@keyframes lup-pulse { 50% { opacity: 0.35; } }
.lup-serial > button { justify-self: start; }

/* Chế độ trình chiếu: kết quả và khung hình thật lớn, ẩn phần phụ */
.lup-presenting .lup-chip, .lup-presenting .lup-intro p, .lup-presenting .lup-foot, .lup-presenting .lup-hide-present { display: none; }
.lup-presenting .lup-main { max-width: none; }
.lup-presenting .lup-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.lup-presenting .view { max-width: min(100%, 72vh); }
.lup-presenting canvas.lup-canvas { max-width: none; max-height: 72vh; width: auto; margin: 0 auto; }
.lup-presenting .lup-result-label { font-size: clamp(3rem, 9vw, 8rem); }
.lup-presenting .lup-result-confidence { font-size: clamp(1.25rem, 3vw, 2.5rem); }
.lup-presenting .lup-bar { font-size: 1.15rem; }
.lup-presenting .lup-bar-track { height: 1.1rem; }
@media (max-width: 56rem) {
  .lup-presenting .lup-grid { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  * { transition: none !important; animation: none !important; }
}
@media (prefers-color-scheme: dark) {
  /* Màu lớp (Okabe–Ito) hơi tối trên nền tối: pha sáng cho chữ kết quả dễ đọc. */
  .lup-result-label { color: color-mix(in srgb, var(--lup-class, var(--lup-ink)) 65%, white); }
}
.lup-top button { white-space: nowrap; }
@media (max-width: 30rem) {
  .lup-chip { display: none; }
}

/* Gửi tới mạch: cách gửi, gửi thử, nhật ký */
.lup-serial-more { border-top: 1px dashed var(--lup-rule); padding-top: 0.6rem; }
.lup-serial-more summary { cursor: pointer; font-size: 0.9rem; font-weight: 600; color: var(--lup-primary); }
.lup-serial-more[open] summary { margin-bottom: 0.6rem; }
.lup-serial-settings { display: grid; gap: 0.35rem; margin-bottom: 0.75rem; }
.lup-serial-settings label { font-size: 0.85rem; font-weight: 600; margin-top: 0.35rem; }
.lup-serial-settings input[type='range'] { padding: 0; accent-color: var(--lup-primary); background: transparent; border: 0; }
.lup-serial-tests { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; margin-bottom: 0.75rem; }
.lup-btn-small { padding: 0.3rem 0.65rem; font: 600 0.8rem/1.2 var(--lup-mono); }
.lup-serial-log { list-style: none; margin: 0; padding: 0.5rem 0.6rem; min-height: 2.25rem; max-height: 12rem; overflow-y: auto; border-radius: 0.5rem; background: color-mix(in srgb, var(--lup-rule) 30%, transparent); font-size: 0.85rem; }
.lup-serial-log:empty::before { content: 'Chưa có dòng nào.'; color: var(--lup-muted); }
.lup-serial-log li { display: flex; gap: 0.5rem; align-items: baseline; }
.lup-serial-log li + li { margin-top: 0.2rem; }
.lup-serial-dir { flex: none; width: 3.5rem; font-size: 0.75rem; color: var(--lup-muted); }
.lup-serial-log .is-in code { color: var(--lup-accent); }
.lup-serial-log code { font-family: var(--lup-mono); overflow-wrap: anywhere; }
.lup-presenting .lup-serial-more { display: none; }
`;export{h as i,u as n,l as r,g as t};
//# sourceMappingURL=lup-ui-NyhX4l9o.js.map