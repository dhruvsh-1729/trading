import {
  evaluateDailyBreakout,
  evaluateRisk,
  type DailyBreakoutStrategyConfig,
  type FundsSnapshot,
  type JsonValue,
  type PortfolioSnapshot,
  type Position,
  type Quote,
  type RiskEngineConfig,
  type RunContext,
} from "@trading/core";
import type { MarketDataAdapter } from "@trading/market-data";

import { buildPortfolioSnapshot } from "./portfolio.js";
import type { ExecutionAdapter, PublishEvent, TradingStateStore } from "./types.js";

export interface TradingCycleRunnerOptions {
  readonly runContext: RunContext;
  readonly marketData: MarketDataAdapter;
  readonly executionAdapter: ExecutionAdapter;
  readonly storage: TradingStateStore;
  readonly publishEvent: PublishEvent;
  readonly marketRegimeSymbol: string;
  readonly strategyConfig: DailyBreakoutStrategyConfig;
  readonly riskConfig: RiskEngineConfig;
}

export interface TradingCycleResult {
  readonly runId: string;
  readonly mode: RunContext["mode"];
  readonly processedSymbols: number;
  readonly generatedSignals: number;
  readonly acceptedSignals: number;
  readonly placedOrders: number;
  readonly errors: string[];
  readonly portfolio: PortfolioSnapshot;
}

const clonePositions = (positions: Position[]): Position[] =>
  positions.map((position) => ({ ...position }));

const replacePositions = (
  current: Position[],
  next: Position[],
): Position[] => {
  const nextMap = new Map(next.map((position) => [position.symbol, position]));
  return [...nextMap.values()].filter((position) => position.quantity > 0);
};

const emitRiskEvent = async (
  accepted: boolean,
  publishEvent: PublishEvent,
  runContext: RunContext,
  payload: Record<string, JsonValue>,
  createdAt: string,
): Promise<void> => {
  await publishEvent({
    runId: runContext.runId,
    mode: runContext.mode,
    type: accepted ? "risk.accepted" : "risk.rejected",
    severity: accepted ? "INFO" : "WARN",
    createdAt,
    payload,
  });
};

const asPayload = (value: Record<string, JsonValue>): Record<string, JsonValue> => value;

const serializePayload = (value: unknown): Record<string, JsonValue> =>
  JSON.parse(JSON.stringify(value)) as Record<string, JsonValue>;

