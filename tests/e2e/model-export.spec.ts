import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { unzipSync } from 'fflate';

test('xuất gói mô hình văn bản, mở index.html trực tiếp từ máy (file://) và dự đoán như trong Studio', async ({ page, context }) => {
  test.setTimeout(120_000); // thêm phần mở gói (file:// và trang Chạy mô hình)
  await page.addInitScript(() => {
    window.localStorage.setItem('lup.language', 'vi');
    window.localStorage.setItem('lup.mode', 'expert');
  });
  await page.goto('./studio');
  await page.getByLabel('Tên dự án').fill('Căng tin xuất');
  await page.getByRole('button', { name: 'Tạo dự án Văn bản mới', exact: true }).click();
  await page.getByRole('button', { name: /Góp ý căng tin/ }).click();
  await page.getByRole('button', { name: 'Huấn luyện', exact: true }).click();
  await page.getByLabel('Gõ một câu').fill('Phải chờ rất lâu, bàn ăn bẩn.');
  await expect(page.getByTestId('text-prediction')).toHaveText(/chê/);

  const panel = page.getByRole('region', { name: /Mang mô hình ra ngoài/ });
  await expect(panel.getByRole('note')).toContainText('Thẻ mô hình chưa điền đủ');
  const [download] = await Promise.all([page.waitForEvent('download'), panel.getByRole('button', { name: 'Tải gói mô hình (.zip)' }).click()]);
  expect(download.suggestedFilename()).toBe('cang-tin-xuat-mo-hinh.zip');
  await expect(panel.getByRole('status')).toContainText('Đã tạo gói mô hình');

  // Giải nén vào thư mục của test, như học sinh giải nén trên máy.
  const zipPath = test.info().outputPath('goi.zip');
  await download.saveAs(zipPath);
  const dir = test.info().outputPath('goi');
  for (const [name, data] of Object.entries(unzipSync(readFileSync(zipPath)))) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), data);
  }

  const standalone = await context.newPage();
  const errors: string[] = [];
  standalone.on('pageerror', (error) => errors.push(error.message));
  // Cổng Serial giả (micro:bit / Arduino): ghi lại các dòng trang gửi đi.
  await standalone.addInitScript(() => {
    const sent: string[] = [];
    Object.assign(window, { serialLines: sent });
    const port = {
      open: async () => undefined,
      close: async () => undefined,
      addEventListener: () => undefined,
      writable: new WritableStream<Uint8Array>({ write: (chunk) => void sent.push(new TextDecoder().decode(chunk)) }),
    };
    Object.defineProperty(navigator, 'serial', { value: { requestPort: async () => port }, configurable: true });
  });
  await standalone.goto(pathToFileURL(join(dir, 'index.html')).href);
  await expect(standalone.getByRole('heading', { level: 1 })).toHaveText('Căng tin xuất');
  await standalone.getByRole('button', { name: 'Kết nối mạch (Serial)' }).click();
  await expect(standalone.getByRole('button', { name: 'Ngắt kết nối mạch' })).toBeVisible();
  await standalone.getByLabel('Câu cần phân loại').fill('Phải chờ rất lâu, bàn ăn bẩn.');
  await standalone.getByRole('button', { name: 'Dự đoán' }).click();
  await expect(standalone.locator('#result')).toHaveText(/^Dự đoán: chê \(\d+%\)$/);
  // mỗi lần kết quả đổi (và giữ nguyên 0,3 giây; lần đầu chờ mạch khởi động 2 giây), mạch nhận một dòng tên lớp không dấu
  const serialLines = () => standalone.evaluate(() => (window as unknown as { serialLines: string[] }).serialLines);
  await expect.poll(serialLines).toEqual(['che\n']);
  await standalone.getByLabel('Câu cần phân loại').fill('Cơm ngon, cô bán hàng vui vẻ.');
  await standalone.getByRole('button', { name: 'Dự đoán' }).click();
  await expect(standalone.locator('#result')).toHaveText(/^Dự đoán: khen/);
  await expect.poll(serialLines).toEqual(['che\n', 'khen\n']);
  await expect(standalone.getByRole('status').filter({ hasText: 'Đã gửi: khen' })).toBeVisible();
  expect(errors).toEqual([]);

  // Trang "Chạy mô hình" của LUP Machine mở đúng gói vừa tải, dự đoán như Studio và gửi kết quả tới mạch.
  const runner = await context.newPage();
  await runner.addInitScript(() => {
    window.localStorage.setItem('lup.language', 'vi');
    const sent: string[] = [];
    Object.assign(window, { serialLines: sent });
    const port = {
      open: async () => undefined,
      close: async () => undefined,
      addEventListener: () => undefined,
      writable: new WritableStream<Uint8Array>({ write: (chunk) => void sent.push(new TextDecoder().decode(chunk)) }),
    };
    Object.defineProperty(navigator, 'serial', { value: { requestPort: async () => port }, configurable: true });
  });
  await runner.goto('./chay-mo-hinh');
  await runner.getByLabel('Mở gói mô hình (.zip)').setInputFiles(zipPath);
  await expect(runner.getByRole('heading', { level: 2, name: 'Căng tin xuất' })).toBeVisible();
  await runner.getByLabel('Câu cần phân loại').fill('Phải chờ rất lâu, bàn ăn bẩn.');
  await runner.getByRole('button', { name: 'Dự đoán' }).click();
  await expect(runner.getByTestId('runner-result')).toHaveText('Mô hình đoán: chê');
  await runner.getByRole('button', { name: 'Kết nối mạch (Serial)' }).click();
  await expect.poll(() => runner.evaluate(() => (window as unknown as { serialLines: string[] }).serialLines)).toEqual(['che\n']);
  await expect(runner.getByRole('status').filter({ hasText: 'Đã gửi: che' })).toBeVisible();
  // Tác nhân AI: luật "thấy chê thì báo căng tin", đủ chắc thì làm, có nhật ký
  const agent = runner.getByTestId('agent-panel');
  await agent.getByLabel('Ngưỡng tự hành động').fill('0.5');
  await agent.getByLabel('Khi thấy chê thì').fill('Báo căng tin');
  await expect(agent.getByTestId('agent-act')).toHaveText(/Báo căng tin/);
  // nhật ký chỉ ghi khi tình huống đổi: đoán câu khen rồi câu chê lại
  for (const sentence of ['Cơm ngon, cô bán hàng vui vẻ.', 'Phải chờ rất lâu, bàn ăn bẩn.']) {
    await runner.getByLabel('Câu cần phân loại').fill(sentence);
    await runner.getByRole('button', { name: 'Dự đoán' }).click();
  }
  await expect(agent.getByTestId('agent-log').getByRole('listitem').first()).toContainText('Báo căng tin');
  if (process.env.SCREENSHOT_DIR) await agent.screenshot({ path: `${process.env.SCREENSHOT_DIR}/agent-panel.png` });
  // tệp lạ: báo lỗi rõ, không vỡ trang
  await runner.getByLabel('Mở gói mô hình (.zip)').setInputFiles({ name: 'khac.zip', mimeType: 'application/zip', buffer: Buffer.from('không phải zip') });
  await expect(runner.getByRole('alert')).toContainText('Không mở được');
});
