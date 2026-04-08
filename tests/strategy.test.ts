import { describe, expect, it } from "vitest";

import { evaluateDailyBreakout } from "@trading/core";
import { InMemoryMarketDataAdapter } from "@trading/market-data";

describe("daily breakout strategy", () => {
  it("emits an entry signal on the boosted sample breakout", async () => {
    const marketData = new InMemoryMarketDataAdapter();
    const candles = await marketData.getDailyCandles("NSE:INFY");
    const marketCandles = await marketData.getDailyCandles("NSE:NIFTY 50");
    const quote = await marketData.getQuote("NSE:INFY");

    const decision = evaluateDailyBreakout({
      runId: "run-1",
      symbol: "NSE:INFY",
      candles,
      marketCandles,
      quote,
      now: quote.timestamp,
      config: {
        breakoutLookback: 20,
        atrPeriod: 14,
        atrMultiple: 3,
        stockSmaPeriod: 50,
        marketFastSma: 50,
        marketSlowSma: 200,
      },
    });

    expect(decision.generated).toBe(true);
    expect(decision.signal?.action).toBe("ENTER_LONG");
  });

  it("emits an exit signal when the trailing stop is breached", () => {
    const candles = Array.from({ length: 60 }, (_, index) => ({
      symbol: "NSE:INFY",
      timeframe: "1D" as const,
      timestamp: `2024-01-${String(index + 1).padStart(2, "0")}T00:00:00.000Z`,
      open: 100 + index,
      high: 102 + index,
      low: 98 + index,
      close: 101 + index,
      volume: 1_000,
    }));
    const marketCandles = candles.map((candle) => ({
      ...candle,
      symbol: "NSE:NIFTY 50",
      close: candle.close + 50,
    }));

    const decision = evaluateDailyBreakout({
      runId: "run-1",
      symbol: "NSE:INFY",
      candles,
      marketCandles,
      quote: {
        symbol: "NSE:INFY",
        timestamp: candles.at(-1)!.timestamp,
        lastPrice: 120,
      },
      position: {
        symbol: "NSE:INFY",
        side: "LONG",
        quantity: 10,
        averagePrice: 110,
        marketPrice: 120,
        stopPrice: 130,
        openedAt: candles[20]!.timestamp,
        updatedAt: candles[20]!.timestamp,
        realizedPnL: 0,
        unrealizedPnL: 100,
      },
      now: candles.at(-1)!.timestamp,
      config: {
        breakoutLookback: 20,
        atrPeriod: 14,
        atrMultiple: 2,
        stockSmaPeriod: 50,
        marketFastSma: 50,
        marketSlowSma: 55,
      },
    });

    expect(decision.generated).toBe(true);
    expect(decision.signal?.action).toBe("EXIT_LONG");
  });
});
