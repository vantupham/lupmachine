import '@/i18n';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { TextData } from '@/core/text/text-model';
import { fitVocabulary, inverseDocumentFrequency, termsOf } from '@/core/text/vectorize';
import { TextVectorSteps } from './TextVectorSteps';

const TEXTS = ['mèo kêu meo', 'chó sủa', 'mèo ngủ'];
const vocab = fitVocabulary(TEXTS.map((t) => termsOf(t, 1)));
const DATA: TextData = {
  classNames: ['chó', 'mèo'],
  maxN: 1,
  train: { texts: TEXTS, y: [1, 0, 1], rowNumbers: [1, 2, 3] },
  test: { texts: [], y: [], rowNumbers: [] },
  vocab,
  idf: inverseDocumentFrequency(vocab),
  dropped: 0,
};

const next = () => userEvent.click(screen.getByRole('button', { name: /Tiếp/ }));
const slot = (term: string) => (vocab.index.get(term) as number) + 1;

describe('TextVectorSteps', () => {
  test('đi hết 5 chặng với câu đang xem', async () => {
    render(<TextVectorSteps data={DATA} />);
    const box = screen.getByLabelText('Câu đang xem (sửa thử được)');
    await userEvent.clear(box);
    await userEvent.type(box, 'mèo mèo bay');

    expect(screen.getByTestId('text-step-tokens')).toHaveTextContent('mèomèobay');

    await next();
    expect(screen.getByTestId('text-step-slots')).toHaveTextContent(`mèo → ô ${slot('mèo')}`);
    expect(screen.getByTestId('text-step-slots')).toHaveTextContent('bay → không có ô');

    await next();
    expect(screen.getByTestId('count-summary')).toHaveTextContent('6 ô: 1 ô khác 0, 5 ô bằng 0.');
    expect(screen.getAllByTestId('vector-cell').map((c) => c.textContent)).toContain(`ô ${slot('mèo')}2mèo`);

    await next();
    expect(within(screen.getByTestId('idf-table')).getByRole('row', { name: /mèo 2 2/ })).toBeInTheDocument();

    await next();
    const cells = within(screen.getByRole('list', { name: 'Vector TF-IDF của câu, 6 ô' })).getAllByTestId('vector-cell');
    fireEvent.mouseEnter(cells[0]!);
    expect(screen.getByTestId('text-cell-source')).toHaveTextContent(`Ô ${slot('mèo')} ("mèo") =`);
    expect(screen.getByTestId('text-cell-source')).toHaveTextContent('= 1.');
  });

  test('câu không có từ đã học: chặng idf báo vector toàn 0', async () => {
    render(<TextVectorSteps data={DATA} />);
    const box = screen.getByLabelText('Câu đang xem (sửa thử được)');
    await userEvent.clear(box);
    await userEvent.type(box, 'xin chào');
    await next();
    await next();
    await next();

    expect(screen.getByText('Câu này không có từ nào máy đã học, nên vector toàn số 0.')).toBeInTheDocument();
  });
});
