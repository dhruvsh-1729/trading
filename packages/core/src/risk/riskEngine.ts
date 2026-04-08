import {
  type ExecutionMode,
  type FundsSnapshot,
  type OrderIntent,
  type PortfolioSnapshot,
  type Position,
  type Quote,
  type RiskDecision,
  type Signal,
} from "../domain/types.js";
import { createId } from "../utils/id.js";
import { roundTo } from "../utils/math.js";

export interface RiskEngineConfig {
  readonly riskPerTradePct: number;
  readonly maxPositions: number;
  readonly maxPortfolioRiskPct: number;
}

export interface RiskEvaluationInput {
  readonly signal: Signal;
  readonly quote: Quote;
  readonly portfolio: PortfolioSnapshot;
  readonly positions: Position[];
  readonly funds: FundsSnapshot;
  readonly config: RiskEngineConfig;
  readonly mode: ExecutionMode;
}

const calculateOpenRisk = (positions: Position[]): number =>
  positions.reduce((total, position) => {
    if (position.quantity <= 0 || position.stopPrice === undefined) {
      return total;
    }

    const riskPerShare = Math.max(position.averagePrice - position.stopPrice, 0);
    return total + riskPerShare * position.quantity;
  }, 0);

const buildOrderIntent = (
  signal: Signal,
  quantity: number,
  mode: ExecutionMode,
): OrderIntent => ({
  id: createId("intent"),
  runId: signal.runId,
  signalId: signal.id,
  mode,
  symbol: signal.symbol,
  side: signal.action === "ENTER_LONG" ? "BUY" : "SELL",
  orderType: "MARKET",
  quantity,
  requestedPrice: signal.price,
  stopPrice: signal.stopPrice,
  createdAt: signal.generatedAt,
  reason: signal.reason,
  metadata: signal.metadata,
});

export const evaluateRisk = ({
  signal,
  quote,
  portfolio,
  positions,
  funds,
  config,
  mode,
}: RiskEvaluationInput): RiskDecision => {
  const matchingPosition = positions.find((position) => position.symbol === signal.symbol);

  if (signal.action === "EXIT_LONG") {
    if (!matchingPosition || matchingPosition.quantity <= 0) {
      return {
        accepted: false,
        reasons: ["No open position exists for exit signal."],
        estimatedRiskAmount: 0,
        portfolioRiskAfter: calculateOpenRisk(positions),
      };
    }

    return {
      accepted: true,
      reasons: ["Exit signal accepted."],
      estimatedRiskAmount: 0,
      portfolioRiskAfter: Math.max(
        0,
        calculateOpenRisk(positions) -
          Math.max(
            0,
            matchingPosition.averagePrice - (matchingPosition.stopPrice ?? matchingPosition.averagePrice),
          ) *
            matchingPosition.quantity,
      ),
      orderIntent: buildOrderIntent(signal, matchingPosition.quantity, mode),
    };
  }

  if (matchingPosition && matchingPosition.quantity > 0) {
    return {
      accepted: false,
      reasons: ["Existing long position already open for symbol."],
      estimatedRiskAmount: 0,
      portfolioRiskAfter: calculateOpenRisk(positions),
    };
  }

  if (signal.stopPrice === undefined || signal.stopPrice >= quote.lastPrice) {
    return {
      accepted: false,
      reasons: ["Signal stop price is missing or invalid."],
      estimatedRiskAmount: 0,
      portfolioRiskAfter: calculateOpenRisk(positions),
    };
  }

  const openPositions = positions.filter((position) => position.quantity > 0);
  if (openPositions.length >= config.maxPositions) {
    return {
      accepted: false,
      reasons: ["Max positions limit reached."],
      estimatedRiskAmount: 0,
      portfolioRiskAfter: calculateOpenRisk(positions),
    };
  }

  const riskPerShare = quote.lastPrice - signal.stopPrice;
  if (riskPerShare <= 0) {
    return {
      accepted: false,
      reasons: ["Risk per share is non-positive."],
      estimatedRiskAmount: 0,
      portfolioRiskAfter: calculateOpenRisk(positions),
    };
  }

  const perTradeRiskBudget = portfolio.totalEquity * config.riskPerTradePct;
  const portfolioRiskCap = portfolio.totalEquity * config.maxPortfolioRiskPct;
  const currentPortfolioRisk = calculateOpenRisk(positions);
  const remainingPortfolioRisk = Math.max(portfolioRiskCap - currentPortfolioRisk, 0);

  const quantityByTradeRisk = Math.floor(perTradeRiskBudget / riskPerShare);
  const quantityByPortfolioRisk = Math.floor(remainingPortfolioRisk / riskPerShare);
  const quantityByCash = Math.floor(funds.availableCash / quote.lastPrice);
  const quantity = Math.min(quantityByTradeRisk, quantityByPortfolioRisk, quantityByCash);

  if (quantity < 1) {
    return {
      accepted: false,
      reasons: ["No affordable size passed cash or portfolio risk constraints."],
      estimatedRiskAmount: 0,
      portfolioRiskAfter: currentPortfolioRisk,
    };
  }

  const estimatedRiskAmount = roundTo(quantity * riskPerShare, 2);

  return {
    accepted: true,
    reasons: ["Entry signal accepted by risk engine."],
    estimatedRiskAmount,
    portfolioRiskAfter: roundTo(currentPortfolioRisk + estimatedRiskAmount, 2),
    orderIntent: buildOrderIntent(signal, quantity, mode),
  };
};
