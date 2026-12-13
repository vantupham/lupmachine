import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hardwareFiles } from './hardware-examples';

const PYTHON = ['python3', 'python'].find((cmd) => spawnSync(cmd, ['--version']).status === 0);

const CLASSES = { project: 'Cử chỉ', classNames: ['Tay trái', 'Tay phải', 'A|B'], classSlugs: ['tay_trai', 'tay_phai', 'a_b'] };
const REGRESSION = { project: 'Giá nhà', classNames: [], classSlugs: [] };

/** Thư viện yolobit giả: in ra những gì mạch sẽ cuộn, dừng sau `stopAfter` lần. */
const FAKE_YOLOBIT = (stopAfter: number) => `
import sys
class _Display:
    def __init__(self):
        self.n = 0
    def scroll(self, text):
        print("SCROLL", text)
        self.n += 1
        if self.n >= ${stopAfter}:
            sys.exit(0)
display = _Display()
`;

function runYolobit(code: string, input: string, stopAfter: number): string {
  const dir = mkdtempSync(join(tmpdir(), 'lup-yolobit-'));
  try {
    writeFileSync(join(dir, 'main.py'), code);
    writeFileSync(join(dir, 'yolobit.py'), FAKE_YOLOBIT(stopAfter));
    const r = spawnSync(PYTHON!, ['main.py'], { cwd: dir, input, encoding: 'utf8', timeout: 10_000 });
    if (r.status !== 0) throw new Error(r.stderr);
    return r.stdout.replace(/\r\n/g, '\n').trim();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('mã mẫu cho mạch (micro:bit, Yolo:Bit, Arduino)', () => {
  test('đủ tệp; mỗi lớp một nhánh so sánh đúng tên không dấu, đúng thứ tự', () => {
    const files = hardwareFiles(CLASSES);
    expect(Object.keys(files).sort()).toEqual(['HUONG-DAN-MACH.md', 'examples/arduino/arduino.ino', 'examples/microbit-makecode.ts', 'examples/yolobit-main.py']);
    const makecode = files['examples/microbit-makecode.ts']!;
    expect(makecode).toContain('serial.setBaudRate(BaudRate.BaudRate115200)');
    expect(makecode).toContain('if (ketQua == "tay_trai") {\n        basic.showNumber(1)');
    expect(makecode).toContain('} else if (ketQua == "a_b") {\n        basic.showNumber(3)');
    const ino = files['examples/arduino/arduino.ino']!;
    expect(ino).toContain('Serial.begin(115200);');
    expect(ino).toContain('} else if (ketQua == "tay_phai") {\n      nhayDen(2);');
    expect(ino.split('{').length).toBe(ino.split('}').length);
    expect(makecode.split('{').length).toBe(makecode.split('}').length);
  });

  test('hướng dẫn: bảng lớp → dòng gửi đi, thoát ký tự | của bảng Markdown, giao thức 115200', () => {
    const md = hardwareFiles(CLASSES)['HUONG-DAN-MACH.md']!;
    expect(md).toContain('| Tay trái | `tay_trai` | hiện số 1 / nháy đèn 1 lần |');
    expect(md).toContain('| A\\|B | `a_b` |');
    expect(md).toContain('115200 baud');
    expect(md).toContain('Chrome hoặc Edge');
    const odd = hardwareFiles({ ...CLASSES, project: 'Dòng 1\n# Dòng 2', classNames: ['Tay\ntrái', '<b>', '`x`'] })['HUONG-DAN-MACH.md']!;
    expect(odd.split('\n')[0]).toBe('# Gửi kết quả của "Dòng 1 # Dòng 2" tới mạch');
    expect(odd).toContain('| Tay trái | `tay_trai` |');
    expect(odd).toContain('| \\<b\\> | `tay_phai` |');
    expect(odd).toContain('| \\`x\\` | `a_b` |');
  });

  test('mô hình dự đoán số: mạch hiện / so sánh con số', () => {
    const files = hardwareFiles(REGRESSION);
    expect(files['examples/microbit-makecode.ts']).toContain('basic.showString(ketQua)');
    expect(files['examples/arduino/arduino.ino']).toContain('float giaTri = ketQua.toFloat();');
    expect(files['HUONG-DAN-MACH.md']).toContain('dự đoán **số**');
  });

  test('tên không dấu lạ (có thể phá cú pháp mã) bị từ chối', () => {
    expect(() => hardwareFiles({ ...CLASSES, classSlugs: ['tay_trai', 'x"); xoa(); ("', 'a_b'] })).toThrow('không hợp lệ');
    expect(() => hardwareFiles({ ...CLASSES, classSlugs: ['a'] })).toThrow('không hợp lệ');
  });

  test.runIf(PYTHON)('Yolo:Bit: chạy bằng Python thật (thư viện yolobit giả), cuộn đúng số của từng lớp', () => {
    const code = hardwareFiles(CLASSES)['examples/yolobit-main.py']!;
    expect(runYolobit(code, 'tay_phai\nkhong_co\n\na_b\n', 2)).toBe('SCROLL 2\nSCROLL 3');
    expect(runYolobit(hardwareFiles(REGRESSION)['examples/yolobit-main.py']!, '23.5\n', 1)).toBe('SCROLL 23.5');
  });
});
