import type Database from "better-sqlite3";

import type { Fill, OrderIntent, PlacedOrder, Signal } from "@trading/core";

import { deserialize, serialize } from "./helpers.js";

interface JsonRow {
  readonly signal_json?: string;
  readonly intent_json?: string;
  readonly order_json?: string;
  readonly fill_json?: string;
}

export class TradeRepository {
  private readonly database: Database.Database;

  public constructor(database: Database.Database) {
    this.database = database;
  }

  public insertSignal(signal: Signal): void {
    this.database
      .prepare(
        `
        INSERT INTO signals (id, run_id, symbol, action, created_at, signal_json)
        VALUES (@id, @run_id, @symbol, @action, @created_at, @signal_json)
        `,
      )
      .run({
        id: signal.id,
        run_id: signal.runId,
        symbol: signal.symbol,
        action: signal.action,
        created_at: signal.generatedAt,
        signal_json: serialize(signal),
      });
  }

  public listSignals(runId?: string): Signal[] {
    const sql = runId
      ? "SELECT signal_json FROM signals WHERE run_id = ? ORDER BY created_at ASC"
      : "SELECT signal_json FROM signals ORDER BY created_at DESC";
    const rows = runId
      ? (this.database.prepare(sql).all(runId) as JsonRow[])
      : (this.database.prepare(sql).all() as JsonRow[]);

    return rows.map((row) => deserialize<Signal>(row.signal_json!));
  }

  public insertIntent(intent: OrderIntent, status = "CREATED"): void {
    this.database
      .prepare(
        `
        INSERT INTO order_intents (id, run_id, signal_id, symbol, side, order_type, status, created_at, intent_json)
        VALUES (@id, @run_id, @signal_id, @symbol, @side, @order_type, @status, @created_at, @intent_json)
        `,
      )
      .run({
        id: intent.id,
        run_id: intent.runId,
        signal_id: intent.signalId,
        symbol: intent.symbol,
        side: intent.side,
        order_type: intent.orderType,
        status,
        created_at: intent.createdAt,
        intent_json: serialize(intent),
      });
  }

  public updateIntentStatus(intentId: string, status: string): void {
    this.database
      .prepare("UPDATE order_intents SET status = ? WHERE id = ?")
      .run(status, intentId);
  }

  public listIntents(): OrderIntent[] {
    const rows = this.database
      .prepare("SELECT intent_json FROM order_intents ORDER BY created_at DESC")
      .all() as JsonRow[];

    return rows.map((row) => deserialize<OrderIntent>(row.intent_json!));
  }

  public unresolvedIntentIds(): string[] {
    const rows = this.database
      .prepare(
        `
        SELECT oi.id
        FROM order_intents oi
        LEFT JOIN orders o ON o.intent_id = oi.id
        WHERE o.id IS NULL
        ORDER BY oi.created_at ASC
        `,
      )
      .all() as Array<{ readonly id: string }>;

    return rows.map((row) => row.id);
  }

  public insertOrder(order: PlacedOrder): void {
    this.database
      .prepare(
        `
        INSERT INTO orders (
          id, run_id, intent_id, broker_order_id, symbol, side, order_type, status, created_at, updated_at, order_json
        ) VALUES (
          @id, @run_id, @intent_id, @broker_order_id, @symbol, @side, @order_type, @status, @created_at, @updated_at, @order_json
        )
        `,
      )
      .run({
        id: order.id,
        run_id: order.runId,
        intent_id: order.intentId,
        broker_order_id: order.brokerOrderId,
        symbol: order.symbol,
        side: order.side,
        order_type: order.orderType,
        status: order.status,
        created_at: order.placedAt,
        updated_at: order.updatedAt,
        order_json: serialize(order),
      });
  }

  public updateOrder(order: PlacedOrder): void {
    this.database
      .prepare(
        `
        UPDATE orders
        SET status = @status,
            updated_at = @updated_at,
            order_json = @order_json
        WHERE id = @id
        `,
      )
      .run({
        id: order.id,
        status: order.status,
        updated_at: order.updatedAt,
        order_json: serialize(order),
      });
  }

  public listOrders(): PlacedOrder[] {
    const rows = this.database
      .prepare("SELECT order_json FROM orders ORDER BY created_at DESC")
      .all() as JsonRow[];

    return rows.map((row) => deserialize<PlacedOrder>(row.order_json!));
  }

  public findOpenOrders(): PlacedOrder[] {
    const rows = this.database
      .prepare(
        `
        SELECT order_json
        FROM orders
        WHERE status IN ('OPEN', 'PLACED', 'PARTIALLY_FILLED', 'PENDING')
        ORDER BY updated_at ASC
        `,
      )
      .all() as JsonRow[];

    return rows.map((row) => deserialize<PlacedOrder>(row.order_json!));
  }

  public insertFill(fill: Fill): void {
    this.database
      .prepare(
        `
        INSERT INTO fills (id, order_id, broker_order_id, symbol, side, filled_at, fill_json)
        VALUES (@id, @order_id, @broker_order_id, @symbol, @side, @filled_at, @fill_json)
        `,
      )
      .run({
        id: fill.id,
        order_id: fill.orderId,
        broker_order_id: fill.brokerOrderId,
        symbol: fill.symbol,
        side: fill.side,
        filled_at: fill.filledAt,
        fill_json: serialize(fill),
      });
  }

  public listFills(orderId?: string): Fill[] {
    const sql = orderId
      ? "SELECT fill_json FROM fills WHERE order_id = ? ORDER BY filled_at ASC"
      : "SELECT fill_json FROM fills ORDER BY filled_at DESC";
    const rows = orderId
      ? (this.database.prepare(sql).all(orderId) as JsonRow[])
      : (this.database.prepare(sql).all() as JsonRow[]);

    return rows.map((row) => deserialize<Fill>(row.fill_json!));
  }
}
