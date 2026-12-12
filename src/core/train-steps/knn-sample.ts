/** Bước 4 với k-NN: máy chỉ ghi nhớ, rồi đo khoảng cách từng ô và bỏ phiếu. */

export interface DistanceTerm {
  /** Vị trí đặc trưng trong vector. */
  readonly index: number;
  /** Giá trị của mẫu Kiểm tra. */
  readonly a: number;
  /** Giá trị của mẫu trong kho. */
  readonly b: number;
  /** (a − b)². */
  readonly squared: number;
}

export interface DistanceSteps {
  /** Các ô hiện ra: đủ mọi ô nếu vector ngắn, không thì các ô góp nhiều nhất. */
  readonly terms: readonly DistanceTerm[];
  /** Tổng (a − b)² của các ô không hiện. */
  readonly rest: number;
  /** Tổng mọi (a − b)². */
  readonly sum: number;
  /** √tổng: khoảng cách Euclid. */
  readonly distance: number;
}

/** Tách khoảng cách Euclid thành từng ô (a − b)², giữ `count` ô góp nhiều nhất theo thứ tự trong vector. */
export function distanceSteps(a: readonly number[], b: readonly number[], count: number): DistanceSteps {
  if (a.length !== b.length) throw new RangeError('Hai vector phải cùng độ dài');
  const all = a.map((av, index) => {
    const bv = b[index] as number;
    return { index, a: av, b: bv, squared: (av - bv) ** 2 };
  });
  const sum = all.reduce((s, term) => s + term.squared, 0);
  const terms =
    all.length <= count
      ? all
      : [...all]
          .sort((x, y) => y.squared - x.squared || x.index - y.index)
          .slice(0, count)
          .sort((x, y) => x.index - y.index);
  const shown = terms.reduce((s, term) => s + term.squared, 0);
  return { terms, rest: Math.max(0, sum - shown), sum, distance: Math.sqrt(sum) };
}

/** Số mẫu mỗi lớp trong kho. */
export function storeCounts(ys: readonly number[], numClasses: number): number[] {
  const counts = new Array<number>(numClasses).fill(0);
  for (const y of ys) if (y >= 0 && y < numClasses) counts[y] = (counts[y] as number) + 1;
  return counts;
}
