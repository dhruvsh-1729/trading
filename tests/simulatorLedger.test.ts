import { describe, expect, it } from "vitest";

import { createStorage } from "@trading/storage";
import { SimulatorExecutionAdapter } from "@trading/simulator";

import { createOrderIntent } from "./helpers.js";

describe("simulator execution adapter", () => {
  it("fills a market buy and updates portfolio state", async () => {
    const storage = createStorage(":memory:");
    const adapter = new SimulatorExecutionAdapter(storage, {
      startingCash: 100_000,
      slippageBps: 0,
      brokerageFlat: 0,
      sttBps: 0,
    });

    const result = await adapter.placeOrder(createOrderIntent(), {
      runContext: {
        runId: "run-1",
        mode: "SIMULATOR",
        startedAt: "2024-01-01T00:00:00.000Z",
        trigger: "MANUAL",
        symbols: ["NSE:INFY"],
        strategyVersion: "test",
      },
      quote: {
        symbol: "NSE:INFY",
        timestamp: "2024-01-01T00:00:00.000Z",
        lastPrice: 100,
      },
      now: "2024-01-01T00:00:00.000Z",
    });

    expect(result.fills).toHaveLength(1);
    expect(result.positions[0]?.quantity).toBe(10);
    expect(result.portfolioSnapshot.cash).toBe(99_000);

    storage.close();
  });

  it("supports open limit orders that can be modified and cancelled", async () => {
    const storage = createStorage(":memory:");
    const adapter = new SimulatorExecutionAdapter(storage, {
      startingCash: 100_000,
      slippageBps: 0,
      brokerageFlat: 0,
      sttBps: 0,
    });

    const placed = await adapter.placeOrder(
      createOrderIntent({
        orderType: "LIMIT",
        requestedPrice: 95,
      }),
      {
        runContext: {
          runId: "run-1",
          mode: "SIMULATOR",
          startedAt: "2024-01-01T00:00:00.000Z",
          trigger: "MANUAL",
          symbols: ["NSE:INFY"],
          strategyVersion: "test",
        },
        quote: {
          symbol: "NSE:INFY",
          timestamp: "2024-01-01T00:00:00.000Z",
          lastPrice: 100,
        },
        now: "2024-01-01T00:00:00.000Z",
      },
    );

    storage.trades.insertOrder(placed.placedOrder);

    expect(placed.placedOrder.status).toBe("OPEN");

    const modified = await adapter.modifyOrder(
      placed.placedOrder.id,
      { requestedPrice: 96 },
      "2024-01-01T00:01:00.000Z",
    );
    expect(modified.requestedPrice).toBe(96);

    const cancelled = await adapter.cancelOrder(
      placed.placedOrder.id,
      "2024-01-01T00:02:00.000Z",
    );
    expect(cancelled.status).toBe("CANCELLED");

    storage.close();
  });
});
