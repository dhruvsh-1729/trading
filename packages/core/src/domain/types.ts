import { z } from "zod";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JsonValue }
  | JsonValue[];

const jsonPrimitiveSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
]);

export const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([jsonPrimitiveSchema, z.record(jsonValueSchema), z.array(jsonValueSchema)]),
);

export const jsonRecordSchema = z.record(jsonValueSchema);

export const executionModeSchema = z.enum(["SIMULATOR", "LIVE"]);
export type ExecutionMode = z.infer<typeof executionModeSchema>;

export const eventTypeSchema = z.enum([
  "run.started",
  "signal.generated",
  "risk.accepted",
  "risk.rejected",
  "order.intent.created",
  "order.placed",
  "order.filled",
  "position.updated",
  "portfolio.updated",
  "error.occurred",
  "run.completed",
]);
export type EventType = z.infer<typeof eventTypeSchema>;

export const timeframeSchema = z.literal("1D");
export type Timeframe = z.infer<typeof timeframeSchema>;

export const signalActionSchema = z.enum(["ENTER_LONG", "EXIT_LONG"]);
export type SignalAction = z.infer<typeof signalActionSchema>;

export const orderSideSchema = z.enum(["BUY", "SELL"]);
export type OrderSide = z.infer<typeof orderSideSchema>;

export const orderTypeSchema = z.enum(["MARKET", "LIMIT"]);
export type OrderType = z.infer<typeof orderTypeSchema>;

export const orderStatusSchema = z.enum([
  "PENDING",
  "OPEN",
  "PLACED",
  "PARTIALLY_FILLED",
  "FILLED",
  "CANCELLED",
  "REJECTED",
]);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const candleSchema = z.object({
  symbol: z.string().min(1),
  timeframe: timeframeSchema,
  timestamp: z.string().min(1),
  open: z.number().finite(),
  high: z.number().finite(),
  low: z.number().finite(),
  close: z.number().finite(),
  volume: z.number().finite().nonnegative(),
  source: z.string().min(1).optional(),
});
export type Candle = z.infer<typeof candleSchema>;

export const quoteSchema = z.object({
  symbol: z.string().min(1),
  timestamp: z.string().min(1),
  lastPrice: z.number().finite().positive(),
  open: z.number().finite().optional(),
  high: z.number().finite().optional(),
  low: z.number().finite().optional(),
  close: z.number().finite().optional(),
  volume: z.number().finite().nonnegative().optional(),
});
export type Quote = z.infer<typeof quoteSchema>;

export const signalSchema = z.object({
  id: z.string().min(1),
  runId: z.string().min(1),
  symbol: z.string().min(1),
  timeframe: timeframeSchema,
  action: signalActionSchema,
  generatedAt: z.string().min(1),
  price: z.number().finite().positive(),
  stopPrice: z.number().finite().positive().optional(),
  reason: z.string().min(1),
  metadata: jsonRecordSchema.default({}),
});
export type Signal = z.infer<typeof signalSchema>;

export const signalDecisionSchema = z.object({
  generated: z.boolean(),
  reasons: z.array(z.string()),
  signal: signalSchema.optional(),
});
export type SignalDecision = z.infer<typeof signalDecisionSchema>;

export const orderIntentSchema = z.object({
  id: z.string().min(1),
  runId: z.string().min(1),
  signalId: z.string().min(1),
  mode: executionModeSchema,
  symbol: z.string().min(1),
  side: orderSideSchema,
  orderType: orderTypeSchema,
  quantity: z.number().int().positive(),
  requestedPrice: z.number().finite().positive().optional(),
  stopPrice: z.number().finite().positive().optional(),
  createdAt: z.string().min(1),
  reason: z.string().min(1),
  metadata: jsonRecordSchema.default({}),
});
export type OrderIntent = z.infer<typeof orderIntentSchema>;

export const riskDecisionSchema = z.object({
  accepted: z.boolean(),
  reasons: z.array(z.string()),
  estimatedRiskAmount: z.number().finite().nonnegative(),
  portfolioRiskAfter: z.number().finite().nonnegative(),
  orderIntent: orderIntentSchema.optional(),
});
export type RiskDecision = z.infer<typeof riskDecisionSchema>;

export const placedOrderSchema = z.object({
  id: z.string().min(1),
  runId: z.string().min(1),
  intentId: z.string().min(1),
  brokerOrderId: z.string().min(1),
  mode: executionModeSchema,
  symbol: z.string().min(1),
  side: orderSideSchema,
  orderType: orderTypeSchema,
  quantity: z.number().int().positive(),
  requestedPrice: z.number().finite().positive().optional(),
  averagePrice: z.number().finite().nonnegative().optional(),
  status: orderStatusSchema,
  placedAt: z.string().min(1),
  updatedAt: z.string().min(1),
});
export type PlacedOrder = z.infer<typeof placedOrderSchema>;

