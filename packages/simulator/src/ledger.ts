import type {
  Fill,
  FundsSnapshot,
  OrderIntent,
  PortfolioSnapshot,
  Position,
  Quote,
} from "@trading/core";

import { createId, roundTo } from "@trading/core";
import { buildPortfolioSnapshot } from "@trading/execution";

export interface SimulatorConfig {
  readonly startingCash: number;
  readonly slippageBps: number;
  readonly brokerageFlat: number;
  readonly sttBps: number;
}

export interface LedgerState {
  readonly positions: Position[];
  readonly funds: FundsSnapshot;
}

const calculateFee = (
  quantity: number,
  price: number,
  config: SimulatorConfig,
): number => {
  const notional = quantity * price;
  return roundTo(config.brokerageFlat + notional * (config.sttBps / 10_000), 2);
};

const marketFillPrice = (
  side: OrderIntent["side"],
  quote: Quote,
  slippageBps: number,
): number => {
  const multiplier = side === "BUY" ? 1 + slippageBps / 10_000 : 1 - slippageBps / 10_000;
  return roundTo(quote.lastPrice * multiplier, 2);
};

const upsertPosition = (
  positions: Position[],
  next: Position,
): Position[] => {
  const withoutSymbol = positions.filter((position) => position.symbol !== next.symbol);
  return next.quantity > 0 ? [...withoutSymbol, next] : withoutSymbol;
};

export const initializeFunds = (
  config: SimulatorConfig,
  now: string,
): FundsSnapshot => ({
  availableCash: roundTo(config.startingCash, 2),
  utilizedCash: 0,
  net: roundTo(config.startingCash, 2),
  updatedAt: now,
  source: "SIMULATOR",
});

export const createInitialPortfolio = (
  config: SimulatorConfig,
  now: string,
): PortfolioSnapshot =>
  buildPortfolioSnapshot([], initializeFunds(config, now), now, undefined);

export const simulateFill = (
  currentPositions: Position[],
  currentFunds: FundsSnapshot,
  intent: OrderIntent,
  quote: Quote,
  config: SimulatorConfig,
  now: string,
): {
  readonly fill: Fill;
  readonly positions: Position[];
  readonly funds: FundsSnapshot;
  readonly portfolioSnapshot: PortfolioSnapshot;
} => {
  const fillPrice =
    intent.orderType === "LIMIT" && intent.requestedPrice !== undefined
      ? intent.requestedPrice
      : marketFillPrice(intent.side, quote, config.slippageBps);
  const fee = calculateFee(intent.quantity, fillPrice, config);
  const notional = roundTo(intent.quantity * fillPrice, 2);
  const existing = currentPositions.find((position) => position.symbol === intent.symbol);

  let nextPositions = currentPositions;
  let nextCash = currentFunds.availableCash;

  if (intent.side === "BUY") {
    const totalCost = roundTo(notional + fee, 2);
    if (totalCost > currentFunds.availableCash) {
      throw new Error(`Simulator cash check failed for ${intent.symbol}.`);
    }

    const nextQuantity = (existing?.quantity ?? 0) + intent.quantity;
    const grossCost =
      (existing?.averagePrice ?? 0) * (existing?.quantity ?? 0) + notional;
    const averagePrice = roundTo(grossCost / nextQuantity, 2);

    nextCash = roundTo(currentFunds.availableCash - totalCost, 2);
    nextPositions = upsertPosition(currentPositions, {
      symbol: intent.symbol,
      side: "LONG",
      quantity: nextQuantity,
      averagePrice,
      marketPrice: fillPrice,
      stopPrice: intent.stopPrice,
      openedAt: existing?.openedAt ?? now,
      updatedAt: now,
      realizedPnL: existing?.realizedPnL ?? 0,
      unrealizedPnL: roundTo((fillPrice - averagePrice) * nextQuantity, 2),
    });
  } else {
    if (!existing || existing.quantity < intent.quantity) {
      throw new Error(`Simulator sell rejected for ${intent.symbol}; insufficient position.`);
    }

    nextCash = roundTo(currentFunds.availableCash + notional - fee, 2);
    const remainingQuantity = existing.quantity - intent.quantity;
    const realizedPnL =
      existing.realizedPnL +
      roundTo((fillPrice - existing.averagePrice) * intent.quantity - fee, 2);

    nextPositions = upsertPosition(currentPositions, {
      symbol: intent.symbol,
      side: "LONG",
      quantity: remainingQuantity,
      averagePrice: existing.averagePrice,
      marketPrice: fillPrice,
      stopPrice: remainingQuantity > 0 ? existing.stopPrice : undefined,
      openedAt: existing.openedAt,
      updatedAt: now,
      realizedPnL: roundTo(realizedPnL, 2),
      unrealizedPnL: roundTo(
        remainingQuantity > 0 ? (fillPrice - existing.averagePrice) * remainingQuantity : 0,
        2,
      ),
    });
  }

  const funds: FundsSnapshot = {
    availableCash: nextCash,
    utilizedCash: roundTo(
      nextPositions.reduce(
        (total, position) => total + position.marketPrice * position.quantity,
        0,
      ),
      2,
    ),
    net: roundTo(
      nextCash +
        nextPositions.reduce(
          (total, position) => total + position.marketPrice * position.quantity,
          0,
        ),
      2,
    ),
    updatedAt: now,
    source: "SIMULATOR",
  };

  return {
    fill: {
      id: createId("fill"),
      orderId: "",
      brokerOrderId: "",
      symbol: intent.symbol,
      side: intent.side,
      quantity: intent.quantity,
      price: fillPrice,
      fee,
      slippage:
        intent.orderType === "LIMIT"
          ? 0
          : roundTo(Math.abs(fillPrice - quote.lastPrice) * intent.quantity, 2),
      filledAt: now,
    },
    positions: nextPositions,
    funds,
    portfolioSnapshot: buildPortfolioSnapshot(nextPositions, funds, now, intent.runId),
  };
};
