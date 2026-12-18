import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { RetrievalPlayground } from './RetrievalPlayground';
import { SAMPLE_PAIRS } from './sample';

beforeEach(async () => {
  await i18n.changeLanguage('vi');
});

async function ask(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(screen.getByLabelText('Câu hỏi cho chatbot'), text);
  await user.click(screen.getByRole('button', { name: 'Hỏi' }));
}

describe('Chatbot truy xuất', () => {
  test('hỏi cách khác vẫn tìm đúng câu trả lời; giải thích điểm và từ chung', async () => {
    const user = userEvent.setup();
    render(<RetrievalPlayground />);
    await ask(user, 'mấy giờ được vào thư viện');
    expect(screen.getAllByTestId('bot-reply').at(-1)).toHaveTextContent(SAMPLE_PAIRS[2]!.answer);
    const how = screen.getByTestId('how-it-found');
    expect(within(how).getByRole('heading')).toHaveTextContent('Máy tìm thế nào cho "mấy giờ được vào thư viện"');
    expect(within(how).getByRole('list', { name: 'Các câu hỏi gần nhất' }).firstElementChild).toHaveTextContent('Thư viện mở cửa lúc nào?');
    expect(within(how).getByTestId('shared-terms')).toHaveTextContent('thư viện');
    expect(screen.getByLabelText('Câu hỏi cho chatbot')).toHaveValue('');
  });

  test('câu không có trong bộ: nói chưa biết, liệt kê từ lạ', async () => {
    const user = userEvent.setup();
    render(<RetrievalPlayground />);
    await ask(user, 'Hôm nay trời có mưa không?');
    expect(screen.getAllByTestId('bot-reply').at(-1)).toHaveTextContent('Mình chưa có câu trả lời cho câu này.');
    expect(screen.getByTestId('how-it-found')).toHaveTextContent('dưới ngưỡng');
    expect(screen.getByTestId('how-it-found')).toHaveTextContent(/Từ máy chưa gặp trong bộ hỏi–đáp: .*mưa/);
  });

  test('thêm cặp hỏi–đáp: chatbot biết ngay, không cần huấn luyện; xóa và khôi phục bộ mẫu', async () => {
    const user = userEvent.setup();
    render(<RetrievalPlayground />);
    expect(screen.getByRole('button', { name: 'Thêm cặp hỏi–đáp' })).toBeDisabled();
    await user.type(screen.getByLabelText('Câu hỏi mới'), 'Câu lạc bộ cờ vua họp khi nào?');
    await user.type(screen.getByLabelText('Câu trả lời'), 'Chiều thứ Năm ở phòng 204.');
    await user.click(screen.getByRole('button', { name: 'Thêm cặp hỏi–đáp' }));
    expect(screen.getByRole('heading', { name: `Bộ hỏi–đáp (${SAMPLE_PAIRS.length + 1} cặp)` })).toBeInTheDocument();
    await ask(user, 'cờ vua họp khi nào');
    expect(screen.getAllByTestId('bot-reply').at(-1)).toHaveTextContent('Chiều thứ Năm ở phòng 204.');

    await user.click(screen.getByRole('button', { name: `Xóa cặp "${SAMPLE_PAIRS[0]!.question}"` }));
    expect(screen.getByRole('heading', { name: `Bộ hỏi–đáp (${SAMPLE_PAIRS.length} cặp)` })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bộ mẫu' }));
    expect(within(screen.getByTestId('qa-pairs')).getByText(SAMPLE_PAIRS[0]!.question)).toBeInTheDocument();
  });

  test('chưa gõ gì thì nút Hỏi bị khóa', () => {
    render(<RetrievalPlayground />);
    expect(screen.getByRole('button', { name: 'Hỏi' })).toBeDisabled();
    expect(screen.getByText('Chưa có câu hỏi nào. Em gõ câu hỏi ở ô dưới.')).toBeInTheDocument();
  });
});

describe('Chatbot truy xuất: từ để hỏi', () => {
  test('bỏ chọn "Bỏ qua từ để hỏi": câu khác chủ đề bị trả lời nhầm vì chung "có… không"', async () => {
    await i18n.changeLanguage('vi');
    const user = userEvent.setup();
    render(<RetrievalPlayground />);
    await user.click(screen.getByRole('checkbox', { name: 'Bỏ qua từ để hỏi' }));
    await ask(user, 'Hôm nay trời có mưa không?');
    expect(screen.getAllByTestId('bot-reply').at(-1)).toHaveTextContent(SAMPLE_PAIRS[1]!.answer);
  });
});
