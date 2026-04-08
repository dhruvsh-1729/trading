import {
  type Candle,
  type Position,
  type Quote,
  type Signal,
  type SignalDecision,
} from "../domain/types.js";
import { averageTrueRange, highestHigh, simpleMovingAverage } from "../indicators/index.js";
import { createId } from "../utils/id.js";
import { roundTo } from "../utils/math.js";

export interface DailyBreakoutStrategyConfig {
  readonly breakoutLookback: number;
  readonly atrPeriod: number;
  readonly atrMultiple: number;
  readonly stockSmaPeriod: number;
  readonly marketFastSma: number;
  readonly marketSlowSma: number;
}

export interface DailyBreakoutInput {
  readonly runId: string;
  readonly symbol: string;
  readonly candles: Candle[];
  readonly marketCandles: Candle[];
  readonly quote: Quote;
  readonly position?: Position;
  readonly now: string;
  readonly config: DailyBreakoutStrategyConfig;
}

const latestClose = (candles: Candle[]): number | null => {
  const candle = candles.at(-1);
  return candle ? candle.close : null;
};

const calculateTrailingStop = (
  candles: Candle[],
  position: Position,
  atr: number,
  atrMultiple: number,
): number => {
  const candlesSinceEntry = candles.filter((candle) => candle.timestamp >= position.openedAt);
  const evaluationWindow = candlesSinceEntry.length > 0 ? candlesSinceEntry : candles;
  const highestSinceEntry = Math.max(...evaluationWindow.map((candle) => candle.high), position.marketPrice);

  return Math.max(position.stopPrice ?? 0, highestSinceEntry - atr * atrMultiple);
};

const noSignal = (...reasons: string[]): SignalDecision => ({
  generated: false,
  reasons,
});

const buildSignal = (signal: Signal): SignalDecision => ({
  generated: true,
  reasons: [signal.reason],
  signal,
});

export const evaluateDailyBreakout = ({
  runId,
  symbol,
  candles,
  marketCandles,
  quote,
  position,
  now,
  config,
}: DailyBreakoutInput): SignalDecision => {
  const stockClose = latestClose(candles);
  const marketClose = latestClose(marketCandles);

  if (stockClose === null || marketClose === null) {
    return noSignal("Missing candle data.");
  }

  const stockSma = simpleMovingAverage(
    candles.map((candle) => candle.close),
    config.stockSmaPeriod,
  );
  const marketFastSma = simpleMovingAverage(
    marketCandles.map((candle) => candle.close),
    config.marketFastSma,
  );
  const marketSlowSma = simpleMovingAverage(
    marketCandles.map((candle) => candle.close),
    config.marketSlowSma,
  );
  const atr = averageTrueRange(candles, config.atrPeriod);

  if (stockSma === null || marketFastSma === null || marketSlowSma === null || atr === null) {
    return noSignal("Not enough data for indicators.");
  }

  const marketRegimePositive = marketClose > marketFastSma && marketFastSma > marketSlowSma;
  const stockTrendPositive = stockClose > stockSma;

  if (position && position.quantity > 0) {
    const trailingStop = roundTo(
      calculateTrailingStop(candles, position, atr, config.atrMultiple),
      2,
    );

    if (quote.lastPrice <= trailingStop) {
      return buildSignal({
        id: createId("signal"),
        runId,
        symbol,
        timeframe: "1D",
        action: "EXIT_LONG",
        generatedAt: now,
        price: quote.lastPrice,
        stopPrice: trailingStop,
        reason: `ATR trailing stop breached at ${trailingStop}.`,
        metadata: {
          atr,
          trailingStop,
          marketRegimePositive,
          stockTrendPositive,
        },
      });
    }

    return noSignal("Long position remains active.");
  }

  if (!marketRegimePositive) {
    return noSignal("Market regime filter rejected entry.");
  }

  if (!stockTrendPositive) {
    return noSignal("Stock trend filter rejected entry.");
  }

  const priorCandles = candles.slice(0, -1);
  const breakoutLevel = highestHigh(priorCandles, config.breakoutLookback);

  if (breakoutLevel === null) {
    return noSignal("Not enough history for breakout window.");
  }

  if (quote.lastPrice <= breakoutLevel) {
    return noSignal("Price has not broken out above prior range.");
  }

  const stopPrice = roundTo(quote.lastPrice - atr * config.atrMultiple, 2);
  if (stopPrice <= 0 || stopPrice >= quote.lastPrice) {
    return noSignal("Calculated stop is invalid.");
  }

  return buildSignal({
    id: createId("signal"),
    runId,
    symbol,
    timeframe: "1D",
    action: "ENTER_LONG",
    generatedAt: now,
    price: quote.lastPrice,
    stopPrice,
    reason: `Daily breakout above ${roundTo(breakoutLevel, 2)} with ATR stop ${stopPrice}.`,
    metadata: {
      atr,
      breakoutLevel,
      marketRegimePositive,
      stockTrendPositive,
    },
  });
};
