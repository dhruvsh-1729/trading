import type {
  BrokerOrder,
  FundsSnapshot,
  OrderIntent,
  PlacedOrder,
  Position,
  ReconciliationResult,
} from "@trading/core";

import { createId } from "@trading/core";
import type {
  ExecutionAdapter,
  ModifyOrderInput,
  PlaceOrderContext,
  PlaceOrderResult,
  ReconciliationInput,
} from "@trading/execution";
import type { TradingStorage } from "@trading/storage";

import {
  createInitialPortfolio,
  initializeFunds,
  simulateFill,
  type SimulatorConfig,
} from "./ledger.js";

export class SimulatorExecutionAdapter implements ExecutionAdapter {
  private readonly storage: TradingStorage;

  private readonly config: SimulatorConfig;

  public constructor(storage: TradingStorage, config: SimulatorConfig) {
    this.storage = storage;
    this.config = config;
  }

  public getMode(): "SIMULATOR" {
    return "SIMULATOR";
  }

  public async placeOrder(
    intent: OrderIntent,
    context: PlaceOrderContext,
  ): Promise<PlaceOrderResult> {
    const currentPositions = this.storage.portfolio.listPositions();
    const currentFunds = await this.getFunds();
    const currentPortfolio = this.storage.portfolio.latestSnapshot() ?? createInitialPortfolio(this.config, context.now);

    const isLimitCrossed =
      intent.orderType === "LIMIT" && intent.requestedPrice !== undefined
        ? (intent.side === "BUY" && context.quote.lastPrice <= intent.requestedPrice) ||
          (intent.side === "SELL" && context.quote.lastPrice >= intent.requestedPrice)
        : false;
    const shouldFillImmediately = intent.orderType === "MARKET" || isLimitCrossed;

    const baseOrder: PlacedOrder = {
      id: createId("order"),
      runId: intent.runId,
      intentId: intent.id,
      brokerOrderId: createId("sim"),
      mode: "SIMULATOR",
      symbol: intent.symbol,
      side: intent.side,
      orderType: intent.orderType,
      quantity: intent.quantity,
      requestedPrice: intent.requestedPrice,
      averagePrice: undefined,
      status: shouldFillImmediately ? "FILLED" : "OPEN",
      placedAt: context.now,
      updatedAt: context.now,
    };

    const brokerOrderBase: BrokerOrder = {
      brokerOrderId: baseOrder.brokerOrderId,
      symbol: intent.symbol,
      exchange: "SIM",
      side: intent.side,
      orderType: intent.orderType,
      quantity: intent.quantity,
      filledQuantity: 0,
      pendingQuantity: intent.quantity,
      price: intent.requestedPrice,
      averagePrice: undefined,
      status: baseOrder.status,
      updatedAt: context.now,
      rawStatus: baseOrder.status,
    };

    if (!shouldFillImmediately) {
      return {
        placedOrder: baseOrder,
        brokerOrder: brokerOrderBase,
        fills: [],
        positions: currentPositions,
        portfolioSnapshot: {
          ...currentPortfolio,
          id: createId("portfolio"),
          generatedAt: context.now,
          runId: intent.runId,
        },
      };
    }

    const fillState = simulateFill(
      currentPositions,
      currentFunds,
      intent,
      context.quote,
      this.config,
      context.now,
    );

    const fill = {
      ...fillState.fill,
      orderId: baseOrder.id,
      brokerOrderId: baseOrder.brokerOrderId,
    };

    return {
      placedOrder: {
        ...baseOrder,
        averagePrice: fill.price,
        status: "FILLED",
      },
      brokerOrder: {
        ...brokerOrderBase,
        filledQuantity: intent.quantity,
        pendingQuantity: 0,
        averagePrice: fill.price,
        status: "FILLED",
      },
      fills: [fill],
      positions: fillState.positions,
      portfolioSnapshot: fillState.portfolioSnapshot,
    };
  }

  public async cancelOrder(orderId: string, now: string): Promise<PlacedOrder> {
    const order = this.storage.trades.listOrders().find((candidate) => candidate.id === orderId);
    if (!order) {
      throw new Error(`Simulator order ${orderId} not found.`);
    }

    const nextOrder: PlacedOrder = {
      ...order,
      status: "CANCELLED",
      updatedAt: now,
    };
    this.storage.trades.updateOrder(nextOrder);
    return nextOrder;
  }

  public async modifyOrder(
    orderId: string,
    patch: ModifyOrderInput,
    now: string,
  ): Promise<PlacedOrder> {
    const order = this.storage.trades.listOrders().find((candidate) => candidate.id === orderId);
    if (!order) {
      throw new Error(`Simulator order ${orderId} not found.`);
    }

    if (order.status !== "OPEN" && order.status !== "PLACED") {
      throw new Error(`Simulator order ${orderId} is not modifiable.`);
    }

    const nextOrder: PlacedOrder = {
      ...order,
      quantity: patch.quantity ?? order.quantity,
      requestedPrice: patch.requestedPrice ?? order.requestedPrice,
      updatedAt: now,
    };
    this.storage.trades.updateOrder(nextOrder);
    return nextOrder;
  }

  public async getOrders(): Promise<PlacedOrder[]> {
    return this.storage.trades.listOrders();
  }

  public async getPositions(): Promise<Position[]> {
    return this.storage.portfolio.listPositions();
  }

  public async getFunds(): Promise<FundsSnapshot> {
    const snapshot = this.storage.portfolio.latestSnapshot();
    if (!snapshot) {
      const now = new Date().toISOString();
      this.storage.portfolio.saveSnapshot(createInitialPortfolio(this.config, now));
      return initializeFunds(this.config, now);
    }

    return {
      availableCash: snapshot.cash,
      utilizedCash: snapshot.holdingsValue,
      net: snapshot.totalEquity,
      updatedAt: snapshot.generatedAt,
      source: "SIMULATOR",
    };
  }

  public async reconcile(input: ReconciliationInput): Promise<ReconciliationResult> {
    const localOrders = this.storage.trades.listOrders();
    const storagePositions = this.storage.portfolio.listPositions();
    const missingLocalOrders = input.localOrders
      .filter((order) => !localOrders.some((storedOrder) => storedOrder.id === order.id))
      .map((order) => order.id);
    const missingBrokerOrders: string[] = [];
    const positionDiffs = input.localPositions
      .filter((localPosition) => {
        const stored = storagePositions.find((position) => position.symbol === localPosition.symbol);
        return stored?.quantity !== localPosition.quantity;
      })
      .map((localPosition) => ({
        symbol: localPosition.symbol,
        localQuantity: localPosition.quantity,
        brokerQuantity:
          storagePositions.find((position) => position.symbol === localPosition.symbol)?.quantity ?? 0,
      }));

    const unresolvedIntentIds = input.localIntents
      .filter(
        (intent) => !localOrders.some((order) => order.intentId === intent.id),
      )
      .map((intent) => intent.id);

    return {
      ok:
        missingLocalOrders.length === 0 &&
        missingBrokerOrders.length === 0 &&
        positionDiffs.length === 0 &&
        unresolvedIntentIds.length === 0,
      checkedAt: input.checkedAt,
      matchedOrderCount: localOrders.length,
      missingLocalOrders,
      missingBrokerOrders,
      unresolvedIntentIds,
      positionDiffs,
      warnings: [],
    };
  }
}
