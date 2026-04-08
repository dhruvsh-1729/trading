import type Database from "better-sqlite3";

import type { JsonValue } from "@trading/core";

import { deserialize, serialize } from "./helpers.js";

export interface BrokerSessionRecord {
  readonly broker: "kite";
  readonly accessToken: string;
  readonly userId?: string;
  readonly expiresAt?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly payload: Record<string, JsonValue>;
}

interface SessionRow {
  readonly session_json: string;
}

export class BrokerSessionRepository {
  private readonly database: Database.Database;

  public constructor(database: Database.Database) {
    this.database = database;
  }

  public save(session: BrokerSessionRecord): void {
    this.database
      .prepare(
        `
        INSERT INTO broker_sessions (broker, access_token, user_id, expires_at, created_at, updated_at, session_json)
        VALUES (@broker, @access_token, @user_id, @expires_at, @created_at, @updated_at, @session_json)
        ON CONFLICT(broker) DO UPDATE SET
          access_token = excluded.access_token,
          user_id = excluded.user_id,
          expires_at = excluded.expires_at,
          updated_at = excluded.updated_at,
          session_json = excluded.session_json
        `,
      )
      .run({
        broker: session.broker,
        access_token: session.accessToken,
        user_id: session.userId ?? null,
        expires_at: session.expiresAt ?? null,
        created_at: session.createdAt,
        updated_at: session.updatedAt,
        session_json: serialize(session),
      });
  }

  public getKite(): BrokerSessionRecord | null {
    const row = this.database
      .prepare("SELECT session_json FROM broker_sessions WHERE broker = 'kite'")
      .get() as SessionRow | undefined;

    return row ? deserialize<BrokerSessionRecord>(row.session_json) : null;
  }
}
