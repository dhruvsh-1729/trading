import path from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";
import { z } from "zod";

import { executionModeSchema, type ExecutionMode } from "../domain/types.js";

const envBoolean = z.preprocess((value) => {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    return value.toLowerCase() === "true";
  }

  return false;
}, z.boolean());

const csvSchema = z.preprocess((value) => {
  if (Array.isArray(value)) {
    return value;
  }

  if (typeof value === "string") {
    return value
      .split(",")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
  }

  return [];
}, z.array(z.string().min(1)));

const envSchema = z.object({
  APP_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_HOST: z.string().url().default("http://localhost:3001"),
  PORT: z.coerce.number().int().positive().default(3001),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  DATABASE_PATH: z.string().min(1).default("./data/trading.sqlite"),
  DEFAULT_EXECUTION_MODE: executionModeSchema.default("SIMULATOR"),
  ALLOW_LIVE_TRADING: envBoolean.default(false),
  TRADER_UNIVERSE: csvSchema.default(["NSE:INFY", "NSE:TCS", "NSE:RELIANCE"]),
  MARKET_REGIME_SYMBOL: z.string().min(1).default("NSE:NIFTY 50"),
  SIM_STARTING_CASH: z.coerce.number().positive().default(1_000_000),
  SIM_SLIPPAGE_BPS: z.coerce.number().nonnegative().default(5),
  SIM_BROKERAGE_FLAT: z.coerce.number().nonnegative().default(20),
  SIM_STT_BPS: z.coerce.number().nonnegative().default(10),
  STRATEGY_BREAKOUT_LOOKBACK: z.coerce.number().int().positive().default(20),
  STRATEGY_ATR_PERIOD: z.coerce.number().int().positive().default(14),
  STRATEGY_ATR_MULTIPLE: z.coerce.number().positive().default(3),
  STRATEGY_STOCK_SMA_PERIOD: z.coerce.number().int().positive().default(50),
  STRATEGY_MARKET_FAST_SMA: z.coerce.number().int().positive().default(50),
  STRATEGY_MARKET_SLOW_SMA: z.coerce.number().int().positive().default(200),
  RISK_PER_TRADE_PCT: z.coerce.number().positive().max(1).default(0.01),
  MAX_POSITIONS: z.coerce.number().int().positive().default(5),
  MAX_PORTFOLIO_RISK_PCT: z.coerce.number().positive().max(1).default(0.05),
  KITE_API_KEY: z.string().default(""),
  KITE_API_SECRET: z.string().default(""),
  KITE_REDIRECT_URL: z.string().url().default("http://localhost:3001/auth/kite/callback"),
  KITE_BASE_URL: z.string().url().default("https://api.kite.trade"),
  KITE_LOGIN_URL: z.string().url().default("https://kite.zerodha.com/connect/login"),
});

export interface AppConfig {
  readonly app: {
    readonly env: "development" | "test" | "production";
    readonly host: string;
    readonly port: number;
    readonly logLevel: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
  };
  readonly database: {
    readonly path: string;
  };
  readonly trading: {
    readonly defaultMode: ExecutionMode;
    readonly allowLiveTrading: boolean;
    readonly universe: string[];
    readonly marketRegimeSymbol: string;
  };
  readonly simulator: {
    readonly startingCash: number;
    readonly slippageBps: number;
    readonly brokerageFlat: number;
    readonly sttBps: number;
  };
  readonly strategy: {
    readonly breakoutLookback: number;
    readonly atrPeriod: number;
    readonly atrMultiple: number;
    readonly stockSmaPeriod: number;
    readonly marketFastSma: number;
    readonly marketSlowSma: number;
  };
  readonly risk: {
    readonly riskPerTradePct: number;
    readonly maxPositions: number;
    readonly maxPortfolioRiskPct: number;
  };
  readonly kite: {
    readonly apiKey: string;
    readonly apiSecret: string;
    readonly redirectUrl: string;
    readonly baseUrl: string;
    readonly loginUrl: string;
  };
}

let cachedConfig: AppConfig | null = null;

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../",
);

export const loadConfig = (): AppConfig => {
  if (cachedConfig) {
    return cachedConfig;
  }

  dotenv.config({
    path: path.join(repoRoot, ".env"),
  });
  const env = envSchema.parse(process.env);
  const databasePath = path.isAbsolute(env.DATABASE_PATH)
    ? env.DATABASE_PATH
    : path.resolve(repoRoot, env.DATABASE_PATH);

  cachedConfig = {
    app: {
      env: env.APP_ENV,
      host: env.APP_HOST,
      port: env.PORT,
      logLevel: env.LOG_LEVEL,
    },
    database: {
      path: databasePath,
    },
    trading: {
      defaultMode: env.DEFAULT_EXECUTION_MODE,
      allowLiveTrading: env.ALLOW_LIVE_TRADING,
      universe: env.TRADER_UNIVERSE,
      marketRegimeSymbol: env.MARKET_REGIME_SYMBOL,
    },
    simulator: {
      startingCash: env.SIM_STARTING_CASH,
      slippageBps: env.SIM_SLIPPAGE_BPS,
      brokerageFlat: env.SIM_BROKERAGE_FLAT,
      sttBps: env.SIM_STT_BPS,
    },
    strategy: {
      breakoutLookback: env.STRATEGY_BREAKOUT_LOOKBACK,
      atrPeriod: env.STRATEGY_ATR_PERIOD,
      atrMultiple: env.STRATEGY_ATR_MULTIPLE,
      stockSmaPeriod: env.STRATEGY_STOCK_SMA_PERIOD,
      marketFastSma: env.STRATEGY_MARKET_FAST_SMA,
      marketSlowSma: env.STRATEGY_MARKET_SLOW_SMA,
    },
    risk: {
      riskPerTradePct: env.RISK_PER_TRADE_PCT,
      maxPositions: env.MAX_POSITIONS,
      maxPortfolioRiskPct: env.MAX_PORTFOLIO_RISK_PCT,
    },
    kite: {
      apiKey: env.KITE_API_KEY,
      apiSecret: env.KITE_API_SECRET,
      redirectUrl: env.KITE_REDIRECT_URL,
      baseUrl: env.KITE_BASE_URL,
      loginUrl: env.KITE_LOGIN_URL,
    },
  };

  return cachedConfig;
};

export const resetConfigCache = (): void => {
  cachedConfig = null;
};

export const isKiteConfigured = (config: AppConfig): boolean =>
  config.kite.apiKey.length > 0 &&
  config.kite.apiSecret.length > 0 &&
  config.kite.redirectUrl.length > 0;
