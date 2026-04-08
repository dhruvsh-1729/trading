import type { Candle } from "@trading/core";

import type { InstrumentRecord } from "./types.js";

interface SeriesDefinition {
  readonly symbol: string;
  readonly exchange: string;
  readonly tradingSymbol: string;
  readonly instrumentToken: number;
  readonly startPrice: number;
  readonly drift: number;
  readonly cycleAmplitude: number;
  readonly cycleLength: number;
  readonly breakoutBoost?: number;
}

const createTradingDates = (count: number): string[] => {
  const dates: string[] = [];
  const cursor = new Date("2024-01-01T00:00:00.000Z");

  while (dates.length < count) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      dates.push(cursor.toISOString());
    }

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return dates;
};

const buildSeries = (definition: SeriesDefinition, dates: string[]): Candle[] => {
  const candles: Candle[] = [];
  let close = definition.startPrice;
  const breakoutIndex = dates.length - 1;

  for (let index = 0; index < dates.length; index += 1) {
    const seasonal =
      Math.sin(index / definition.cycleLength) * definition.cycleAmplitude;
    const drift = definition.drift * index;
    const previousClose = index === 0 ? definition.startPrice : close;
    close = definition.startPrice + drift + seasonal;

    if (definition.breakoutBoost && index === breakoutIndex) {
      close += definition.breakoutBoost;
    }

    const open = previousClose;
    const high = Math.max(open, close) + 4 + (index % 3);
    const low = Math.min(open, close) - 4 - (index % 2);

    candles.push({
      symbol: definition.symbol,
      timeframe: "1D",
      timestamp: dates[index]!,
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
      volume: 100_000 + index * 500,
      source: "sample",
    });
  }

  return candles;
};

const dates = createTradingDates(240);

const definitions: SeriesDefinition[] = [
  {
    symbol: "NSE:NIFTY 50",
    exchange: "NSE",
    tradingSymbol: "NIFTY 50",
    instrumentToken: 256265,
    startPrice: 21_500,
    drift: 8,
    cycleAmplitude: 110,
    cycleLength: 7,
  },
  {
    symbol: "NSE:INFY",
    exchange: "NSE",
    tradingSymbol: "INFY",
    instrumentToken: 408065,
    startPrice: 1_450,
    drift: 2.8,
    cycleAmplitude: 18,
    cycleLength: 4,
    breakoutBoost: 45,
  },
  {
    symbol: "NSE:TCS",
    exchange: "NSE",
    tradingSymbol: "TCS",
    instrumentToken: 2953217,
    startPrice: 3_600,
    drift: 3.2,
    cycleAmplitude: 24,
    cycleLength: 6,
    breakoutBoost: 38,
  },
  {
    symbol: "NSE:RELIANCE",
    exchange: "NSE",
    tradingSymbol: "RELIANCE",
    instrumentToken: 738561,
    startPrice: 2_850,
    drift: 1.1,
    cycleAmplitude: 35,
    cycleLength: 5,
  },
];

export const sampleInstruments: InstrumentRecord[] = definitions.map((definition) => ({
  symbol: definition.symbol,
  exchange: definition.exchange,
  tradingSymbol: definition.tradingSymbol,
  instrumentToken: definition.instrumentToken,
  tickSize: 0.05,
  lotSize: 1,
  lastSyncedAt: dates.at(-1)!,
}));

export const sampleCandlesBySymbol: Record<string, Candle[]> = Object.fromEntries(
  definitions.map((definition) => [definition.symbol, buildSeries(definition, dates)]),
);
