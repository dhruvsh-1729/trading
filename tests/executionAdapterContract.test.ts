import { describe, expect, it } from "vitest";

import { createStorage } from "@trading/storage";
import { SimulatorExecutionAdapter } from "@trading/simulator";

import { createOrderIntent } from "./helpers.js";

describe("execution adapter contract", () => {
  it("exposes the common simulator adapter methods", async () => {
    const storage = createStorage(":memory:");
    const adapter = new SimulatorExecutionAdapter(storage, {
      startingCash: 50_000,
      slippageBps: 0,
      brokerageFlat: 0,
      sttBps: 0,
    });

    expect(adapter.getMode()).toBe("SIMULATOR");
    expect(await adapter.getOrders()).toEqual([]);
    expect(await adapter.getPositions()).toEqual([]);

    const funds = await adapter.getFunds();
    expect(funds.availableCash).toBe(50_000);

    const placed = await adapter.placeOrder(createOrderIntent(), {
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

    expect(placed.placedOrder.status).toBe("FILLED");

    storage.close();
  });
});
