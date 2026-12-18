import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { VERIFY_CASES } from '@/content/ethics/verify';
import { VerifyRoom } from './VerifyRoom';

const first = VERIFY_CASES[0]!;
const LABEL = { ok: 'Đúng', wrong: 'Sai sự thật', 'fake-source': 'Nguồn bịa' } as const;

beforeEach(async () => {
  await i18n.changeLanguage('vi');
});

describe('Phòng kiểm chứng', () => {
  test('chưa đánh dấu đủ thì chưa kiểm tra được', () => {
    render(<VerifyRoom />);
    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeDisabled();
    expect(screen.getByText('Đánh dấu đủ mọi câu để kiểm tra.')).toBeInTheDocument();
    expect(screen.getByText(first.prompt)).toBeInTheDocument();
  });

  test('đánh dấu đúng hết: đủ điểm, bắt được mọi lỗi cài sẵn, hiện giải thích', async () => {
    const user = userEvent.setup();
    render(<VerifyRoom />);
    for (const [i, claim] of first.claims.entries()) {
      await user.click(within(screen.getByRole('group', { name: `Câu ${i + 1} là` })).getByRole('radio', { name: LABEL[claim.kind] }));
    }
    await user.click(screen.getByRole('button', { name: 'Kiểm tra' }));
    const planted = first.claims.filter((c) => c.kind !== 'ok').length;
    expect(screen.getByTestId('verify-score')).toHaveTextContent(`Em đúng ${first.claims.length}/${first.claims.length} ý.`);
    expect(screen.getByText(`Bắt được ${planted}/${planted} lỗi cài sẵn.`)).toBeInTheDocument();
    expect(screen.getByTestId('claim-2')).toHaveTextContent(first.claims[1]!.note);
    // đã kiểm thì khóa đánh dấu, có nút Làm lại
    expect(within(screen.getByTestId('claim-1')).getByRole('radio', { name: 'Đúng' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Làm lại' }));
    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeDisabled();
  });

  test('đánh "Đúng" cho mọi câu: chỉ ra loại đúng của câu bị đánh sai', async () => {
    const user = userEvent.setup();
    render(<VerifyRoom />);
    for (let i = 0; i < first.claims.length; i++) {
      await user.click(within(screen.getByTestId(`claim-${i + 1}`)).getByRole('radio', { name: 'Đúng' }));
    }
    await user.click(screen.getByRole('button', { name: 'Kiểm tra' }));
    expect(screen.getByTestId('claim-2')).toHaveTextContent('Chưa đúng, câu này là: Sai sự thật.');
    expect(screen.getByText('Bắt được 0/2 lỗi cài sẵn.')).toBeInTheDocument();
  });

  test('câu trả lời về sơ cứu có câu hỏi "bỏ sót"; đổi câu trả lời giữ nguyên đánh dấu', async () => {
    const user = userEvent.setup();
    render(<VerifyRoom />);
    await user.click(within(screen.getByTestId('claim-1')).getByRole('radio', { name: 'Đúng' }));
    const burn = VERIFY_CASES.find((c) => c.id === 'burn')!;
    await user.click(screen.getByRole('button', { name: burn.title }));
    expect(screen.getByTestId('verify-missing')).toHaveTextContent(burn.missing!.question);
    await user.click(screen.getByRole('button', { name: first.title }));
    expect(within(screen.getByTestId('claim-1')).getByRole('radio', { name: 'Đúng' })).toBeChecked();
  });
});
