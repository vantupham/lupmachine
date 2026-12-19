import { expect, test, type Page } from '@playwright/test';

async function screenshot(page: Page, name: string) {
  const dir = process.env.SCREENSHOT_DIR;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('lup.language', 'vi');
    // Các spec này thao tác trong 6 bước chi tiết: mở sẵn (Khám phá mặc định thu gọn).
    window.localStorage.setItem('lup.stepDetails', 'open');
  });
});

test('k-NN: bấm vào hình để đặt điểm cần đoán, phiếu bầu cập nhật', async ({ page }) => {
  await page.goto('./thu-nghiem');
  await page.getByRole('link', { name: /k láng giềng gần nhất/ }).click();
  const plot = page.getByRole('img', { name: /vùng màu là lớp k-NN dự đoán/ });
  await expect(plot).toBeVisible();
  const box = (await plot.boundingBox())!;
  // góc dưới trái thuộc đám mây lớp 1 (tâm −0.5, −0.4)
  await plot.click({ position: { x: box.width * 0.3, y: box.height * 0.67 } });
  await expect(page.getByText(/được đoán là Lớp 1/)).toBeVisible();
  await screenshot(page, 'playground-knn');
});

test('cây quyết định mọc từng nút; mạng nơ-ron huấn luyện làm loss giảm', async ({ page }) => {
  await page.goto('./thu-nghiem/cay-quyet-dinh');
  await page.getByRole('button', { name: 'Trồng lại từ gốc' }).click();
  await page.getByRole('button', { name: 'Mọc thêm một nút' }).click();
  await page.getByRole('button', { name: 'Mọc thêm một nút' }).click();
  await expect(page.getByText(/Đã mở 2\//)).toBeVisible();
  await screenshot(page, 'playground-tree');

  await page.goto('./thu-nghiem/mang-no-ron');
  const train = page.getByRole('button', { name: /Huấn luyện 5 bước/ });
  await train.click();
  const loss = page.getByText('loss', { exact: true }).locator('xpath=following-sibling::dd');
  const first = Number(await loss.textContent());
  await page.getByRole('button', { name: 'Huấn luyện', exact: true }).click();
  await expect(page.getByText('Số bước', { exact: true }).locator('xpath=following-sibling::dd')).not.toHaveText(/^(5|10|15|20)$/, { timeout: 10_000 });
  await page.getByRole('button', { name: 'Tạm dừng' }).click();
  expect(Number(await loss.textContent())).toBeLessThan(first);
  await screenshot(page, 'playground-neural');
});

test('gradient descent và k-means chạy tới cuối', async ({ page }) => {
  // hai hoạt ảnh chạy theo thời gian thật (60 bước × 180 ms và các vòng k-means × 700 ms): khoảng 20 giây
  test.setTimeout(90_000);
  await page.goto('./thu-nghiem/gradient-descent');
  await page.getByRole('button', { name: 'Chạy' }).click();
  await expect(page.getByRole('heading', { name: 'Bước 60' })).toBeVisible({ timeout: 20_000 });
  await screenshot(page, 'playground-gradient');

  await page.goto('./thu-nghiem/phan-cum-k-means');
  await page.getByRole('button', { name: 'Chạy' }).click();
  await expect(page.getByText(/thuật toán dừng \(hội tụ\)/)).toBeVisible({ timeout: 30_000 });
  await screenshot(page, 'playground-kmeans');
});

test('Chatbot truy xuất: hỏi cách khác vẫn tìm được, câu lạ thì nói chưa biết, dạy thêm một cặp hỏi–đáp', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('lup.language', 'vi'));
  await page.goto('./thu-nghiem/chatbot-truy-xuat');
  await expect(page.getByRole('heading', { level: 1, name: 'Chatbot truy xuất' })).toBeVisible();
  const ask = async (text: string) => {
    await page.getByLabel('Câu hỏi cho chatbot').fill(text);
    await page.getByRole('button', { name: 'Hỏi', exact: true }).click();
  };
  await ask('mấy giờ được vào thư viện');
  await expect(page.getByTestId('bot-reply').last()).toContainText('Thư viện mở vào giờ ra chơi');
  await expect(page.getByTestId('shared-terms')).toContainText('thư viện');
  await ask('Hôm nay trời có mưa không?');
  await expect(page.getByTestId('bot-reply').last()).toContainText('Mình chưa có câu trả lời');
  await page.getByLabel('Câu hỏi mới').fill('Câu lạc bộ cờ vua họp khi nào?');
  await page.getByLabel('Câu trả lời', { exact: true }).fill('Chiều thứ Năm ở phòng 204.');
  await page.getByRole('button', { name: 'Thêm cặp hỏi–đáp' }).click();
  await ask('cờ vua họp hôm nào');
  await expect(page.getByTestId('bot-reply').last()).toHaveText(/Chiều thứ Năm ở phòng 204/);
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/retrieval-chatbot.png`, fullPage: true });
});

test('Học tăng cường: robot học đường tới đích sau nhiều lượt chơi, đi thử theo mũi tên', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('lup.language', 'vi'));
  await page.goto('./thu-nghiem/hoc-tang-cuong');
  await expect(page.getByRole('heading', { level: 1, name: 'Học tăng cường (Q-learning)' })).toBeVisible();
  await expect(page.getByTestId('rl-greedy')).toContainText('chưa tới được đích');
  await page.getByRole('button', { name: 'Chạy 50 lượt' }).click();
  await page.getByRole('button', { name: 'Chạy 50 lượt' }).click();
  await expect(page.getByTestId('rl-greedy')).toContainText(/tới đích sau \d+ bước/);
  await page.getByRole('button', { name: 'Đi thử không khám phá' }).click();
  await expect(page.getByTestId('rl-status')).toContainText('Robot đang đi theo mũi tên');
  await expect(page.getByRole('button', { name: 'Chạy 1 lượt' })).toBeEnabled({ timeout: 10_000 });
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/reinforcement-learning.png`, fullPage: true });
});
