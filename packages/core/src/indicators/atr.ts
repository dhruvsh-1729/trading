import type { Candle } from "../domain/types.js";

const trueRange = (current: Candle, previousClose: number): number =>
  Math.max(
    current.high - current.low,
    Math.abs(current.high - previousClose),
    Math.abs(current.low - previousClose),
  );

export const averageTrueRange = (
  candles: Candle[],
  period: number,
): number | null => {
  if (period <= 0 || candles.length < period + 1) {
    return null;
  }

  const trValues: number[] = [];
  for (let index = candles.length - period; index < candles.length; index += 1) {
    const current = candles[index];
    const previous = candles[index - 1];

    if (!current || !previous) {
      return null;
    }

    trValues.push(trueRange(current, previous.close));
  }

  const sum = trValues.reduce((total, value) => total + value, 0);
  return sum / trValues.length;
};
