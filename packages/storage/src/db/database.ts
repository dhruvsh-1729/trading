import fs from "node:fs";
import path from "node:path";

import Database from "better-sqlite3";

import { applySchema } from "./schema.js";

export class SqliteDatabase {
  public readonly connection: Database.Database;

  public constructor(databasePath: string) {
    if (databasePath !== ":memory:") {
      fs.mkdirSync(path.dirname(databasePath), { recursive: true });
    }

    this.connection = new Database(databasePath);
    this.connection.pragma("journal_mode = WAL");
    this.connection.pragma("foreign_keys = ON");
    applySchema(this.connection);
  }

  public close(): void {
    this.connection.close();
  }
}
