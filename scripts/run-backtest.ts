import { createId, loadConfig } from "@trading/core";
import { runTradingCycle } from "@trading/execution";
import { EventBus } from "@trading/events";
import { InMemoryMarketDataAdapter, sampleCandlesBySymbol } from "@trading/market-data";
import { SimulatorExecutionAdapter } from "@trading/simulator";
import { createStorage } from "@trading/storage";

const config = loadConfig();
const storage = createStorage(config.database.path);
const eventBus = new EventBus({
  persist: storage.persistEvent,
});

const stateStore = {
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
};

const backtest = async (): Promise<void> => {
  const simulator = new SimulatorExecutionAdapter(storage, config.simulator);
  const marketData = new InMemoryMarketDataAdapter();
  const maxIndex = sampleCandlesBySymbol["NSE:INFY"]!.length - 1;
  const startIndex = Math.max(config.strategy.marketSlowSma, config.strategy.stockSmaPeriod) + 5;

  let latestRunId = "";
  for (let index = startIndex; index <= maxIndex; index += 1) {
    marketData.setCursorIndex(index);
    const lastCandle = sampleCandlesBySymbol["NSE:INFY"]![index]!;

    const result = await runTradingCycle({
      runContext: {
        runId: createId("run"),
        mode: "SIMULATOR",
        startedAt: lastCandle.timestamp,
        trigger: "BACKTEST",
        symbols: config.trading.universe,
        strategyVersion: "daily-breakout.v1",
      },
      marketData,
      executionAdapter: simulator,
      storage: stateStore,
      publishEvent: eventBus.publish.bind(eventBus),
      marketRegimeSymbol: config.trading.marketRegimeSymbol,
      strategyConfig: config.strategy,
      riskConfig: config.risk,
    });

    latestRunId = result.runId;
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        latestRunId,
        runs: storage.runs.list(5),
        portfolio: storage.portfolio.latestSnapshot(),
      },
      null,
      2,
    ),
  );
};

await backtest();
storage.close();
