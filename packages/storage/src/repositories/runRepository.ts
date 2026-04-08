import type Database from "better-sqlite3";

import type { RunContext } from "@trading/core";

import { deserialize, serialize } from "./helpers.js";

export interface StoredRun {
  readonly id: string;
  readonly mode: string;
  readonly status: string;
  readonly startedAt: string;
  readonly completedAt: string | null;
  readonly context: RunContext;
  readonly errorMessage: string | null;
}

interface RunRow {
  readonly id: string;
  readonly mode: string;
  readonly status: string;
  readonly started_at: string;
  readonly completed_at: string | null;
  readonly context_json: string;
  readonly error_message: string | null;
}

export class RunRepository {
  private readonly database: Database.Database;

  public constructor(database: Database.Database) {
    this.database = database;
  }

  public create(context: RunContext): void {
    this.database
      .prepare(
        `
        INSERT INTO runs (id, mode, status, started_at, completed_at, context_json, error_message)
        VALUES (@id, @mode, 'STARTED', @started_at, NULL, @context_json, NULL)
        `,
      )
      .run({
        id: context.runId,
        mode: context.mode,
        started_at: context.startedAt,
        context_json: serialize(context),
      });
  }

  public complete(runId: string, completedAt: string, errorMessage?: string): void {
    this.database
      .prepare(
        `
        UPDATE runs
        SET status = @status,
            completed_at = @completed_at,
            error_message = @error_message
        WHERE id = @id
        `,
      )
      .run({
        id: runId,
        status: errorMessage ? "FAILED" : "COMPLETED",
        completed_at: completedAt,
        error_message: errorMessage ?? null,
      });
  }

  public get(runId: string): StoredRun | null {
    const row = this.database
      .prepare("SELECT * FROM runs WHERE id = ?")
      .get(runId) as RunRow | undefined;

    return row ? this.map(row) : null;
  }

  public list(limit = 50): StoredRun[] {
    const rows = this.database
      .prepare("SELECT * FROM runs ORDER BY started_at DESC LIMIT ?")
      .all(limit) as RunRow[];

    return rows.map((row) => this.map(row));
  }

  private map(row: RunRow): StoredRun {
    return {
      id: row.id,
      mode: row.mode,
      status: row.status,
      startedAt: row.started_at,
      completedAt: row.completed_at,
      context: deserialize<RunContext>(row.context_json),
      errorMessage: row.error_message,
    };
  }
}
