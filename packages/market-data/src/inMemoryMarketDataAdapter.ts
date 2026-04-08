import type { Candle, Quote } from "@trading/core";

import { sampleCandlesBySymbol, sampleInstruments } from "./sampleData.js";
import type { InstrumentRecord, MarketDataAdapter } from "./types.js";

export interface InMemoryMarketDataAdapterOptions {
  readonly candlesBySymbol?: Record<string, Candle[]>;
  readonly instruments?: InstrumentRecord[];
  readonly cursorIndex?: number;
}

export class InMemoryMarketDataAdapter implements MarketDataAdapter {
  private readonly candlesBySymbol: Record<string, Candle[]>;

  private readonly instruments: InstrumentRecord[];

  private cursorIndex: number;

  public constructor(options: InMemoryMarketDataAdapterOptions = {}) {
    this.candlesBySymbol = options.candlesBySymbol ?? sampleCandlesBySymbol;
    this.instruments = options.instruments ?? sampleInstruments;
    const maxIndex = this.maximumIndex();
    this.cursorIndex = options.cursorIndex ?? maxIndex;
  }

  public setCursorIndex(index: number): void {
    const bounded = Math.max(0, Math.min(index, this.maximumIndex()));
    this.cursorIndex = bounded;
  }

  public async getDailyCandles(symbol: string): Promise<Candle[]> {
    const candles = this.candlesBySymbol[symbol];
    if (!candles) {
      throw new Error(`No sample candles configured for ${symbol}.`);
    }

    return candles.slice(0, this.cursorIndex + 1);
  }

  public async getQuote(symbol: string): Promise<Quote> {
    const candles = this.candlesBySymbol[symbol];
    const candle = candles?.[this.cursorIndex];
    if (!candle) {
      throw new Error(`No quote available for ${symbol} at cursor ${this.cursorIndex}.`);
    }

    return {
      symbol,
      timestamp: candle.timestamp,
      lastPrice: candle.close,
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
      volume: candle.volume,
    };
  }

  public async syncInstruments(): Promise<InstrumentRecord[]> {
    return this.instruments;
  }

  private maximumIndex(): number {
    return Object.values(this.candlesBySymbol)
      .map((candles) => candles.length - 1)
      .reduce((currentMax, value) => Math.max(currentMax, value), 0);
  }
}
