import { InMemoryMarketDataAdapter, sampleInstruments } from "@trading/market-data";
import { loadConfig } from "@trading/core";
import { SimulatorExecutionAdapter } from "@trading/simulator";
import { createStorage } from "@trading/storage";

const config = loadConfig();
const storage = createStorage(config.database.path);

const existingMode = storage.settings.getMode(config.trading.defaultMode);
if (existingMode.updatedAt === null) {
  storage.settings.setMode("SIMULATOR", new Date().toISOString());
}

storage.instruments.replaceAll(sampleInstruments);

const simulator = new SimulatorExecutionAdapter(storage, config.simulator);
await simulator.getFunds();

const marketData = new InMemoryMarketDataAdapter();
await marketData.syncInstruments();

console.log(
  JSON.stringify(
    {
      ok: true,
      databasePath: config.database.path,
      mode: storage.settings.getMode(config.trading.defaultMode).mode,
    },
    null,
    2,
  ),
);

storage.close();
