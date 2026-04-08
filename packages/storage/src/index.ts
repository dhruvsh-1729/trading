import type { EventRecord } from "@trading/core";

import { SqliteDatabase } from "./db/database.js";
import { BrokerSessionRepository } from "./repositories/brokerSessionRepository.js";
import { EventRepository } from "./repositories/eventRepository.js";
import { InstrumentRepository } from "./repositories/instrumentRepository.js";
import { PortfolioRepository } from "./repositories/portfolioRepository.js";
import { RunRepository } from "./repositories/runRepository.js";
import { SettingsRepository } from "./repositories/settingsRepository.js";
import { TradeRepository } from "./repositories/tradeRepository.js";

export interface TradingStorage {
  readonly settings: SettingsRepository;
  readonly runs: RunRepository;
  readonly trades: TradeRepository;
  readonly portfolio: PortfolioRepository;
  readonly events: EventRepository;
  readonly brokerSessions: BrokerSessionRepository;
  readonly instruments: InstrumentRepository;
  persistEvent(event: EventRecord): Promise<void>;
  close(): void;
}

export const createStorage = (databasePath: string): TradingStorage => {
  const database = new SqliteDatabase(databasePath);

  const events = new EventRepository(database.connection);

  return {
    settings: new SettingsRepository(database.connection),
    runs: new RunRepository(database.connection),
    trades: new TradeRepository(database.connection),
    portfolio: new PortfolioRepository(database.connection),
    events,
    brokerSessions: new BrokerSessionRepository(database.connection),
    instruments: new InstrumentRepository(database.connection),
    async persistEvent(event: EventRecord): Promise<void> {
      events.insert(event);
    },
    close(): void {
      database.close();
    },
  };
};

export * from "./repositories/brokerSessionRepository.js";
export * from "./repositories/runRepository.js";
