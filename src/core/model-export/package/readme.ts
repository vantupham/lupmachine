/** README.md tiếng Việt đặt trong gói mô hình: mô hình gồm những gì, dùng thế nào, giới hạn ra sao. */
import { MODEL_CARD_TEXT_FIELDS, type ModelCardFields } from '@/storage/schemas/model-card';
import { containsTrainingData } from '../export-model';
import { encodedWidth, type ModelFile } from '../schema';

const MODEL_NAMES: Readonly<Record<ModelFile['model']['type'], string>> = {
  'naive-bayes': 'Naive Bayes (đếm từ)',
  logistic: 'hồi quy logistic',
  tree: 'cây quyết định',
  knn: 'k láng giềng gần nhất (k-NN)',
  linear: 'hồi quy tuyến tính',
  'knn-regression': 'k-NN hồi quy',
};

const CARD_TITLES: Readonly<Record<(typeof MODEL_CARD_TEXT_FIELDS)[number], string>> = {
  purpose: 'Mô hình dùng để làm gì',
  data: 'Dữ liệu từ đâu',
  performance: 'Làm tốt đến đâu',
  limitations: 'Khi nào dễ sai',
  affected: 'Ai bị ảnh hưởng',
  misuse: 'Không nên dùng để làm gì',
};

function percent(v: number): string {
  return `${Math.round(v * 100)} %`;
}

function metricLine(file: ModelFile): string {
  const { metric, train, test } = file.metrics;
  if (metric === 'accuracy') {
    return `Độ chính xác: ${train === null ? '—' : percent(train)} trên tập Huấn luyện, ${test === null ? '—' : percent(test)} trên tập Kiểm tra.`;
  }
  const r2 = (v: number | null) => (v === null ? '—' : v.toFixed(2).replace('.', ','));
  return `R² (1 = dự đoán hoàn hảo): ${r2(train)} trên tập Huấn luyện, ${r2(test)} trên tập Kiểm tra.`;
}

/** Mô hình gồm những con số nào — giải thích ngắn cho học sinh. */
function contents(file: ModelFile): string[] {
  const m = file.model;
  if (file.kind === 'text') {
    const words = `${file.vocabulary.length.toLocaleString('vi')} từ / cụm từ`;
    return m.type === 'naive-bayes'
      ? [`- Bộ từ vựng ${words} lấy từ các câu Huấn luyện.`, '- Với mỗi lớp: log xác suất ban đầu của lớp, và log xác suất gặp từng từ trong lớp đó.', '- Dự đoán = cộng log xác suất các từ trong câu, rồi đổi thành phần trăm (softmax).']
      : [`- Bộ từ vựng ${words} và độ hiếm (idf) của từng từ.`, '- Một trọng số cho mỗi từ (và mỗi lớp): từ có trọng số dương đẩy câu về lớp đó.', '- Dự đoán = biến câu thành vector TF-IDF, nhân với trọng số, cộng hệ số tự do, rồi đổi thành phần trăm.'];
  }
  if (file.kind === 'audio') {
    const shared = '- Cách biến âm thanh thành số: lấy 1 giây (16 kHz) bắt đầu ngay trước chỗ có tiếng, tính ảnh phổ mel 40 dải tần, rồi lấy trung bình độ to (dB) của mỗi dải trong 4 phần tư thời gian → 160 con số.';
    const audioModel = file.model;
    return audioModel.type === 'logistic'
      ? [shared, '- Trung bình và độ lệch chuẩn của 160 con số trên tập Huấn luyện (để chuẩn hóa).', '- Một trọng số cho mỗi con số (và mỗi lớp) cùng hệ số tự do.']
      : [shared, `- k = ${audioModel.k} và 160 con số của TOÀN BỘ ${audioModel.points.length} đoạn âm thanh Huấn luyện: k-NN "học" bằng cách nhớ dữ liệu.`];
  }
  if (file.kind === 'pose') {
    const joints = file.pose === 'body' ? '17 khớp cơ thể (MoveNet)' : '21 điểm mốc bàn tay (MediaPipe Hand Landmark)';
    const origin = file.pose === 'body' ? 'gốc ở giữa hai hông, đơn vị là chiều dài thân (giữa vai → giữa hông)' : 'gốc ở cổ tay, đơn vị là khoảng cách cổ tay → gốc ngón giữa';
    const width = file.mean.length;
    const shared = `- Cách biến tư thế thành số: tọa độ ${joints}, đổi về ${origin} → ${width} con số (x, y của từng khớp; khớp không thấy rõ là 0).`;
    const poseModel = file.model;
    return poseModel.type === 'logistic'
      ? [shared, `- Trung bình và độ lệch chuẩn của ${width} con số trên tập Huấn luyện (để chuẩn hóa).`, '- Một trọng số cho mỗi con số (và mỗi lớp) cùng hệ số tự do.']
      : [shared, `- k = ${poseModel.k} và ${width} con số của TOÀN BỘ ${poseModel.points.length} tư thế Huấn luyện: k-NN "học" bằng cách nhớ dữ liệu.`];
  }
  const cols = `${file.columns.length} cột đầu vào (${encodedWidth(file.columns)} con số sau khi mã hóa)`;
  const shared = `- Cách biến dữ liệu thành số: ${cols}. Cột số được chuẩn hóa bằng trung bình và độ lệch chuẩn của tập Huấn luyện; cột chữ thành các cột 0/1.`;
  switch (m.type) {
    case 'tree':
      return [shared, `- ${m.nodes.length} nút của cây: mỗi nút hỏi "cột này ≤ ngưỡng?"; nút lá cho biết số mẫu mỗi lớp. Xem thêm \`examples/tree.js\` và \`examples/tree.py\`.`];
    case 'logistic':
      return [shared, '- Một trọng số cho mỗi cột (và mỗi lớp) cùng hệ số tự do.'];
    case 'linear':
      return [shared, '- Công thức y = a₁·x₁ + a₂·x₂ + … + b với các hệ số a và b đã học (tính trên giá trị gốc).'];
    case 'knn':
    case 'knn-regression':
      return [shared, `- k = ${m.k} và TOÀN BỘ ${m.points.length} dòng của tập Huấn luyện (đã mã hóa): k-NN "học" bằng cách nhớ dữ liệu.`];
    default:
      return [];
  }
}

