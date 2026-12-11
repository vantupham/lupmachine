import { digitsForStep, formatReadable } from './format';

describe('formatReadable', () => {
  test('số lớn giữ chữ số thập phân, số nhỏ giữ chữ số có nghĩa', () => {
    expect(formatReadable(43.971, 'vi')).toBe('43,97');
    expect(formatReadable(0.00412, 'vi')).toBe('0,00412');
    expect(formatReadable(-0.8341, 'vi')).toBe('-0,834');
    expect(formatReadable(0, 'vi')).toBe('0');
  });
});

test('formatReadable: −0 hiện là 0', () => {
  expect(formatReadable(-0, 'vi')).toBe('0');
  expect(formatReadable(-1 * 0, 'vi', 3)).toBe('0');
});

describe('digitsForStep', () => {
  test('đủ chữ số để các vạch khác nhau', () => {
    expect(digitsForStep(5.36)).toBe(1);
    expect(digitsForStep(0.01)).toBe(3);
    expect(digitsForStep(0)).toBe(1);
  });
});
