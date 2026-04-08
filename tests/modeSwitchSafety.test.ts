import { describe, expect, it } from "vitest";

import { evaluateLiveModeReadiness } from "@trading/execution";

import { createOrderIntent } from "./helpers.js";

describe("live mode safety checks", () => {
  it("rejects live mode when the server-side flag is disabled", async () => {
    const readiness = await evaluateLiveModeReadiness({
      allowLiveTrading: false,
      sessionIsValid: true,
      adapter: {
        getMode: () => "LIVE",
        placeOrder: async () => {
          throw new Error("not used");
        },
        cancelOrder: async () => {
          throw new Error("not used");
        },
        modifyOrder: async () => {
          throw new Error("not used");
        },
        getOrders: async () => [],
        getPositions: async () => [],
        getFunds: async () => ({
          availableCash: 100_000,
          utilizedCash: 0,
          net: 100_000,
          updatedAt: "2024-01-01T00:00:00.000Z",
          source: "KITE",
        }),
        reconcile: async () => ({
          ok: true,
          checkedAt: "2024-01-01T00:00:00.000Z",
          matchedOrderCount: 0,
          missingLocalOrders: [],
          missingBrokerOrders: [],
          unresolvedIntentIds: [],
          positionDiffs: [],
          warnings: [],
        }),
      },
      storage: {
        createRun: () => undefined,
        completeRun: () => undefined,
        saveSignal: () => undefined,
        saveOrderIntent: () => undefined,
        updateOrderIntentStatus: () => undefined,
        saveOrder: () => undefined,
        updateOrder: () => undefined,
        saveFill: () => undefined,
        savePosition: () => undefined,
        deletePosition: () => undefined,
        savePortfolioSnapshot: () => undefined,
        latestPortfolioSnapshot: () => null,
        listSignals: () => [],
        listOrderIntents: () => [createOrderIntent()],
        listOrders: () => [],
        listPositions: () => [],
        unresolvedIntentIds: () => ["intent-1"],
      },
      syncInstruments: async () => [
        {
          symbol: "NSE:INFY",
          exchange: "NSE",
          tradingSymbol: "INFY",
          instrumentToken: 408065,
          tickSize: 0.05,
          lotSize: 1,
          lastSyncedAt: "2024-01-01T00:00:00.000Z",
        },
      ],
    });

    expect(readiness.ready).toBe(false);
    expect(readiness.reasons).toContain("ALLOW_LIVE_TRADING=true is required.");
    expect(readiness.reasons).toContain("Unresolved order-intent mismatches exist.");
  });
});
