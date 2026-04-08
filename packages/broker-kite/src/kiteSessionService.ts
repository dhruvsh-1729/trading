import { createHash } from "node:crypto";

import type { AppConfig } from "@trading/core";
import type { BrokerSessionRecord, TradingStorage } from "@trading/storage";

import { createKiteSdk } from "./kiteSdk.js";

export class KiteSessionService {
  private readonly config: AppConfig["kite"];

  private readonly storage: TradingStorage;

  public constructor(config: AppConfig["kite"], storage: TradingStorage) {
    this.config = config;
    this.storage = storage;
  }

  public getLoginUrl(): string {
    const client = createKiteSdk(this.config);
    return client.getLoginURL();
  }

  public async exchangeRequestToken(requestToken: string): Promise<BrokerSessionRecord> {
    const client = createKiteSdk(this.config);
    const response = await client.generateSession(requestToken, this.config.apiSecret);
    const now = new Date().toISOString();

    const accessToken = this.readString(response, "access_token");
    const userId = this.readOptionalString(response, "user_id");
    const loginTime = this.readOptionalDate(response, "login_time") ?? now;

    const session: BrokerSessionRecord = {
      broker: "kite",
      accessToken,
      createdAt: loginTime,
      updatedAt: now,
      payload: JSON.parse(JSON.stringify(response)) as BrokerSessionRecord["payload"],
      ...(userId ? { userId } : {}),
    };

    this.storage.brokerSessions.save(session);
    return session;
  }

  public getStoredSession(): BrokerSessionRecord | null {
    return this.storage.brokerSessions.getKite();
  }

  public async hasValidSession(): Promise<boolean> {
    const session = this.getStoredSession();
    if (!session) {
      return false;
    }

    try {
      const client = createKiteSdk(this.config, session);
      await client.getProfile();
      return true;
    } catch {
      return false;
    }
  }

  public createChecksum(requestToken: string): string {
    return createHash("sha256")
      .update(`${this.config.apiKey}${requestToken}${this.config.apiSecret}`)
      .digest("hex");
  }

  public requireSession(): BrokerSessionRecord {
    const session = this.getStoredSession();
    if (!session) {
      throw new Error("No stored Kite session found.");
    }

    return session;
  }

  private readString(payload: Record<string, unknown>, key: string): string {
    const value = payload[key];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Kite session response is missing ${key}.`);
    }
    return value;
  }

  private readOptionalString(payload: Record<string, unknown>, key: string): string | undefined {
    const value = payload[key];
    return typeof value === "string" && value.length > 0 ? value : undefined;
  }

  private readOptionalDate(payload: Record<string, unknown>, key: string): string | undefined {
    const value = payload[key];
    if (value instanceof Date) {
      return value.toISOString();
    }

    return typeof value === "string" && value.length > 0 ? value : undefined;
  }
}
