/** Chữ số thập phân tối đa khi hiển thị. */
const MAX_FRACTION_DIGITS = 6;

/**
 * Số dễ đọc cho học sinh: số từ 1 trở lên giữ `digits` chữ số thập phân; số nhỏ hơn 1 giữ 3 chữ số có nghĩa
 * (để 0,004 không hiện thành 0 và phép chia không thành "÷ 0").
 */
export function formatReadable(value: number, language: string, digits = 2): string {
  const abs = Math.abs(value);
  const options: Intl.NumberFormatOptions = abs !== 0 && abs < 1 ? { maximumSignificantDigits: Math.max(3, digits) } : { maximumFractionDigits: digits };
  return value.toLocaleString(language, options);
}

/** Số chữ số thập phân đủ để các vạch cách nhau `step` không bị làm tròn thành cùng một số. */
export function digitsForStep(step: number): number {
  if (!(step > 0) || !Number.isFinite(step)) return 1;
  return Math.min(MAX_FRACTION_DIGITS, Math.max(1, Math.ceil(-Math.log10(step)) + 1));
}