/** Lời gọi mẫu viết được giống hệt nhau trong JavaScript và Python (khóa, chuỗi đặt trong ngoặc kép kiểu JSON). */
function predictCall(file: ModelFile): string {
  if (file.kind === 'text') return 'model.predict("Câu cần phân loại")';
  if (file.kind === 'audio') return 'model.predict(amThanh)';
  if (file.kind === 'pose') return 'model.predict(cacKhop)';
  const fields = file.columns.map((c) => `${JSON.stringify(c.name)}: ${c.kind === 'numeric' ? String(Number(c.mean.toFixed(2))) : JSON.stringify(c.categories[0])}`);
  return `model.predict({${fields.join(', ')}})`;
}

export function modelCardSection(card: ModelCardFields | null): string[] {
  const answered = MODEL_CARD_TEXT_FIELDS.filter((f) => card && card[f].trim() !== '');
  if (!card || answered.length === 0) return ['## Thẻ mô hình', '', 'Thẻ mô hình chưa được điền. Quay lại LUP Machine để ghi mô hình dùng làm gì, dữ liệu từ đâu, khi nào dễ sai.'];
  return ['## Thẻ mô hình', '', ...(card.authors.trim() ? [`Người làm: ${card.authors.trim()}`, ''] : []), 'Xem đầy đủ trong `model-card.md`.'];
}

export function modelCardMarkdown(project: string, card: ModelCardFields): string {
  const lines = [`# Thẻ mô hình — ${project}`, ''];
  if (card.authors.trim()) lines.push(`**Người làm:** ${card.authors.trim()}`, '');
  for (const field of MODEL_CARD_TEXT_FIELDS) {
    lines.push(`## ${CARD_TITLES[field]}`, '', card[field].trim() || '_(chưa điền)_', '');
  }
  return lines.join('\n');
}

/** Node.js và Python (văn bản, bảng số). */
function codeSections(file: ModelFile): string[] {
  return [
    'Với Node.js: `node examples/predict.js` (xem chú thích trong tệp).',
    '',
    '## Dùng bằng Python',
    '',
    'Chép `examples/predict.py` ra cạnh `lup-model.json`, rồi chạy `python predict.py`. Không cần cài thêm thư viện nào. Trong chương trình riêng:',
    '',
    '```python',
    'from predict import load_model',
    'model = load_model("lup-model.json")',
    `print(${predictCall(file)})`,
    '```',
    '',
  ];
}

