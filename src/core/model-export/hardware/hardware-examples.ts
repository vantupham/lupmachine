/**
 * Mã mẫu cho mạch nhận kết quả từ index.html qua cổng Serial (115200 baud, mỗi kết quả một dòng):
 * micro:bit (MakeCode), Yolo:Bit / OhStem (MicroPython), Arduino. Trong mã chỉ dùng tên lớp KHÔNG DẤU
 * (chữ thường, số, gạch dưới) nên không thể làm hỏng cú pháp; tên có dấu chỉ nằm trong tệp hướng dẫn .md.
 */
import { MAX_SLUG_LENGTH } from '../class-slug';

export interface HardwareTarget {
  readonly project: string;
  /** Tên lớp và tên không dấu, cùng thứ tự; rỗng nếu mô hình dự đoán số. */
  readonly classNames: readonly string[];
  readonly classSlugs: readonly string[];
}

const SAFE_SLUG = new RegExp(`^[a-z0-9_]{1,${MAX_SLUG_LENGTH}}$`);

function checkSlugs(target: HardwareTarget): readonly string[] {
  if (target.classSlugs.length !== target.classNames.length || !target.classSlugs.every((s) => SAFE_SLUG.test(s))) {
    throw new Error('Tên lớp không dấu không hợp lệ');
  }
  return target.classSlugs;
}

function makecode(slugs: readonly string[]): string {
  const handle =
    slugs.length === 0
      ? ['    // Mô hình dự đoán số: hiện con số nhận được', '    basic.showString(ketQua)']
      : slugs.flatMap((slug, i) => [`    ${i === 0 ? 'if' : '} else if'} (ketQua == "${slug}") {`, `        basic.showNumber(${i + 1})`]).concat('    }');
  return [
    '// micro:bit — dán vào https://makecode.microbit.org (chọn JavaScript), tải về micro:bit.',
    '// Nhận kết quả từ index.html (nút "Kết nối mạch") qua cáp USB, 115200 baud.',
    'serial.redirectToUSB()',
    'serial.setBaudRate(BaudRate.BaudRate115200)',
    'serial.onDataReceived(serial.delimiters(Delimiters.NewLine), function () {',
    '    let ketQua = serial.readUntil(serial.delimiters(Delimiters.NewLine))',
    ...handle,
    '})',
    'basic.showIcon(IconNames.Yes)',
    '',
  ].join('\n');
}

function yolobit(slugs: readonly string[]): string {
  const handle =
    slugs.length === 0
      ? ['    # Mô hình dự đoán số: cuộn con số nhận được', '    display.scroll(ket_qua)']
      : slugs.flatMap((slug, i) => [`    ${i === 0 ? 'if' : 'elif'} ket_qua == "${slug}":`, `        display.scroll("${i + 1}")`]);
  return [
    '# Yolo:Bit (OhStem) — MicroPython. Nạp chương trình bằng app.ohstem.vn rồi NGẮT kết nối ở OhStem,',
    '# sau đó bấm "Kết nối mạch" trong index.html và chọn cổng của Yolo:Bit (115200 baud).',
    'import sys',
    'from yolobit import *',
    '',
    '',
    'def xu_ly(ket_qua):',
    ...handle,
    '',
    '',
    'while True:',
    '    dong = sys.stdin.readline().strip()',
    '    if dong:',
    '        xu_ly(dong)',
    '',
  ].join('\n');
}

function arduino(slugs: readonly string[]): string {
  const handle =
    slugs.length === 0
      ? [
          '    // Mô hình dự đoán số: bật đèn khi giá trị lớn hơn NGUONG (sửa cho hợp)',
          '    float giaTri = ketQua.toFloat();',
          '    digitalWrite(LED_BUILTIN, giaTri > NGUONG ? HIGH : LOW);',
        ]
      : slugs.flatMap((slug, i) => [`    ${i === 0 ? 'if' : '} else if'} (ketQua == "${slug}") {`, `      nhayDen(${i + 1});`]).concat('    }');
  return [
    '// Arduino (Uno, Nano, ESP32…) — mở bằng Arduino IDE, nạp vào mạch rồi ĐÓNG Serial Monitor,',
    '// sau đó bấm "Kết nối mạch" trong index.html và chọn cổng của Arduino (115200 baud).',
    ...(slugs.length === 0 ? ['const float NGUONG = 0;'] : []),
    '',
    'void setup() {',
    '  Serial.begin(115200);',
    '  pinMode(LED_BUILTIN, OUTPUT);',
    '}',
    '',
    ...(slugs.length === 0
      ? []
      : [
          '// Nháy đèn trên mạch `lan` lần: lớp thứ 1 nháy 1 lần, lớp thứ 2 nháy 2 lần…',
          'void nhayDen(int lan) {',
          '  for (int i = 0; i < lan; i++) {',
          '    digitalWrite(LED_BUILTIN, HIGH);',
          '    delay(150);',
          '    digitalWrite(LED_BUILTIN, LOW);',
          '    delay(150);',
          '  }',
          '}',
          '',
        ]),
    'void loop() {',
    '  if (Serial.available() > 0) {',
    '    // Đọc hết các dòng đang chờ, chỉ xử lý dòng MỚI NHẤT (kết quả có thể đổi nhanh hơn đèn kịp nháy).',
    "    String ketQua = Serial.readStringUntil('\\n');",
    "    while (Serial.available() > 0) ketQua = Serial.readStringUntil('\\n');",
    '    ketQua.trim();',
    ...handle,
    '  }',
    '}',
    '',
  ].join('\n');
}

