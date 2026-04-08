import type Database from "better-sqlite3";

import type { PortfolioSnapshot, Position } from "@trading/core";

import { deserialize, serialize } from "./helpers.js";

interface JsonRow {
  readonly position_json?: string;
  readonly snapshot_json?: string;
}

export class PortfolioRepository {
  private readonly database: Database.Database;

  public constructor(database: Database.Database) {
    this.database = database;
  }

  public upsertPosition(position: Position): void {
    this.database
      .prepare(
        `
        INSERT INTO positions (symbol, updated_at, position_json)
        VALUES (@symbol, @updated_at, @position_json)
        ON CONFLICT(symbol) DO UPDATE SET
          updated_at = excluded.updated_at,
          position_json = excluded.position_json
        `,
      )
      .run({
        symbol: position.symbol,
        updated_at: position.updatedAt,
        position_json: serialize(position),
      });
  }

  public deletePosition(symbol: string): void {
    this.database.prepare("DELETE FROM positions WHERE symbol = ?").run(symbol);
  }

  public listPositions(): Position[] {
    const rows = this.database
      .prepare("SELECT position_json FROM positions ORDER BY symbol ASC")
      .all() as JsonRow[];

    return rows.map((row) => deserialize<Position>(row.position_json!));
  }

  public saveSnapshot(snapshot: PortfolioSnapshot): void {
    this.database
      .prepare(
        `
        INSERT INTO portfolio_snapshots (id, run_id, created_at, snapshot_json)
        VALUES (@id, @run_id, @created_at, @snapshot_json)
        `,
      )
      .run({
        id: snapshot.id,
        run_id: snapshot.runId ?? null,
        created_at: snapshot.generatedAt,
        snapshot_json: serialize(snapshot),
      });
  }

  public latestSnapshot(): PortfolioSnapshot | null {
    const row = this.database
      .prepare(
        "SELECT snapshot_json FROM portfolio_snapshots ORDER BY created_at DESC LIMIT 1",
      )
      .get() as JsonRow | undefined;

    return row ? deserialize<PortfolioSnapshot>(row.snapshot_json!) : null;
  }

  public listRecentSnapshots(limit = 50): PortfolioSnapshot[] {
    const rows = this.database
      .prepare(
        "SELECT snapshot_json FROM portfolio_snapshots ORDER BY created_at DESC LIMIT ?",
      )
      .all(limit) as JsonRow[];

    return rows.map((row) => deserialize<PortfolioSnapshot>(row.snapshot_json!));
  }
}
