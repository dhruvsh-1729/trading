import type Database from "better-sqlite3";

import type { InstrumentRecord } from "@trading/market-data";

import { deserialize, serialize } from "./helpers.js";

interface InstrumentRow {
  readonly instrument_json: string;
}

export class InstrumentRepository {
  private readonly database: Database.Database;

  public constructor(database: Database.Database) {
    this.database = database;
  }

  public replaceAll(instruments: InstrumentRecord[]): void {
    const transaction = this.database.transaction((rows: InstrumentRecord[]) => {
      this.database.prepare("DELETE FROM instruments").run();

      const insert = this.database.prepare(
        `
        INSERT INTO instruments (
          symbol, exchange, trading_symbol, instrument_token, tick_size, lot_size, last_synced_at, instrument_json
        ) VALUES (
          @symbol, @exchange, @trading_symbol, @instrument_token, @tick_size, @lot_size, @last_synced_at, @instrument_json
        )
        `,
      );

      for (const instrument of rows) {
        insert.run({
          symbol: instrument.symbol,
          exchange: instrument.exchange,
          trading_symbol: instrument.tradingSymbol,
          instrument_token: instrument.instrumentToken,
          tick_size: instrument.tickSize,
          lot_size: instrument.lotSize,
          last_synced_at: instrument.lastSyncedAt,
          instrument_json: serialize(instrument),
        });
      }
    });

    transaction(instruments);
  }

  public list(): InstrumentRecord[] {
    const rows = this.database
      .prepare("SELECT instrument_json FROM instruments ORDER BY symbol ASC")
      .all() as InstrumentRow[];

    return rows.map((row) => deserialize<InstrumentRecord>(row.instrument_json));
  }

  public isSynced(): boolean {
    const row = this.database
      .prepare("SELECT COUNT(*) as count FROM instruments")
      .get() as { readonly count: number };
    return row.count > 0;
  }
}