function audioSection(): string[] {
  return [
    '`amThanh` là âm thanh **một kênh, 16 kHz** (16.000 số mỗi giây, từ −1 đến 1), dài bao nhiêu cũng được: mô hình tự lấy 1 giây bắt đầu ngay trước chỗ có tiếng, giống LUP Machine.',
    'Thu âm bằng micro: tạo `new AudioContext()`, ghi khoảng 1,5 giây, rồi đổi về 16 kHz bằng `OfflineAudioContext` (xem mã trong `index.html`).',
    '',
    'Đã có sẵn 160 con số đặc trưng? Gọi `model.predictFeatures(dacTrung)`.',
    '',
  ];
}

function poseSection(file: Extract<ModelFile, { kind: 'pose' }>): string[] {
  const count = file.mean.length / 2;
  const hand = file.pose === 'hand';
  return [
    `\`cacKhop\` là mảng ${count} điểm \`{ x, y, score }\` (tọa độ theo pixel, độ tin cậy 0–1) do **đúng** mô hình \`${file.detector}\` trả về, theo đúng thứ tự của mô hình đó.`,
    '',
    '### Lấy các khớp từ camera',
    '',
    '`lup-vision.js` (kèm TensorFlow.js) chạy mô hình nhận dạng khớp trong `detector-data.js`, giống hệt LUP Machine:',
    '',
    '```html',
    '<video id="camera" autoplay muted playsinline></video>',
    '<script src="lup-runtime.js"></script>',
    '<script src="lup-vision.js"></script>',
    '<script src="model-data.js"></script>',
    '<script src="detector-data.js"></script>',
    '<script>',
    '  const model = LUP.load(LUP_MODEL);',
    '  LUPVision.loadPoseDetector(LUP_POSE_DETECTOR).then(async (detector) => {',
    "    // ... bật camera cho thẻ video (navigator.mediaDevices.getUserMedia), rồi lặp lại:",
    `    const { keypoints } = await detector.detect(camera, { mirror: true${hand ? ', guide: true' : ''} });`,
    '    try { console.log(model.predict(keypoints).label); } catch (loi) { console.log(loi.message); /* không thấy rõ khớp */ }',
    '  });',
    '</script>',
    '```',
    '',
    '- `mirror: true` lật khung hình như gương, giống camera trong LUP Machine.',
    ...(hand ? ['- `guide: true`: mô hình bàn tay chỉ nhìn ô vuông giữa khung (cạnh bằng 70% cạnh ngắn), như khung hướng dẫn trong LUP Machine. Với ảnh tải lên thì bỏ `guide` để nhìn cả ảnh.'] : []),
    '- Không thấy rõ các khớp cần thiết thì `model.predict` báo lỗi kèm lời nhắc (ví dụ: đứng lùi ra).',
    '',
    `Đã có sẵn ${file.mean.length} con số tọa độ đã chuẩn hóa? Gọi \`model.predictFeatures(dacTrung)\`.`,
    '',
  ];
}

const TASK_NAMES = { text: 'phân loại câu', audio: 'phân loại âm thanh', pose: 'phân loại tư thế' } as const;

