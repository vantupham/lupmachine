// Chạy mô hình xuất từ LUP Machine bằng Node.js (từ thư mục gốc của gói):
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
