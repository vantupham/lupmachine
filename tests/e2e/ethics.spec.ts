import { expect, test } from '@playwright/test';

const percent = async (locator: import('@playwright/test').Locator) => Number((await locator.textContent())?.match(/(\d+)%/)?.[1]);

test('Phòng đạo đức AI: dữ liệu lệch làm AI kém với Miền núi; thêm dữ liệu và bối cảnh thì công bằng hơn', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('lup.language', 'vi');
    // Các spec này thao tác trong 6 bước chi tiết: mở sẵn (Khám phá mặc định thu gọn).
    window.localStorage.setItem('lup.stepDetails', 'open');
  });
  await page.goto('./');
  await page.getByRole('link', { name: 'Đạo đức AI' }).click();

  await page.getByRole('button', { name: 'Huấn luyện', exact: true }).click();
  await page.getByRole('radio', { name: 'Ít hơn' }).check();
  await page.getByRole('button', { name: 'Xem độ chính xác theo từng vùng' }).click();
  const lowland = page.getByTestId('score-lowland');
  const mountain = page.getByTestId('score-mountain');
  expect((await percent(lowland)) - (await percent(mountain))).toBeGreaterThanOrEqual(15);
  await expect(page.getByTestId('boundary-lowland')).toBeVisible();

  const shots = process.env.SCREENSHOT_DIR;
  if (shots) await page.getByRole('region', { name: /AI có công bằng/ }).screenshot({ path: `${shots}/ethics-biased.png` });

  await page.getByRole('button', { name: 'Thu thêm 200 lá Miền núi rồi huấn luyện lại' }).click();
  await page.getByRole('button', { name: 'Thêm cột "ở Miền núi" rồi huấn luyện lại' }).click();
  expect(await percent(lowland)).toBeGreaterThanOrEqual(90);
  expect(await percent(mountain)).toBeGreaterThanOrEqual(90);
  await expect(page.getByTestId('boundary-mountain')).toBeVisible();
  if (shots) await page.getByRole('region', { name: /AI có công bằng/ }).screenshot({ path: `${shots}/ethics-region.png` });

  await expect(page.getByRole('heading', { name: 'Dữ liệu của em đi đâu?' })).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(4);
});

test('Phòng kiểm chứng: đánh dấu từng câu của chatbot, kiểm tra, thấy lỗi cài sẵn và cách tra lại', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('lup.language', 'vi'));
  await page.goto('./dao-duc');
  const room = page.getByTestId('verify-room');
  await room.getByRole('button', { name: 'Sơ cứu bỏng nhẹ' }).click();
  const marks = ['Đúng', 'Đúng', 'Sai sự thật', 'Đúng', 'Đúng'];
  for (const [i, mark] of marks.entries()) await room.getByTestId(`claim-${i + 1}`).getByRole('radio', { name: mark, exact: true }).check();
  await room.getByTestId('verify-missing').getByRole('radio').first().check();
  await room.getByRole('button', { name: 'Kiểm tra' }).click();
  await expect(room.getByTestId('verify-score')).toHaveText('Em đúng 5/6 ý.');
  await expect(room.getByTestId('claim-5')).toContainText('Chưa đúng, câu này là: Nguồn bịa.');
  if (process.env.SCREENSHOT_DIR) await room.screenshot({ path: `${process.env.SCREENSHOT_DIR}/verify-room.png` });
});

test('Thật hay AI tạo: ảnh tải từ bộ có giấy phép mở, đoán xong thấy dấu hiệu và nguồn ảnh', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('lup.language', 'vi'));
  await page.goto('./dao-duc');
  const room = page.getByTestId('real-or-ai');
  const first = room.getByTestId('real-or-ai-1');
  await expect(first.getByRole('img', { name: 'Ảnh số 1' })).toBeVisible();
  // Ảnh tải được thật (không phải ảnh hỏng)
  await first.scrollIntoViewIfNeeded();
  await expect.poll(() => first.getByRole('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(400);
  await first.getByRole('button', { name: 'Ảnh thật' }).click();
  await expect(first.getByRole('status')).toContainText(/Đúng rồi|Chưa đúng/);
  await expect(first.getByRole('link', { name: 'Wikimedia Commons' })).toHaveAttribute('href', /^https:\/\/commons\.wikimedia\.org\//);
  await expect(room.getByTestId('real-or-ai-score')).toContainText('/1 ảnh đã đoán');
  if (process.env.SCREENSHOT_DIR) await room.screenshot({ path: `${process.env.SCREENSHOT_DIR}/real-or-ai.png` });
});
