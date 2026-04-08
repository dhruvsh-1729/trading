import type { OrderIntent, PlacedOrder, Position, Signal } from "@trading/core";
import type { TradingStateStore } from "@trading/execution";
import type { TradingStorage } from "@trading/storage";

export const createStateStore = (storage: TradingStorage): TradingStateStore => ({
  createRun: storage.runs.create.bind(storage.runs),
  completeRun: storage.runs.complete.bind(storage.runs),
  saveSignal: storage.trades.insertSignal.bind(storage.trades),
  saveOrderIntent: storage.trades.insertIntent.bind(storage.trades),
  updateOrderIntentStatus: storage.trades.updateIntentStatus.bind(storage.trades),
  saveOrder: storage.trades.insertOrder.bind(storage.trades),
  updateOrder: storage.trades.updateOrder.bind(storage.trades),
  saveFill: storage.trades.insertFill.bind(storage.trades),
  savePosition: storage.portfolio.upsertPosition.bind(storage.portfolio),
  deletePosition: storage.portfolio.deletePosition.bind(storage.portfolio),
  savePortfolioSnapshot: storage.portfolio.saveSnapshot.bind(storage.portfolio),
  latestPortfolioSnapshot: storage.portfolio.latestSnapshot.bind(storage.portfolio),
  listSignals: storage.trades.listSignals.bind(storage.trades),
  listOrderIntents: storage.trades.listIntents.bind(storage.trades),
  listOrders: storage.trades.listOrders.bind(storage.trades),
  listPositions: storage.portfolio.listPositions.bind(storage.portfolio),
  unresolvedIntentIds: storage.trades.unresolvedIntentIds.bind(storage.trades),
});

export const createPosition = (overrides: Partial<Position> = {}): Position => ({
  symbol: "NSE:INFY",
  side: "LONG",
  quantity: 10,
  averagePrice: 100,
  marketPrice: 110,
  stopPrice: 95,
  openedAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-01T00:00:00.000Z",
  realizedPnL: 0,
  unrealizedPnL: 100,
  ...overrides,
});

export const createSignal = (overrides: Partial<Signal> = {}): Signal => ({
  id: "signal-1",
  runId: "run-1",
  symbol: "NSE:INFY",
  timeframe: "1D",
  action: "ENTER_LONG",
  generatedAt: "2024-01-01T00:00:00.000Z",
  price: 100,
  stopPrice: 95,
  reason: "Test signal",
  metadata: {},
  ...overrides,
});

export const createOrderIntent = (overrides: Partial<OrderIntent> = {}): OrderIntent => ({
  id: "intent-1",
  runId: "run-1",
  signalId: "signal-1",
  mode: "SIMULATOR",
  symbol: "NSE:INFY",
  side: "BUY",
  orderType: "MARKET",
  quantity: 10,
  requestedPrice: 100,
  stopPrice: 95,
  createdAt: "2024-01-01T00:00:00.000Z",
  reason: "Test order",
  metadata: {},
  ...overrides,
});

export const createOrder = (overrides: Partial<PlacedOrder> = {}): PlacedOrder => ({
  id: "order-1",
  runId: "run-1",
  intentId: "intent-1",
  brokerOrderId: "broker-1",
  mode: "SIMULATOR",
  symbol: "NSE:INFY",
  side: "BUY",
  orderType: "MARKET",
  quantity: 10,
  requestedPrice: 100,
  averagePrice: 100,
  status: "FILLED",
  placedAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-01T00:00:00.000Z",
  ...overrides,
});
