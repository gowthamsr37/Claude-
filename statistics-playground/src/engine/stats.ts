/** Descriptive statistics used by the metric dashboard and the tests. */
export function mean(xs: ArrayLike<number>, count = xs.length): number {
  let s = 0;
  for (let i = 0; i < count; i++) s += xs[i];
  return count ? s / count : NaN;
}

/** Sample standard deviation (n − 1 denominator). */
export function sd(xs: ArrayLike<number>, count = xs.length): number {
  if (count < 2) return NaN;
  const m = mean(xs, count);
  let s = 0;
  for (let i = 0; i < count; i++) s += (xs[i] - m) ** 2;
  return Math.sqrt(s / (count - 1));
}

/** Moment-based sample skewness g1 = m3 / m2^(3/2). */
export function skewness(xs: ArrayLike<number>, count = xs.length): number {
  if (count < 3) return NaN;
  const m = mean(xs, count);
  let m2 = 0;
  let m3 = 0;
  for (let i = 0; i < count; i++) {
    const d = xs[i] - m;
    m2 += d * d;
    m3 += d * d * d;
  }
  m2 /= count;
  m3 /= count;
  return m2 === 0 ? 0 : m3 / Math.pow(m2, 1.5);
}

/** Standard error of the sample mean: σ / √n. */
export const standardError = (sigma: number, n: number) => sigma / Math.sqrt(n);