export const runTradingCycle = async ({
  runContext,
  marketData,
  executionAdapter,
  storage,
  publishEvent,
  marketRegimeSymbol,
  strategyConfig,
  riskConfig,
}: TradingCycleRunnerOptions): Promise<TradingCycleResult> => {
  storage.createRun(runContext);

  await publishEvent({
    runId: runContext.runId,
    mode: runContext.mode,
    type: "run.started",
    severity: "INFO",
    createdAt: runContext.startedAt,
    payload: asPayload({
      symbols: runContext.symbols,
      trigger: runContext.trigger,
    }),
  });

  const errors: string[] = [];
  let generatedSignals = 0;
  let acceptedSignals = 0;
  let placedOrders = 0;
  let positions = clonePositions(await executionAdapter.getPositions());
  let funds: FundsSnapshot = await executionAdapter.getFunds();
  let portfolio =
    storage.latestPortfolioSnapshot() ??
    buildPortfolioSnapshot(positions, funds, runContext.startedAt, runContext.runId);

  const marketCandles = await marketData.getDailyCandles(marketRegimeSymbol);

  for (const symbol of runContext.symbols) {
    try {
      const candles = await marketData.getDailyCandles(symbol);
      const quote: Quote = await marketData.getQuote(symbol);
      const position = positions.find((openPosition) => openPosition.symbol === symbol);

      const signalDecision = evaluateDailyBreakout({
        runId: runContext.runId,
        symbol,
        candles,
        marketCandles,
        quote,
        now: quote.timestamp,
        config: strategyConfig,
        ...(position ? { position } : {}),
      });

      if (!signalDecision.generated || !signalDecision.signal) {
        continue;
      }

      generatedSignals += 1;
      storage.saveSignal(signalDecision.signal);
      await publishEvent({
        runId: runContext.runId,
        mode: runContext.mode,
        type: "signal.generated",
        severity: "INFO",
        createdAt: signalDecision.signal.generatedAt,
        payload: asPayload({
          symbol,
          action: signalDecision.signal.action,
          reason: signalDecision.signal.reason,
          price: signalDecision.signal.price,
          stopPrice: signalDecision.signal.stopPrice ?? null,
        }),
      });

      const riskDecision = evaluateRisk({
        signal: signalDecision.signal,
        quote,
        portfolio,
        positions,
        funds,
        config: riskConfig,
        mode: runContext.mode,
      });

      await emitRiskEvent(
        riskDecision.accepted,
        publishEvent,
        runContext,
        asPayload({
          symbol,
          reasons: riskDecision.reasons,
          estimatedRiskAmount: riskDecision.estimatedRiskAmount,
          portfolioRiskAfter: riskDecision.portfolioRiskAfter,
        }),
        quote.timestamp,
      );

      if (!riskDecision.accepted || !riskDecision.orderIntent) {
        continue;
      }

      acceptedSignals += 1;
      storage.saveOrderIntent(riskDecision.orderIntent);
      await publishEvent({
        runId: runContext.runId,
        mode: runContext.mode,
        type: "order.intent.created",
        severity: "INFO",
        createdAt: riskDecision.orderIntent.createdAt,
        payload: asPayload({
          symbol,
          quantity: riskDecision.orderIntent.quantity,
          side: riskDecision.orderIntent.side,
          orderType: riskDecision.orderIntent.orderType,
        }),
      });

      const executionResult = await executionAdapter.placeOrder(riskDecision.orderIntent, {
        runContext,
        quote,
        now: quote.timestamp,
      });

      storage.updateOrderIntentStatus(riskDecision.orderIntent.id, executionResult.placedOrder.status);
      storage.saveOrder(executionResult.placedOrder);
      placedOrders += 1;

      await publishEvent({
        runId: runContext.runId,
        mode: runContext.mode,
        type: "order.placed",
        severity: "INFO",
        createdAt: executionResult.placedOrder.placedAt,
        payload: asPayload({
          symbol,
          orderId: executionResult.placedOrder.id,
          brokerOrderId: executionResult.placedOrder.brokerOrderId,
          status: executionResult.placedOrder.status,
        }),
      });

      for (const fill of executionResult.fills) {
        storage.saveFill(fill);
        await publishEvent({
          runId: runContext.runId,
          mode: runContext.mode,
          type: "order.filled",
          severity: "INFO",
          createdAt: fill.filledAt,
          payload: asPayload({
            symbol: fill.symbol,
            orderId: fill.orderId,
            quantity: fill.quantity,
            price: fill.price,
            fee: fill.fee,
          }),
        });
      }

      positions = replacePositions(positions, executionResult.positions);
      for (const updatedPosition of executionResult.positions) {
        if (updatedPosition.quantity > 0) {
          storage.savePosition(updatedPosition);
        } else {
          storage.deletePosition(updatedPosition.symbol);
        }

        await publishEvent({
          runId: runContext.runId,
          mode: runContext.mode,
          type: "position.updated",
          severity: "INFO",
          createdAt: updatedPosition.updatedAt,
          payload: asPayload({
            symbol: updatedPosition.symbol,
            quantity: updatedPosition.quantity,
            averagePrice: updatedPosition.averagePrice,
            unrealizedPnL: updatedPosition.unrealizedPnL,
            realizedPnL: updatedPosition.realizedPnL,
          }),
        });
      }

      portfolio = executionResult.portfolioSnapshot;
      storage.savePortfolioSnapshot(portfolio);

      await publishEvent({
        runId: runContext.runId,
        mode: runContext.mode,
        type: "portfolio.updated",
        severity: "INFO",
        createdAt: portfolio.generatedAt,
        payload: serializePayload(portfolio),
      });

      funds = {
        availableCash: portfolio.cash,
        utilizedCash: portfolio.holdingsValue,
        net: portfolio.totalEquity,
        updatedAt: portfolio.generatedAt,
        source: executionAdapter.getMode() === "LIVE" ? "KITE" : "SIMULATOR",
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`${symbol}: ${message}`);

      await publishEvent({
        runId: runContext.runId,
        mode: runContext.mode,
        type: "error.occurred",
        severity: "ERROR",
        createdAt: new Date().toISOString(),
        payload: asPayload({
          symbol,
          message,
        }),
      });
    }
  }

  const completedAt = new Date().toISOString();
  storage.completeRun(runContext.runId, completedAt, errors.length > 0 ? errors.join("; ") : undefined);

  await publishEvent({
    runId: runContext.runId,
    mode: runContext.mode,
    type: "run.completed",
    severity: errors.length > 0 ? "WARN" : "INFO",
    createdAt: completedAt,
    payload: asPayload({
      processedSymbols: runContext.symbols.length,
      generatedSignals,
      acceptedSignals,
      placedOrders,
      errors,
    }),
  });

  return {
    runId: runContext.runId,
    mode: runContext.mode,
    processedSymbols: runContext.symbols.length,
    generatedSignals,
    acceptedSignals,
    placedOrders,
    errors,
    portfolio,
  };
};
