import type Database from "better-sqlite3";

import type { ExecutionMode } from "@trading/core";

import { deserialize, serialize } from "./helpers.js";

interface SettingRow {
  readonly value_json: string;
  readonly updated_at: string;
}

const MODE_KEY = "execution_mode";

export class SettingsRepository {
  private readonly database: Database.Database;

  public constructor(database: Database.Database) {
    this.database = database;
  }

  public getMode(defaultMode: ExecutionMode): {
    mode: ExecutionMode;
    updatedAt: string | null;
  } {
    const row = this.database
      .prepare("SELECT value_json, updated_at FROM settings WHERE key = ?")
      .get(MODE_KEY) as SettingRow | undefined;

    if (!row) {
      return {
        mode: defaultMode,
        updatedAt: null,
      };
    }

    return {
      mode: deserialize<ExecutionMode>(row.value_json),
      updatedAt: row.updated_at,
    };
  }

  public setMode(mode: ExecutionMode, updatedAt: string): void {
    this.database
      .prepare(
        `
        INSERT INTO settings (key, value_json, updated_at)
        VALUES (@key, @value_json, @updated_at)
        ON CONFLICT(key) DO UPDATE SET
          value_json = excluded.value_json,
          updated_at = excluded.updated_at
        `,
      )
      .run({
        key: MODE_KEY,
        value_json: serialize(mode),
        updated_at: updatedAt,
      });
  }
}
