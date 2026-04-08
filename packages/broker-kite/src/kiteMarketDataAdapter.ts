import type { Candle, Quote } from "@trading/core";
import type { AppConfig } from "@trading/core";
import type { MarketDataAdapter, InstrumentRecord } from "@trading/market-data";
import type { TradingStorage } from "@trading/storage";

import { createKiteSdk } from "./kiteSdk.js";
import { KiteSessionService } from "./kiteSessionService.js";

const parseInstrument = (value: unknown): InstrumentRecord | null => {
  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as Record<string, unknown>;
  const exchange = typeof record.exchange === "string" ? record.exchange : null;
  const tradingSymbol =
    typeof record.tradingsymbol === "string" ? record.tradingsymbol : null;
  const instrumentToken =
    typeof record.instrument_token === "number" ? record.instrument_token : null;
  const tickSize = typeof record.tick_size === "number" ? record.tick_size : 0.05;
  const lotSize = typeof record.lot_size === "number" ? record.lot_size : 1;

  if (!exchange || !tradingSymbol || instrumentToken === null) {
    return null;
  }

  return {
    symbol: `${exchange}:${tradingSymbol}`,
    exchange,
    tradingSymbol,
    instrumentToken,
    tickSize,
    lotSize,
    lastSyncedAt: new Date().toISOString(),
  };
};

export class KiteMarketDataAdapter implements MarketDataAdapter {
  private readonly config: AppConfig["kite"];

  private readonly storage: TradingStorage;

  private readonly sessionService: KiteSessionService;

  public constructor(config: AppConfig["kite"], storage: TradingStorage) {
    this.config = config;
    this.storage = storage;
    this.sessionService = new KiteSessionService(config, storage);
  }

  public async syncInstruments(): Promise<InstrumentRecord[]> {
    const client = createKiteSdk(this.config, this.sessionService.requireSession());
    const rawInstruments = await client.getInstruments();
    const instruments = rawInstruments
      .map((instrument) => parseInstrument(instrument))
      .filter((instrument): instrument is InstrumentRecord => instrument !== null);
    this.storage.instruments.replaceAll(instruments);
    return instruments;
  }

  public async getDailyCandles(symbol: string): Promise<Candle[]> {
    const instrument = await this.findInstrument(symbol);
    const client = createKiteSdk(this.config, this.sessionService.requireSession());
    const to = new Date();
    const from = new Date();
    from.setUTCDate(to.getUTCDate() - 400);

    const rawCandles = await client.getHistoricalData(
      instrument.instrumentToken,
      "day",
      from,
      to,
      false,
      false,
    );

    return rawCandles
      .map((entry) => this.parseCandle(symbol, entry))
      .filter((entry): entry is Candle => entry !== null);
  }

  public async getQuote(symbol: string): Promise<Quote> {
    const client = createKiteSdk(this.config, this.sessionService.requireSession());
    const response = await client.getQuote([symbol]);
    const record = response[symbol];

    if (!record || typeof record !== "object") {
      throw new Error(`Kite quote response missing ${symbol}.`);
    }

    const quoteRecord = record as Record<string, unknown>;
    const ohlc =
      quoteRecord.ohlc && typeof quoteRecord.ohlc === "object"
        ? (quoteRecord.ohlc as Record<string, unknown>)
        : {};

    return {
      symbol,
      timestamp: this.asTimestamp(quoteRecord.timestamp),
      lastPrice: this.asNumber(quoteRecord.last_price, "last_price"),
      open: this.optionalNumber(ohlc.open),
      high: this.optionalNumber(ohlc.high),
      low: this.optionalNumber(ohlc.low),
      close: this.optionalNumber(ohlc.close),
      volume: this.optionalNumber(quoteRecord.volume),
    };
  }

  private async findInstrument(symbol: string): Promise<InstrumentRecord> {
    const cached = this.storage.instruments.list().find((instrument) => instrument.symbol === symbol);
    if (cached) {
      return cached;
    }

    const refreshed = await this.syncInstruments();
    const instrument = refreshed.find((candidate) => candidate.symbol === symbol);
    if (!instrument) {
      throw new Error(`Instrument ${symbol} was not found in Kite instrument dump.`);
    }

    return instrument;
  }

  private parseCandle(symbol: string, value: unknown): Candle | null {
    if (Array.isArray(value) && value.length >= 6) {
      return {
        symbol,
        timeframe: "1D",
        timestamp: this.asTimestamp(value[0]),
        open: this.asNumber(value[1], "open"),
        high: this.asNumber(value[2], "high"),
        low: this.asNumber(value[3], "low"),
        close: this.asNumber(value[4], "close"),
        volume: this.asNumber(value[5], "volume"),
        source: "kite",
      };
    }

    if (value && typeof value === "object") {
      const record = value as Record<string, unknown>;
      return {
        symbol,
        timeframe: "1D",
        timestamp: this.asTimestamp(record.date ?? record.timestamp),
        open: this.asNumber(record.open, "open"),
        high: this.asNumber(record.high, "high"),
        low: this.asNumber(record.low, "low"),
        close: this.asNumber(record.close, "close"),
        volume: this.asNumber(record.volume, "volume"),
        source: "kite",
      };
    }

    return null;
  }

  private asTimestamp(value: unknown): string {
    if (value instanceof Date) {
      return value.toISOString();
    }

    if (typeof value === "string") {
      return value;
    }

    throw new Error("Expected Kite timestamp field.");
  }

  private asNumber(value: unknown, field: string): number {
    if (typeof value === "number") {
      return value;
    }

    throw new Error(`Expected Kite numeric field ${field}.`);
  }

  private optionalNumber(value: unknown): number | undefined {
    return typeof value === "number" ? value : undefined;
  }
}
