import type {
  OrderIntent,
  PlacedOrder,
  Position,
  ReconciliationResult,
} from "@trading/core";

export const reconcileWithBrokerState = (
  localOrders: PlacedOrder[],
  brokerOrders: PlacedOrder[],
  localPositions: Position[],
  brokerPositions: Position[],
  localIntents: OrderIntent[],
  checkedAt: string,
): ReconciliationResult => {
  const missingLocalOrders = brokerOrders
    .filter((brokerOrder) => !localOrders.some((localOrder) => localOrder.brokerOrderId === brokerOrder.brokerOrderId))
    .map((order) => order.brokerOrderId);

  const missingBrokerOrders = localOrders
    .filter((localOrder) => !brokerOrders.some((brokerOrder) => brokerOrder.brokerOrderId === localOrder.brokerOrderId))
    .map((order) => order.brokerOrderId);

  const unresolvedIntentIds = localIntents
    .filter((intent) => !localOrders.some((order) => order.intentId === intent.id))
    .map((intent) => intent.id);

  const positionDiffs = localPositions
    .filter((localPosition) => {
      const brokerPosition = brokerPositions.find((position) => position.symbol === localPosition.symbol);
      return brokerPosition?.quantity !== localPosition.quantity;
    })
    .map((localPosition) => ({
      symbol: localPosition.symbol,
      localQuantity: localPosition.quantity,
      brokerQuantity:
        brokerPositions.find((position) => position.symbol === localPosition.symbol)?.quantity ?? 0,
    }));

  return {
    ok:
      missingLocalOrders.length === 0 &&
      missingBrokerOrders.length === 0 &&
      unresolvedIntentIds.length === 0 &&
      positionDiffs.length === 0,
    checkedAt,
    matchedOrderCount: brokerOrders.length,
    missingLocalOrders,
    missingBrokerOrders,
    unresolvedIntentIds,
    positionDiffs,
    warnings: [],
  };
};
