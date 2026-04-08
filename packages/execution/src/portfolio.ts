import type { FundsSnapshot, PortfolioSnapshot, Position } from "@trading/core";

import { createId, roundTo, sum } from "@trading/core";

export const buildPortfolioSnapshot = (
  positions: Position[],
  funds: FundsSnapshot,
  generatedAt: string,
  runId?: string,
  warning?: string,
): PortfolioSnapshot => {
  const openPositions = positions.filter((position) => position.quantity > 0);
  const holdingsValue = roundTo(
    sum(openPositions.map((position) => position.marketPrice * position.quantity)),
    2,
  );
  const realizedPnL = roundTo(
    sum(openPositions.map((position) => position.realizedPnL)),
    2,
  );
  const unrealizedPnL = roundTo(
    sum(openPositions.map((position) => position.unrealizedPnL)),
    2,
  );

  return {
    id: createId("portfolio"),
    runId,
    cash: roundTo(funds.availableCash, 2),
    holdingsValue,
    totalEquity: roundTo(funds.availableCash + holdingsValue, 2),
    realizedPnL,
    unrealizedPnL,
    positionsCount: openPositions.length,
    generatedAt,
    warning,
  };
};
