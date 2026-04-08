import type { FundsSnapshot, PlacedOrder, Position } from "@trading/core";
import type { InstrumentRecord } from "@trading/market-data";

import type { ExecutionAdapter, TradingStateStore } from "./types.js";

export interface LiveModeGuardOptions {
  readonly allowLiveTrading: boolean;
  readonly sessionIsValid: boolean;
  readonly adapter: ExecutionAdapter;
  readonly storage: TradingStateStore;
  readonly syncInstruments: () => Promise<InstrumentRecord[]>;
}

export interface LiveModeGuardResult {
  readonly ready: boolean;
  readonly reasons: string[];
  readonly funds?: FundsSnapshot;
  readonly reconciliationOk: boolean;
  readonly instrumentsSynced: boolean;
  readonly unresolvedIntentIds: string[];
  readonly liveWarning: string;
}

const hasAccountAccess = (funds: FundsSnapshot): boolean => funds.net > 0;

export const evaluateLiveModeReadiness = async ({
  allowLiveTrading,
  sessionIsValid,
  adapter,
  storage,
  syncInstruments,
}: LiveModeGuardOptions): Promise<LiveModeGuardResult> => {
  const reasons: string[] = [];

  if (!allowLiveTrading) {
    reasons.push("ALLOW_LIVE_TRADING=true is required.");
  }

  if (!sessionIsValid) {
    reasons.push("Kite session is missing or invalid.");
  }

  const funds = await adapter.getFunds();
  if (!hasAccountAccess(funds)) {
    reasons.push("Broker funds/account check failed.");
  }

  const instruments = await syncInstruments();
  if (instruments.length === 0) {
    reasons.push("Instrument sync returned no records.");
  }

  const localOrders = storage.listOrders();
  const localPositions = storage.listPositions();
  const localIntents = storage.listOrderIntents();
  const unresolvedIntentIds = storage.unresolvedIntentIds();
  if (unresolvedIntentIds.length > 0) {
    reasons.push("Unresolved order-intent mismatches exist.");
  }

  const reconciliation = await adapter.reconcile({
    localIntents,
    localOrders,
    localPositions,
    checkedAt: new Date().toISOString(),
  });

  if (!reconciliation.ok) {
    reasons.push("Broker reconciliation failed.");
  }

  return {
    ready: reasons.length === 0,
    reasons,
    funds,
    reconciliationOk: reconciliation.ok,
    instrumentsSynced: instruments.length > 0,
    unresolvedIntentIds,
    liveWarning: "LIVE mode is armed. Real Kite orders can be placed from the server.",
  };
};

export const toLiveModeResponse = (
  mode: "SIMULATOR" | "LIVE",
  warnings: string[] = [],
): { mode: "SIMULATOR" | "LIVE"; warning: string | null; warnings: string[] } => ({
  mode,
  warning:
    mode === "LIVE"
      ? "LIVE mode is active. Orders will hit the broker if safety checks pass."
      : null,
  warnings,
});
