import { expect, test } from '@playwright/test';

test('Phân tích lỗi bảng số: chim cánh cụt có ô trống và lệch số lượng, bỏ một cột rồi phân tích lại', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('lup.language', 'vi');
    window.localStorage.setItem('lup.mode', 'expert');
  });
  await page.goto('./studio');
  await page.getByLabel('Tên dự án').fill('Phân tích lỗi E2E');
  await page.getByRole('button', { name: 'Tạo dự án Bảng số mới', exact: true }).click();
  await page.getByRole('button', { name: /Chim cánh cụt Palmer/ }).click();
  await expect(page.getByTestId('table-size')).toHaveText('344 dòng × 7 cột');

  const audit = page.getByTestId('data-audit');
  await audit.getByRole('button', { name: 'Phân tích lỗi' }).click();
  await expect(audit.getByTestId('audit-verdict')).toHaveText('Dùng được, nên sửa');
  await expect(audit.getByText('Đã kiểm 8/8 nhóm')).toBeVisible();
  await expect(audit.getByTestId('audit-missing')).toHaveAttribute('data-status', 'warn');
  await expect(audit.getByTestId('audit-imbalance')).toHaveAttribute('data-status', 'warn');

  // bỏ cột Giới tính (thiếu nhiều nhất) ngay từ bằng chứng → phiếu cũ được đánh dấu, phân tích lại thì ít dòng bị bỏ hơn
  const missing = audit.getByTestId('audit-missing');
  await missing.getByRole('button', { name: /Thiếu dữ liệu/ }).click();
  await expect(missing.getByText(/11 dòng \(3 %\) có ô trống/)).toBeVisible();
  await missing.getByRole('button', { name: /Xem bằng chứng/ }).click();
  await missing.getByRole('button', { name: 'Bỏ cột này khỏi đặc trưng' }).first().click();
  await expect(audit.getByText('Dữ liệu đã đổi. Phân tích lại để xem kết quả mới.')).toBeVisible();
  await audit.getByRole('button', { name: 'Phân tích lại' }).click();
  await expect(audit.getByText('Dữ liệu đã đổi. Phân tích lại để xem kết quả mới.')).toHaveCount(0);
  await expect(audit.getByTestId('audit-missing')).toContainText('2 dòng (1 %) có ô trống');
});

test('Phân tích lỗi văn bản: bộ câu căng tin sẵn sàng, cả 8 nhóm đều tốt, ghi phiếu vào Sổ tay để in', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('lup.language', 'vi');
    window.localStorage.setItem('lup.mode', 'expert');
  });
  await page.goto('./studio');
  await page.getByLabel('Tên dự án').fill('Phân tích lỗi câu E2E');
  await page.getByRole('button', { name: 'Tạo dự án Văn bản mới', exact: true }).click();
  await page.getByRole('button', { name: /Góp ý căng tin/ }).click();
  await expect(page.getByTestId('text-size')).toHaveText('80 câu · 2 nhóm');

  const audit = page.getByTestId('data-audit');
  await audit.getByRole('button', { name: 'Phân tích lỗi' }).click();
  await expect(audit.getByTestId('audit-verdict')).toHaveText('Sẵn sàng');
  await expect(audit.getByText('Đã kiểm 8/8 nhóm')).toBeVisible();
  for (const category of ['missing', 'noise', 'label', 'imbalance', 'coverage', 'shift', 'shortcut', 'leak']) {
    await expect(audit.getByTestId(`audit-${category}`)).toHaveAttribute('data-status', 'ok');
  }

  // ghi phiếu vào Sổ tay: bản in sổ tay có phiếu
  await audit.getByRole('button', { name: 'Ghi vào Sổ tay' }).click();
  await expect(audit.getByText(/Đã ghi phiếu vào Sổ tay/)).toBeVisible();
  await page.getByRole('link', { name: 'In sổ tay' }).click();
  const sheet = page.getByTestId('notebook-sheet');
  await expect(sheet.getByTestId('inquiry-data-audit')).toContainText('Sẵn sàng · Đã kiểm 8/8 nhóm');
  await expect(sheet.getByTestId('inquiry-data-audit')).toContainText('Rò rỉ dữ liệu: Tốt');
});

for (const { type, name, sample, count, countText } of [
  { type: 'Âm thanh', name: 'âm thanh', sample: /Dùng âm thanh mẫu/, count: 'clip-count-2', countText: '16 đoạn' },
  { type: 'Tư thế', name: 'tư thế', sample: /Dùng tư thế mẫu/, count: 'pose-count-3', countText: '15 mẫu' },
]) {
  test(`Phân tích lỗi ${name}: bộ mẫu sẵn sàng, kiểm đủ 8 nhóm`, async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('lup.language', 'vi');
      window.localStorage.setItem('lup.mode', 'expert');
    });
    await page.goto('./studio');
    await page.getByLabel('Tên dự án').fill(`Phân tích lỗi ${name} E2E`);
    await page.getByRole('button', { name: `Tạo dự án ${type} mới`, exact: true }).click();
    await page.getByRole('button', { name: sample }).click();
    await expect(page.getByTestId(count)).toHaveText(countText);

    const audit = page.getByTestId('data-audit');
    await audit.getByRole('button', { name: 'Phân tích lỗi' }).click();
    await expect(audit.getByTestId('audit-verdict')).toHaveText('Sẵn sàng');
    await expect(audit.getByText('Đã kiểm 8/8 nhóm')).toBeVisible();
    await expect(audit.getByTestId('audit-leak')).toHaveAttribute('data-status', 'ok');
  });
}

test('Phân tích lỗi ảnh: bộ hoa thật sẵn sàng, tự trích đặc trưng, kiểm đủ 8 nhóm', async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    window.localStorage.setItem('lup.language', 'vi');
    window.localStorage.setItem('lup.mode', 'expert');
  });
  await page.goto('./studio');
  const photos = page.getByRole('list', { name: 'Ảnh thật (giấy phép mở)' });
  await photos.getByRole('listitem').filter({ hasText: 'Hoa cúc, hướng dương hay hoa hồng?' }).getByRole('button', { name: 'Tạo dự án mẫu' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Hoa cúc, hướng dương hay hoa hồng?' })).toBeVisible({ timeout: 30_000 });

  const audit = page.getByTestId('data-audit');
  await audit.getByRole('button', { name: 'Phân tích lỗi' }).click();
  await expect(audit.getByTestId('audit-verdict')).toHaveText('Sẵn sàng', { timeout: 120_000 });
  await expect(audit.getByText('Đã kiểm 8/8 nhóm')).toBeVisible();
  await expect(audit.getByTestId('audit-leak')).toHaveAttribute('data-status', 'ok');
  // đặc trưng vừa trích dùng chung với bước 3
  await expect(page.getByText('Tất cả ảnh đã có vector đặc trưng.')).toBeVisible();
});
