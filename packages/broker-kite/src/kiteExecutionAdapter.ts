import type {
  FundsSnapshot,
  OrderIntent,
  PlacedOrder,
  Position,
} from "@trading/core";

import { buildPortfolioSnapshot } from "@trading/execution";
import type {
  ExecutionAdapter,
  ModifyOrderInput,
  PlaceOrderContext,
  PlaceOrderResult,
  ReconciliationInput,
} from "@trading/execution";
import type { AppConfig } from "@trading/core";
import { createId, roundTo } from "@trading/core";
import type { TradingStorage } from "@trading/storage";

import { reconcileWithBrokerState } from "./kiteReconciliation.js";
import { createKiteSdk } from "./kiteSdk.js";
import { KiteSessionService } from "./kiteSessionService.js";

const parseSymbol = (symbol: string): { exchange: string; tradingSymbol: string } => {
  const separatorIndex = symbol.indexOf(":");
  if (separatorIndex <= 0) {
    throw new Error(`Expected exchange-prefixed symbol, received ${symbol}.`);
  }

  return {
    exchange: symbol.slice(0, separatorIndex),
    tradingSymbol: symbol.slice(separatorIndex + 1),
  };
};

const normalizePlacedOrder = (
  order: Record<string, unknown>,
  mode: "LIVE",
): PlacedOrder | null => {
  const orderId = typeof order.order_id === "string" ? order.order_id : null;
  const tradingSymbol = typeof order.tradingsymbol === "string" ? order.tradingsymbol : null;
  const exchange = typeof order.exchange === "string" ? order.exchange : null;
  const transactionType =
    typeof order.transaction_type === "string" ? order.transaction_type : null;
  const orderType = typeof order.order_type === "string" ? order.order_type : null;
  const quantity = typeof order.quantity === "number" ? order.quantity : null;
  const status = typeof order.status === "string" ? order.status : "PLACED";
  const timestamp = order.order_timestamp ?? order.exchange_timestamp ?? new Date();

  if (!orderId || !tradingSymbol || !exchange || !transactionType || !orderType || quantity === null) {
    return null;
  }

  return {
    id: orderId,
    runId: "live-broker",
    intentId: createId("external"),
    brokerOrderId: orderId,
    mode,
    symbol: `${exchange}:${tradingSymbol}`,
    side: transactionType === "SELL" ? "SELL" : "BUY",
    orderType: orderType === "LIMIT" ? "LIMIT" : "MARKET",
    quantity,
    requestedPrice: typeof order.price === "number" ? order.price : undefined,
    averagePrice:
      typeof order.average_price === "number" ? order.average_price : undefined,
    status:
      status === "COMPLETE"
        ? "FILLED"
        : status === "CANCELLED"
          ? "CANCELLED"
          : status === "REJECTED"
            ? "REJECTED"
            : "PLACED",
    placedAt: timestamp instanceof Date ? timestamp.toISOString() : String(timestamp),
    updatedAt: timestamp instanceof Date ? timestamp.toISOString() : String(timestamp),
  };
};

export class KiteExecutionAdapter implements ExecutionAdapter {
  private readonly config: AppConfig["kite"];

  private readonly storage: TradingStorage;

  private readonly sessionService: KiteSessionService;

  public constructor(config: AppConfig["kite"], storage: TradingStorage) {
    this.config = config;
    this.storage = storage;
    this.sessionService = new KiteSessionService(config, storage);
  }

  public getMode(): "LIVE" {
    return "LIVE";
  }

  public async placeOrder(
    intent: OrderIntent,
    context: PlaceOrderContext,
  ): Promise<PlaceOrderResult> {
    const session = this.sessionService.requireSession();
    const client = createKiteSdk(this.config, session);
    const { exchange, tradingSymbol } = parseSymbol(intent.symbol);

    const response = await client.placeOrder("regular", {
      tradingsymbol: tradingSymbol,
      exchange,
      transaction_type: intent.side,
      quantity: intent.quantity,
      order_type: intent.orderType,
      product: "CNC",
      validity: "DAY",
      price: intent.orderType === "LIMIT" ? intent.requestedPrice : undefined,
      tag: intent.id,
    });

    const brokerOrderId =
      typeof response === "string"
        ? response
        : typeof response.order_id === "string"
          ? response.order_id
          : createId("kite_order");
    const positions = await this.getPositions();
    const funds = await this.getFunds();

    return {
      placedOrder: {
        id: createId("order"),
        runId: intent.runId,
        intentId: intent.id,
        brokerOrderId,
        mode: "LIVE",
        symbol: intent.symbol,
        side: intent.side,
        orderType: intent.orderType,
        quantity: intent.quantity,
        requestedPrice: intent.requestedPrice,
        averagePrice: undefined,
        status: "PLACED",
        placedAt: context.now,
        updatedAt: context.now,
      },
      brokerOrder: {
        brokerOrderId,
        symbol: intent.symbol,
        exchange,
        side: intent.side,
        orderType: intent.orderType,
        quantity: intent.quantity,
        filledQuantity: 0,
        pendingQuantity: intent.quantity,
        price: intent.requestedPrice,
        averagePrice: undefined,
        status: "PLACED",
        updatedAt: context.now,
        rawStatus: "PLACED",
      },
      fills: [],
      positions,
      portfolioSnapshot: buildPortfolioSnapshot(
        positions,
        funds,
        context.now,
        intent.runId,
        "LIVE mode active. Broker execution is asynchronous; placement does not imply fill.",
      ),
    };
  }

