// Elementary mathematical functions used by the guided lessons.
// Term n starts at 1, so a is the first term.
export function arithmeticProgression(a: number, d: number, n: number): number {
  return a + (n - 1) * d;
}
export function geometricProgression(a: number, q: number, n: number): number {
  return a * q ** (n - 1);
}
export function arithmeticSeries(a: number, d: number, n: number): number {
  return n * (2 * a + (n - 1) * d) / 2;
}
export function geometricSeries(a: number, q: number, n: number): number {
  return n === 0 ? 0 : q === 1 ? a * n : a * (1 - q ** n) / (1 - q);
}
export function percentageOf(value: number, percentage: number): number {
  return value * percentage / 100;
}
export function simpleInterest(principal: number, rate: number, periods: number): number {
  return arithmeticProgression(principal, principal * rate, periods + 1);
}
