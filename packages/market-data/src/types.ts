import type { Candle, Quote } from "@trading/core";

export interface InstrumentRecord {
  readonly symbol: string;
  readonly exchange: string;
  readonly tradingSymbol: string;
  readonly instrumentToken: number;
  readonly tickSize: number;
  readonly lotSize: number;
  readonly lastSyncedAt: string;
}

export interface MarketDataAdapter {
  getDailyCandles(symbol: string): Promise<Candle[]>;
  getQuote(symbol: string): Promise<Quote>;
  syncInstruments(): Promise<InstrumentRecord[]>;
}
