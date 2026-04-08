import { describe, expect, it } from "vitest";

import { averageTrueRange, simpleMovingAverage } from "@trading/core";

describe("indicators", () => {
  it("calculates SMA over the latest window", () => {
    expect(simpleMovingAverage([1, 2, 3, 4, 5], 3)).toBe(4);
  });

  it("calculates ATR using the trailing true ranges", () => {
    const candles = [
      { symbol: "NSE:INFY", timeframe: "1D", timestamp: "1", open: 100, high: 105, low: 99, close: 104, volume: 10 },
      { symbol: "NSE:INFY", timeframe: "1D", timestamp: "2", open: 104, high: 108, low: 103, close: 107, volume: 10 },
      { symbol: "NSE:INFY", timeframe: "1D", timestamp: "3", open: 107, high: 112, low: 106, close: 111, volume: 10 },
    ] as const;

    expect(averageTrueRange([...candles], 2)).toBe(5.5);
  });
});