export const brokerOrderSchema = z.object({
  brokerOrderId: z.string().min(1),
  symbol: z.string().min(1),
  exchange: z.string().min(1),
  side: orderSideSchema,
  orderType: orderTypeSchema,
  quantity: z.number().int().positive(),
  filledQuantity: z.number().int().nonnegative(),
  pendingQuantity: z.number().int().nonnegative(),
  price: z.number().finite().nonnegative().optional(),
  averagePrice: z.number().finite().nonnegative().optional(),
  status: orderStatusSchema,
  updatedAt: z.string().min(1),
  rawStatus: z.string().min(1).optional(),
});
export type BrokerOrder = z.infer<typeof brokerOrderSchema>;

export const fillSchema = z.object({
  id: z.string().min(1),
  orderId: z.string().min(1),
  brokerOrderId: z.string().min(1),
  symbol: z.string().min(1),
  side: orderSideSchema,
  quantity: z.number().int().positive(),
  price: z.number().finite().positive(),
  fee: z.number().finite().nonnegative(),
  slippage: z.number().finite().nonnegative(),
  filledAt: z.string().min(1),
});
export type Fill = z.infer<typeof fillSchema>;

export const positionSchema = z.object({
  symbol: z.string().min(1),
  side: z.literal("LONG"),
  quantity: z.number().int().nonnegative(),
  averagePrice: z.number().finite().nonnegative(),
  marketPrice: z.number().finite().nonnegative(),
  stopPrice: z.number().finite().positive().optional(),
  openedAt: z.string().min(1),
  updatedAt: z.string().min(1),
  realizedPnL: z.number().finite(),
  unrealizedPnL: z.number().finite(),
});
export type Position = z.infer<typeof positionSchema>;

export const portfolioSnapshotSchema = z.object({
  id: z.string().min(1),
  runId: z.string().min(1).optional(),
  cash: z.number().finite(),
  holdingsValue: z.number().finite().nonnegative(),
  totalEquity: z.number().finite(),
  realizedPnL: z.number().finite(),
  unrealizedPnL: z.number().finite(),
  positionsCount: z.number().int().nonnegative(),
  generatedAt: z.string().min(1),
  warning: z.string().min(1).optional(),
});
export type PortfolioSnapshot = z.infer<typeof portfolioSnapshotSchema>;

export const fundsSnapshotSchema = z.object({
  availableCash: z.number().finite(),
  utilizedCash: z.number().finite(),
  net: z.number().finite(),
  updatedAt: z.string().min(1),
  source: z.enum(["SIMULATOR", "KITE"]),
});
export type FundsSnapshot = z.infer<typeof fundsSnapshotSchema>;

export const runContextSchema = z.object({
  runId: z.string().min(1),
  mode: executionModeSchema,
  startedAt: z.string().min(1),
  trigger: z.enum(["MANUAL", "SCHEDULED", "BACKTEST"]),
  symbols: z.array(z.string().min(1)),
  strategyVersion: z.string().min(1),
});
export type RunContext = z.infer<typeof runContextSchema>;

export const eventRecordSchema = z.object({
  id: z.string().min(1),
  runId: z.string().min(1).optional(),
  type: eventTypeSchema,
  mode: executionModeSchema,
  severity: z.enum(["INFO", "WARN", "ERROR"]),
  createdAt: z.string().min(1),
  payload: jsonRecordSchema,
});
export type EventRecord = z.infer<typeof eventRecordSchema>;

export const reconciliationDifferenceSchema = z.object({
  symbol: z.string().min(1),
  localQuantity: z.number().int(),
  brokerQuantity: z.number().int(),
});
export type ReconciliationDifference = z.infer<typeof reconciliationDifferenceSchema>;

export const reconciliationResultSchema = z.object({
  ok: z.boolean(),
  checkedAt: z.string().min(1),
  matchedOrderCount: z.number().int().nonnegative(),
  missingLocalOrders: z.array(z.string()),
  missingBrokerOrders: z.array(z.string()),
  unresolvedIntentIds: z.array(z.string()),
  positionDiffs: z.array(reconciliationDifferenceSchema),
  warnings: z.array(z.string()),
});
export type ReconciliationResult = z.infer<typeof reconciliationResultSchema>;