  public async cancelOrder(orderId: string, now: string): Promise<PlacedOrder> {
    const client = createKiteSdk(this.config, this.sessionService.requireSession());
    await client.cancelOrder("regular", orderId);

    const existing = this.storage.trades
      .listOrders()
      .find((order) => order.brokerOrderId === orderId || order.id === orderId);
    if (!existing) {
      throw new Error(`Local order ${orderId} not found for cancellation.`);
    }

    return {
      ...existing,
      status: "CANCELLED",
      updatedAt: now,
    };
  }

  public async modifyOrder(
    orderId: string,
    patch: ModifyOrderInput,
    now: string,
  ): Promise<PlacedOrder> {
    const existing = this.storage.trades
      .listOrders()
      .find((order) => order.brokerOrderId === orderId || order.id === orderId);
    if (!existing) {
      throw new Error(`Local order ${orderId} not found for modification.`);
    }

    const client = createKiteSdk(this.config, this.sessionService.requireSession());
    await client.modifyOrder("regular", existing.brokerOrderId, {
      quantity: patch.quantity,
      price: patch.requestedPrice,
    });

    return {
      ...existing,
      quantity: patch.quantity ?? existing.quantity,
      requestedPrice: patch.requestedPrice ?? existing.requestedPrice,
      updatedAt: now,
    };
  }

  public async getOrders(): Promise<PlacedOrder[]> {
    const client = createKiteSdk(this.config, this.sessionService.requireSession());
    const orders = await client.getOrders();
    return orders
      .map((entry) =>
        entry && typeof entry === "object"
          ? normalizePlacedOrder(entry as Record<string, unknown>, "LIVE")
          : null,
      )
      .filter((entry): entry is PlacedOrder => entry !== null);
  }

  public async getPositions(): Promise<Position[]> {
    const client = createKiteSdk(this.config, this.sessionService.requireSession());
    const holdings = await client.getHoldings();
    const positionsResponse = await client.getPositions();

    const result: Position[] = [];

    for (const holding of holdings) {
      if (!holding || typeof holding !== "object") {
        continue;
      }

      const record = holding as Record<string, unknown>;
      const tradingsymbol =
        typeof record.tradingsymbol === "string" ? record.tradingsymbol : null;
      const exchange = typeof record.exchange === "string" ? record.exchange : null;
      const quantity = typeof record.quantity === "number" ? record.quantity : 0;
      if (!tradingsymbol || !exchange || quantity <= 0) {
        continue;
      }

      const averagePrice =
        typeof record.average_price === "number" ? record.average_price : 0;
      const lastPrice = typeof record.last_price === "number" ? record.last_price : averagePrice;
      const pnl = typeof record.pnl === "number" ? record.pnl : 0;
      result.push({
        symbol: `${exchange}:${tradingsymbol}`,
        side: "LONG",
        quantity,
        averagePrice,
        marketPrice: lastPrice,
        openedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        realizedPnL: 0,
        unrealizedPnL: pnl,
      });
    }

    const netPositions = Array.isArray(positionsResponse.net)
      ? positionsResponse.net
      : [];
    for (const position of netPositions) {
      if (!position || typeof position !== "object") {
        continue;
      }

      const record = position as Record<string, unknown>;
      const tradingsymbol =
        typeof record.tradingsymbol === "string" ? record.tradingsymbol : null;
      const exchange = typeof record.exchange === "string" ? record.exchange : null;
      const quantity = typeof record.quantity === "number" ? record.quantity : 0;
      if (!tradingsymbol || !exchange || quantity <= 0) {
        continue;
      }

      const symbol = `${exchange}:${tradingsymbol}`;
      const averagePrice =
        typeof record.average_price === "number" ? record.average_price : 0;
      const lastPrice = typeof record.last_price === "number" ? record.last_price : averagePrice;
      const realizedRaw =
        typeof record.realised === "number"
          ? record.realised
          : typeof record.realized === "number"
            ? record.realized
            : 0;
      const unrealizedRaw =
        typeof record.unrealised === "number"
          ? record.unrealised
          : typeof record.unrealized === "number"
            ? record.unrealized
            : 0;
      const existingIndex = result.findIndex((entry) => entry.symbol === symbol);
      const mapped: Position = {
        symbol,
        side: "LONG",
        quantity,
        averagePrice,
        marketPrice: lastPrice,
        openedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        realizedPnL: realizedRaw,
        unrealizedPnL: unrealizedRaw,
      };

      if (existingIndex >= 0) {
        result[existingIndex] = mapped;
      } else {
        result.push(mapped);
      }
    }

    return result;
  }

  public async getFunds(): Promise<FundsSnapshot> {
    const client = createKiteSdk(this.config, this.sessionService.requireSession());
    const margins = await client.getMargins("equity");
    const available = this.asRecord(margins.available);

    const availableCash =
      this.optionalNumber(available.live_balance) ??
      this.optionalNumber(available.cash) ??
      this.optionalNumber(available.net) ??
      0;

    return {
      availableCash: roundTo(availableCash, 2),
      utilizedCash: 0,
      net: roundTo(
        this.optionalNumber(margins.net) ??
          availableCash,
        2,
      ),
      updatedAt: new Date().toISOString(),
      source: "KITE",
    };
  }

  public async reconcile(input: ReconciliationInput) {
    const brokerOrders = await this.getOrders();
    const brokerPositions = await this.getPositions();
    return reconcileWithBrokerState(
      input.localOrders,
      brokerOrders,
      input.localPositions,
      brokerPositions,
      input.localIntents,
      input.checkedAt,
    );
  }

  private asRecord(value: unknown): Record<string, unknown> {
    return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  }

  private optionalNumber(value: unknown): number | undefined {
    return typeof value === "number" ? value : undefined;
  }
}
