import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { unzipSync } from 'fflate';

test('xuất gói mô hình văn bản, mở index.html trực tiếp từ máy (file://) và dự đoán như trong Studio', async ({ page, context }) => {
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
  await standalone.goto(pathToFileURL(join(dir, 'index.html')).href);
  await expect(standalone.getByRole('heading', { level: 1 })).toHaveText('Căng tin xuất');
  await standalone.getByLabel('Câu cần phân loại').fill('Phải chờ rất lâu, bàn ăn bẩn.');
  await standalone.getByRole('button', { name: 'Dự đoán' }).click();
  await expect(standalone.locator('#result')).toHaveText(/^Dự đoán: chê \(\d+%\)$/);
  await standalone.getByLabel('Câu cần phân loại').fill('Cơm ngon, cô bán hàng vui vẻ.');
  await standalone.getByRole('button', { name: 'Dự đoán' }).click();
  await expect(standalone.locator('#result')).toHaveText(/^Dự đoán: khen/);
  expect(errors).toEqual([]);
});
