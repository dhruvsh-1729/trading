import type Database from "better-sqlite3";

import type { EventRecord } from "@trading/core";

import { deserialize, serialize } from "./helpers.js";

interface EventRow {
  readonly event_json: string;
}

export class EventRepository {
  private readonly database: Database.Database;

  public constructor(database: Database.Database) {
    this.database = database;
  }

  public insert(event: EventRecord): void {
    this.database
      .prepare(
        `
        INSERT INTO events (id, run_id, type, severity, created_at, event_json)
        VALUES (@id, @run_id, @type, @severity, @created_at, @event_json)
        `,
      )
      .run({
        id: event.id,
        run_id: event.runId ?? null,
        type: event.type,
        severity: event.severity,
        created_at: event.createdAt,
        event_json: serialize(event),
      });
  }

  public listRecent(limit = 100): EventRecord[] {
    const rows = this.database
      .prepare("SELECT event_json FROM events ORDER BY created_at DESC LIMIT ?")
      .all(limit) as EventRow[];

    return rows.map((row) => deserialize<EventRecord>(row.event_json));
  }
}
