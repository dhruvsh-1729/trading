import type {
  BrokerOrder,
  EventRecord,
  ExecutionMode,
  Fill,
  FundsSnapshot,
  OrderIntent,
  PlacedOrder,
  PortfolioSnapshot,
  Position,
  Quote,
  ReconciliationResult,
  RunContext,
  Signal,
} from "@trading/core";

export interface PlaceOrderContext {
  readonly runContext: RunContext;
  readonly quote: Quote;
  readonly now: string;
}

export interface PlaceOrderResult {
  readonly placedOrder: PlacedOrder;
  readonly brokerOrder: BrokerOrder;
  readonly fills: Fill[];
  readonly positions: Position[];
  readonly portfolioSnapshot: PortfolioSnapshot;
}

export interface ModifyOrderInput {
  readonly quantity?: number;
  readonly requestedPrice?: number;
}

export interface ReconciliationInput {
  readonly localIntents: OrderIntent[];
  readonly localOrders: PlacedOrder[];
  readonly localPositions: Position[];
  readonly marketQuotes?: Record<string, Quote>;
  readonly checkedAt: string;
}

export interface ExecutionAdapter {
  getMode(): ExecutionMode;
  placeOrder(intent: OrderIntent, context: PlaceOrderContext): Promise<PlaceOrderResult>;
  cancelOrder(orderId: string, now: string): Promise<PlacedOrder>;
  modifyOrder(orderId: string, patch: ModifyOrderInput, now: string): Promise<PlacedOrder>;
  getOrders(): Promise<PlacedOrder[]>;
  getPositions(): Promise<Position[]>;
  getFunds(): Promise<FundsSnapshot>;
  reconcile(input: ReconciliationInput): Promise<ReconciliationResult>;
}

export interface TradingStateStore {
  createRun(context: RunContext): void;
  completeRun(runId: string, completedAt: string, errorMessage?: string): void;
  saveSignal(signal: Signal): void;
  saveOrderIntent(intent: OrderIntent): void;
  updateOrderIntentStatus(intentId: string, status: string): void;
  saveOrder(order: PlacedOrder): void;
  updateOrder(order: PlacedOrder): void;
  saveFill(fill: Fill): void;
  savePosition(position: Position): void;
  deletePosition(symbol: string): void;
  savePortfolioSnapshot(snapshot: PortfolioSnapshot): void;
  latestPortfolioSnapshot(): PortfolioSnapshot | null;
  listSignals(): Signal[];
  listOrderIntents(): OrderIntent[];
  listOrders(): PlacedOrder[];
  listPositions(): Position[];
  unresolvedIntentIds(): string[];
}

export type PublishEvent = (
  event: Omit<EventRecord, "id"> & { id?: string },
) => Promise<EventRecord>;
