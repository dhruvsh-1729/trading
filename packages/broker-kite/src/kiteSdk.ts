import { KiteConnect } from "kiteconnect";

import type { AppConfig } from "@trading/core";
import type { BrokerSessionRecord } from "@trading/storage";

export interface KiteSdkLike {
  setAccessToken(accessToken: string): void;
  getLoginURL(): string;
  generateSession(requestToken: string, apiSecret: string): Promise<Record<string, unknown>>;
  getProfile(): Promise<Record<string, unknown>>;
  getMargins(segment?: string): Promise<Record<string, unknown>>;
  getQuote(instruments: string[]): Promise<Record<string, unknown>>;
  getInstruments(): Promise<unknown[]>;
  getHistoricalData(
    instrumentToken: number,
    interval: string,
    from: Date,
    to: Date,
    continuous?: boolean,
    oi?: boolean,
  ): Promise<unknown[]>;
  placeOrder(variety: string, params: Record<string, unknown>): Promise<string | { order_id: string }>;
  modifyOrder(
    variety: string,
    orderId: string,
    params: Record<string, unknown>,
  ): Promise<string | { order_id: string }>;
  cancelOrder(variety: string, orderId: string): Promise<string | { order_id: string }>;
  getOrders(): Promise<unknown[]>;
  getPositions(): Promise<Record<string, unknown>>;
  getHoldings(): Promise<unknown[]>;
}

export const createKiteSdk = (
  config: AppConfig["kite"],
  session?: BrokerSessionRecord,
): KiteSdkLike => {
  const client = new KiteConnect({
    api_key: config.apiKey,
  }) as unknown as KiteSdkLike;

  if (session) {
    client.setAccessToken(session.accessToken);
  }

  return client;
};