export function readmeMarkdown(file: ModelFile, card: ModelCardFields | null): string {
  const task =
    file.kind !== 'tabular' ? TASK_NAMES[file.kind] : file.task === 'classification' ? `phân loại "${file.target}"` : `dự đoán số "${file.target}"`;
  const hasCodeExamples = file.kind === 'text' || file.kind === 'tabular';
  const classes = file.classNames.length > 0 ? [`- **Các lớp:** ${file.classNames.map((c, i) => `${c} (\`${file.classSlugs[i]}\`)`).join(', ')}`] : [];
  const privacy = containsTrainingData(file)
    ? file.kind === 'audio'
      ? '**Lưu ý quyền riêng tư:** gói không chứa âm thanh gốc, nhưng mô hình k-NN chứa 160 con số (ảnh phổ thu gọn) của từng đoạn âm thanh Huấn luyện. Chỉ chia sẻ nếu người thu âm đồng ý.'
      : file.kind === 'pose'
        ? '**Lưu ý quyền riêng tư:** gói không chứa ảnh hay video, nhưng mô hình k-NN chứa tọa độ khớp (đã chuẩn hóa) của từng tư thế Huấn luyện. Chỉ chia sẻ nếu người tạo dáng đồng ý.'
        : '**Lưu ý quyền riêng tư:** mô hình k-NN chứa toàn bộ các dòng dữ liệu Huấn luyện (đã mã hóa). Chỉ chia sẻ gói này nếu dữ liệu đó được phép công khai.'
    : file.kind === 'text'
      ? '**Lưu ý quyền riêng tư:** gói không chứa câu gốc, nhưng bộ từ vựng được lấy từ các câu Huấn luyện.'
      : file.kind === 'audio'
        ? '**Quyền riêng tư:** gói chỉ chứa các tham số của mô hình, không chứa âm thanh gốc nào.'
        : file.kind === 'pose'
          ? '**Quyền riêng tư:** gói chỉ chứa các tham số của mô hình, không chứa ảnh hay video nào.'
        : '**Quyền riêng tư:** gói chỉ chứa các tham số của mô hình, không chứa dòng dữ liệu gốc nào.';
  return [
    `# ${file.project} — mô hình xuất từ LUP Machine`,
    '',
    `- **Bài toán:** ${task}`,
    `- **Mô hình:** ${MODEL_NAMES[file.model.type]}`,
    ...classes,
    `- **Kết quả lúc xuất:** ${metricLine(file)}`,
    `- **Xuất lúc:** ${file.createdAt} từ LUP Machine ${file.appVersion}`,
    '',
    '## Các tệp trong gói',
    '',
    '| Tệp | Dùng để |',
    '|---|---|',
    '| `index.html` | Bấm đúp để mở và thử mô hình ngay (không cần mạng) |',
    '| `lup-model.json` | Toàn bộ con số của mô hình (định dạng lup-model, phiên bản 1) |',
    '| `lup-runtime.js` | Thư viện JavaScript chạy mô hình (không phụ thuộc gì) |',
    '| `model-data.js` | Mô hình dưới dạng tệp JavaScript, để `index.html` mở được trực tiếp từ máy |',
    ...(file.kind === 'pose'
      ? ['| `lup-vision.js` | Thư viện nhận dạng khớp trên ảnh / camera (kèm TensorFlow.js) |', '| `detector-data.js` | Mô hình nhận dạng khớp (của Google, giấy phép Apache-2.0 — xem `NOTICE.txt`) |']
      : []),
    `| \`examples/\` | ${hasCodeExamples ? 'Mã mẫu JavaScript, Python và ' : 'Mã '}mẫu cho micro:bit, Yolo:Bit, Arduino |`,
    '| `HUONG-DAN-MACH.md` | Gửi kết quả tới micro:bit, Yolo:Bit, Arduino qua cáp USB (nút "Kết nối mạch" trong `index.html`) |',
    '',
    '## Mô hình gồm những gì',
    '',
    ...contents(file),
    '',
    '## Dùng trong trang web của em',
    '',
    '```html',
    '<script src="lup-runtime.js"></script>',
    '<script src="model-data.js"></script>',
    '<script>',
    '  const model = LUP.load(LUP_MODEL);',
    `  const ketQua = ${predictCall(file)};`,
    "  console.log(ketQua.label ?? ketQua.value); // ketQua.slug là tên không dấu",
    '</script>',
    '```',
    '',
    ...(file.kind === 'text' || file.kind === 'tabular' ? codeSections(file) : file.kind === 'pose' ? poseSection(file) : audioSection()),
    '## Giới hạn',
    '',
    '- Mô hình chỉ đáng tin với dữ liệu **giống** dữ liệu lúc huấn luyện. Dữ liệu khác hẳn (từ lạ, giá trị ngoài khoảng) có thể cho kết quả sai mà vẫn rất "tự tin".',
    '- Phần trăm là mức tự tin của mô hình, không phải xác suất đúng thật.',
    '',
    privacy,
    '',
    ...modelCardSection(card),
    '',
    '## Giấy phép',
    '',
    '`lup-runtime.js` và `examples/` theo giấy phép MIT của LUP Machine (https://github.com/vantupham/lupmachine). Xem `NOTICE.txt`.',
    '',
  ].join('\n');
}
