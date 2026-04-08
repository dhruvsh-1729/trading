import type { Candle } from "../domain/types.js";

export const highestHigh = (
  candles: Candle[],
  lookback: number,
): number | null => {
  if (lookback <= 0 || candles.length < lookback) {
    return null;
  }

  const window = candles.slice(-lookback);
  return Math.max(...window.map((candle) => candle.high));
};
