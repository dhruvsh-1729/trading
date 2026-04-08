import pino from "pino";

import { KiteExecutionAdapter, KiteMarketDataAdapter } from "@trading/broker-kite";
import { createId, loadConfig } from "@trading/core";
import { runTradingCycle } from "@trading/execution";
import { EventBus } from "@trading/events";
import { InMemoryMarketDataAdapter } from "@trading/market-data";
import { PinoNotifier } from "@trading/notifications";
import { SimulatorExecutionAdapter } from "@trading/simulator";
import { createStorage } from "@trading/storage";

const config = loadConfig();
const logger = pino({
  level: config.app.logLevel,
});
const notifier = new PinoNotifier(logger);
const storage = createStorage(config.database.path);
const eventBus = new EventBus({
  persist: storage.persistEvent,
});

const currentMode = () => storage.settings.getMode(config.trading.defaultMode).mode;

const createStateStore = () => ({
  createRun: storage.runs.create.bind(storage.runs),
  completeRun: storage.runs.complete.bind(storage.runs),
  saveSignal: storage.trades.insertSignal.bind(storage.trades),
  saveOrderIntent: storage.trades.insertIntent.bind(storage.trades),
  updateOrderIntentStatus: storage.trades.updateIntentStatus.bind(storage.trades),
  saveOrder: storage.trades.insertOrder.bind(storage.trades),
  updateOrder: storage.trades.updateOrder.bind(storage.trades),
  saveFill: storage.trades.insertFill.bind(storage.trades),
  savePosition: storage.portfolio.upsertPosition.bind(storage.portfolio),
  deletePosition: storage.portfolio.deletePosition.bind(storage.portfolio),
  savePortfolioSnapshot: storage.portfolio.saveSnapshot.bind(storage.portfolio),
  latestPortfolioSnapshot: storage.portfolio.latestSnapshot.bind(storage.portfolio),
  listSignals: storage.trades.listSignals.bind(storage.trades),
  listOrderIntents: storage.trades.listIntents.bind(storage.trades),
  listOrders: storage.trades.listOrders.bind(storage.trades),
  listPositions: storage.portfolio.listPositions.bind(storage.portfolio),
  unresolvedIntentIds: storage.trades.unresolvedIntentIds.bind(storage.trades),
});

const executeCycle = async (): Promise<void> => {
  const mode = currentMode();
  const executionAdapter =
    mode === "LIVE"
      ? new KiteExecutionAdapter(config.kite, storage)
      : new SimulatorExecutionAdapter(storage, config.simulator);
  const marketData =
    mode === "LIVE"
      ? new KiteMarketDataAdapter(config.kite, storage)
      : new InMemoryMarketDataAdapter();

  const result = await runTradingCycle({
    runContext: {
      runId: createId("run"),
      mode,
      startedAt: new Date().toISOString(),
      trigger: "SCHEDULED",
      symbols: config.trading.universe,
      strategyVersion: "daily-breakout.v1",
    },
    marketData,
    executionAdapter,
    storage: createStateStore(),
    publishEvent: eventBus.publish.bind(eventBus),
    marketRegimeSymbol: config.trading.marketRegimeSymbol,
    strategyConfig: config.strategy,
    riskConfig: config.risk,
  });

  notifier.info("Trading cycle completed.", {
    runId: result.runId,
    mode: result.mode,
    generatedSignals: result.generatedSignals,
    acceptedSignals: result.acceptedSignals,
    placedOrders: result.placedOrders,
    errors: result.errors,
  });

  console.log(JSON.stringify(result, null, 2));
};

void executeCycle()
  .catch((error) => {
    notifier.error("Trading cycle failed.", {
      error: error instanceof Error ? error.message : String(error),
    });
    process.exitCode = 1;
  })
  .finally(() => {
    storage.close();
  });
