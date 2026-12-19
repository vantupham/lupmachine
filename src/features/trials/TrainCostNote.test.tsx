import { render, screen } from '@testing-library/react';
import i18n from '@/i18n';
import { describeTimes, formatTrainTime, TrainCostNote } from './TrainCostNote';

describe('Chi phí huấn luyện', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('vi');
  });

  test('1 giây: ước tính điện, đèn LED và so với mô hình ngôn ngữ lớn', () => {
    render(<TrainCostNote ms={1000} />);
    const note = screen.getByTestId('train-cost');
    expect(note).toHaveTextContent('Chi phí huấn luyện');
    expect(note).toHaveTextContent('mất 1 giây');
    expect(note).toHaveTextContent('4,2 mWh');
    expect(note).toHaveTextContent('LED 10 W sáng 1,5 giây');
    // 1 287 MWh / 4,17 mWh ≈ 3,1 × 10^11
    expect(screen.getByTestId('train-cost-compare')).toHaveTextContent('gấp hàng trăm tỉ lần');
  });

  test('dưới 1 giây ghi bằng ms; năng lượng rất nhỏ dùng µWh', () => {
    const t = i18n.getFixedT('vi');
    expect(formatTrainTime(t, 3.25, 'vi')).toBe('3,3 ms');
    expect(formatTrainTime(t, 2500, 'vi')).toBe('2,5 giây');
    render(<TrainCostNote ms={2} />);
    expect(screen.getByTestId('train-cost')).toHaveTextContent('8,3 µWh');
  });

  test('đọc độ lớn bằng chữ, cả tiếng Anh', () => {
    expect(describeTimes(i18n.getFixedT('vi'), 3.1e14, 'vi')).toBe('hàng trăm nghìn tỉ');
    expect(describeTimes(i18n.getFixedT('vi'), 2e6, 'vi')).toBe('hàng triệu');
    expect(describeTimes(i18n.getFixedT('en'), 3.1e14, 'en')).toBe('hundreds of trillions');
    expect(describeTimes(i18n.getFixedT('en'), 45, 'en')).toBe('45');
  });
});