/** Chữ an toàn để đặt vào bảng / tiêu đề Markdown: một dòng, không có ký tự điều khiển, | được thoát. */
function mdText(text: string): string {
  const oneLine = [...text].map((c) => (c.charCodeAt(0) < 0x20 || c.charCodeAt(0) === 0x7f ? ' ' : c)).join('');
  return oneLine.replace(/ {2,}/g, ' ').replace(/[|`<>]/g, (c) => `\\${c}`).trim();
}

function guide(target: HardwareTarget): string {
  const slugs = target.classSlugs;
  const table =
    slugs.length === 0
      ? ['Mô hình dự đoán **số**: mỗi dòng là một con số, làm tròn 2 chữ số sau dấu chấm (ví dụ `23.5`).']
      : ['| Lớp | Dòng gửi đi | Mã mẫu làm gì |', '|---|---|---|', ...slugs.map((slug, i) => `| ${mdText(String(target.classNames[i]))} | \`${slug}\` | hiện số ${i + 1} / nháy đèn ${i + 1} lần |`)];
  return [
    `# Gửi kết quả của "${mdText(target.project)}" tới mạch`,
    '',
    'Trang `index.html` gửi kết quả tới micro:bit, Yolo:Bit (OhStem) hoặc Arduino qua cáp USB:',
    '',
    '1. Nạp mã mẫu trong thư mục `examples/` vào mạch (xem bên dưới).',
    '2. Mở `index.html` bằng **Chrome hoặc Edge trên máy tính** (Firefox, Safari và điện thoại chưa có Web Serial).',
    '3. Bấm **Kết nối mạch (Serial)**, chọn cổng của mạch. Mỗi lần kết quả **đổi**, trang gửi một dòng chữ không dấu rồi xuống dòng.',
    '',
    '**Giao thức:** tốc độ 115200 baud, mỗi kết quả là một dòng kết thúc bằng `\\n`.',
    '',
    ...table,
    '',
    '## Mã mẫu',
    '',
    '| Tệp | Mạch | Cách nạp |',
    '|---|---|---|',
    '| `examples/microbit-makecode.ts` | micro:bit | makecode.microbit.org → JavaScript → dán mã → Tải về |',
    '| `examples/yolobit-main.py` | Yolo:Bit (OhStem) | app.ohstem.vn → Python → dán mã → nạp; rồi ngắt kết nối ở OhStem |',
    '| `examples/arduino/arduino.ino` | Arduino Uno, Nano, ESP32… | Arduino IDE → mở tệp → Upload; rồi đóng Serial Monitor |',
    '',
    '## Khi không chạy',
    '',
    '- **Không thấy cổng nào:** thử cáp USB khác (cáp chỉ sạc không truyền dữ liệu); với micro:bit đời cũ, cập nhật firmware.',
    '- **Báo cổng đang bận:** mỗi lúc chỉ một chương trình mở được cổng — đóng Serial Monitor của Arduino IDE, ngắt kết nối trong OhStem / MakeCode.',
    '- **Mạch không phản hồi ngay:** Arduino Uno, Nano, ESP32, Yolo:Bit tự khởi động lại khi trang mở cổng; trang chờ 2 giây rồi mới gửi kết quả đang hiện.',
    '- Kết quả phải giữ nguyên khoảng 0,3 giây mới được gửi, để mạch không bị "ngập" khi camera đổi kết quả liên tục.',
    '- Muốn mạch làm việc khác (bật động cơ, kêu còi…)? Sửa phần `if` tương ứng với từng lớp trong mã mẫu.',
    '',
  ].join('\n');
}

/** Các tệp thêm vào gói: hướng dẫn và mã mẫu cho ba loại mạch. */
export function hardwareFiles(target: HardwareTarget): Record<string, string> {
  const slugs = checkSlugs(target);
  return {
    'HUONG-DAN-MACH.md': guide(target),
    'examples/microbit-makecode.ts': makecode(slugs),
    'examples/yolobit-main.py': yolobit(slugs),
    'examples/arduino/arduino.ino': arduino(slugs),
  };
}
