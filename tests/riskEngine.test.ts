import { describe, expect, it } from "vitest";

import { evaluateRisk } from "@trading/core";

import { createPosition, createSignal } from "./helpers.js";

describe("risk engine", () => {
  it("sizes an entry using fixed risk and cash limits", () => {
    const decision = evaluateRisk({
      signal: createSignal(),
      quote: {
        symbol: "NSE:INFY",
        timestamp: "2024-01-01T00:00:00.000Z",
        lastPrice: 100,
      },
      portfolio: {
        id: "portfolio-1",
        cash: 100_000,
        holdingsValue: 0,
        totalEquity: 100_000,
        realizedPnL: 0,
        unrealizedPnL: 0,
        positionsCount: 0,
        generatedAt: "2024-01-01T00:00:00.000Z",
      },
      positions: [],
      funds: {
        availableCash: 100_000,
        utilizedCash: 0,
        net: 100_000,
        updatedAt: "2024-01-01T00:00:00.000Z",
        source: "SIMULATOR",
      },
      config: {
        riskPerTradePct: 0.01,
        maxPositions: 5,
        maxPortfolioRiskPct: 0.05,
      },
      mode: "SIMULATOR",
    });

    expect(decision.accepted).toBe(true);
    expect(decision.orderIntent?.quantity).toBe(200);
  });

  it("rejects when max positions is already reached", () => {
    const positions = Array.from({ length: 5 }, (_, index) =>
      createPosition({ symbol: `NSE:SYM${index}` }),
    );
    const decision = evaluateRisk({
      signal: createSignal(),
      quote: {
        symbol: "NSE:INFY",
        timestamp: "2024-01-01T00:00:00.000Z",
        lastPrice: 100,
      },
      portfolio: {
        id: "portfolio-1",
        cash: 100_000,
        holdingsValue: 0,
        totalEquity: 100_000,
        realizedPnL: 0,
        unrealizedPnL: 0,
        positionsCount: 5,
        generatedAt: "2024-01-01T00:00:00.000Z",
      },
      positions,
      funds: {
        availableCash: 100_000,
        utilizedCash: 0,
        net: 100_000,
        updatedAt: "2024-01-01T00:00:00.000Z",
        source: "SIMULATOR",
      },
      config: {
        riskPerTradePct: 0.01,
        maxPositions: 5,
        maxPortfolioRiskPct: 0.05,
      },
      mode: "SIMULATOR",
    });

    expect(decision.accepted).toBe(false);
  });
});
