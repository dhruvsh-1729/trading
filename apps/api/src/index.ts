import Fastify from "fastify";
import pino from "pino";

import {
  buildPortfolioSnapshot,
  evaluateLiveModeReadiness,
  runTradingCycle,
  toLiveModeResponse,
} from "@trading/execution";
import { EventBus } from "@trading/events";
import { InMemoryMarketDataAdapter } from "@trading/market-data";
import { PinoNotifier } from "@trading/notifications";
import { KiteExecutionAdapter, KiteMarketDataAdapter, KiteSessionService } from "@trading/broker-kite";
import { createStorage } from "@trading/storage";
import { createId, isKiteConfigured, loadConfig } from "@trading/core";
import { SimulatorExecutionAdapter } from "@trading/simulator";
import { dashboardHtml, dashboardScript } from "./dashboard.js";

const config = loadConfig();
const logger = pino({
  level: config.app.logLevel,
});
const notifier = new PinoNotifier(logger);
const storage = createStorage(config.database.path);
const eventBus = new EventBus({
  persist: storage.persistEvent,
});
const sessionService = new KiteSessionService(config.kite, storage);

const createStateStore = () => ({
  createRun: storage.runs.create.bind(storage.runs),
  completeRun: storage.runs.complete.bind(storage.runs),
  saveSignal: storage.trades.insertSignal.bind(storage.trades),
  saveOrderIntent: storage.trades.insertIntent.bind(storage.trades),
  updateOrderIntentStatus: storage.trades.updateIntentStatus.bind(storage.trades),
  saveOrder: storage.trades.insertOrder.bind(storage.trades),
  updateOrder: storage.trades.updateOrder.bind(storage.trades),
  saveFill: storage.trades.insertFill.bind(storage.trades),
  savePosition: storage.portfolio.upsertPosition.bind(storage.portfolio),
  deletePosition: storage.portfolio.deletePosition.bind(storage.portfolio),
  savePortfolioSnapshot: storage.portfolio.saveSnapshot.bind(storage.portfolio),
  latestPortfolioSnapshot: storage.portfolio.latestSnapshot.bind(storage.portfolio),
  listSignals: storage.trades.listSignals.bind(storage.trades),
  listOrderIntents: storage.trades.listIntents.bind(storage.trades),
  listOrders: storage.trades.listOrders.bind(storage.trades),
  listPositions: storage.portfolio.listPositions.bind(storage.portfolio),
  unresolvedIntentIds: storage.trades.unresolvedIntentIds.bind(storage.trades),
});

const currentMode = () => storage.settings.getMode(config.trading.defaultMode).mode;

const createExecutionAdapter = (mode: "SIMULATOR" | "LIVE") =>
  mode === "LIVE"
    ? new KiteExecutionAdapter(config.kite, storage)
    : new SimulatorExecutionAdapter(storage, config.simulator);

const createMarketDataAdapter = (mode: "SIMULATOR" | "LIVE") =>
  mode === "LIVE"
    ? new KiteMarketDataAdapter(config.kite, storage)
    : new InMemoryMarketDataAdapter();

const getModeResponse = () => ({
  ...toLiveModeResponse(currentMode()),
  allowLiveTrading: config.trading.allowLiveTrading,
});

const getPortfolioResponse = async () => {
  const mode = currentMode();
  const snapshot = storage.portfolio.latestSnapshot();
  if (snapshot) {
    return {
      ...snapshot,
      ...toLiveModeResponse(mode),
    };
  }

  const execution = createExecutionAdapter(mode);
  const positions = await execution.getPositions();
  const funds = await execution.getFunds();
  const generatedAt = new Date().toISOString();

  return {
    ...buildPortfolioSnapshot(
      positions,
      funds,
      generatedAt,
      undefined,
      mode === "LIVE" ? "LIVE mode is active." : undefined,
    ),
    ...toLiveModeResponse(mode),
  };
};

const getDashboardState = async () => {
  const mode = getModeResponse();
  const portfolio = await getPortfolioResponse();
  const session = storage.brokerSessions.getKite();

  return {
    health: {
      status: "ok",
      mode: mode.mode,
      allowLiveTrading: mode.allowLiveTrading,
    },
    mode,
    portfolio,
    portfolioHistory: storage.portfolio.listRecentSnapshots(36),
    positions: storage.portfolio.listPositions(),
    orders: storage.trades.listOrders().slice(0, 20),
    fills: storage.trades.listFills().slice(0, 20),
    signals: storage.trades.listSignals().slice(0, 20),
    runs: storage.runs.list(20),
    events: storage.events.listRecent(60),
    kite: {
      configured: isKiteConfigured(config),
      hasSession: session !== null,
      userId: session?.userId ?? null,
      updatedAt: session?.updatedAt ?? null,
    },
  };
};

const server = Fastify({
  logger: {
    level: config.app.logLevel,
  },
});

server.get("/", async (_request, reply) => {
  reply.type("text/html; charset=utf-8");
  return dashboardHtml;
});

server.get("/dashboard", async (_request, reply) => {
  reply.type("text/html; charset=utf-8");
  return dashboardHtml;
});

server.get("/dashboard.js", async (_request, reply) => {
  reply.type("application/javascript; charset=utf-8");
  return dashboardScript;
});

server.get("/favicon.ico", async (_request, reply) => {
  reply.code(204);
  return reply.send();
});

server.get("/health", async () => ({
  status: "ok",
  mode: currentMode(),
  allowLiveTrading: config.trading.allowLiveTrading,
}));

server.get("/events/stream", async (request, reply) => {
  reply.raw.setHeader("Content-Type", "text/event-stream");
  reply.raw.setHeader("Cache-Control", "no-cache");
  reply.raw.setHeader("Connection", "keep-alive");
  if ("flushHeaders" in reply.raw && typeof reply.raw.flushHeaders === "function") {
    reply.raw.flushHeaders();
  }

  const writeEvent = (eventName: string, payload: unknown): void => {
    reply.raw.write(`event: ${eventName}\n`);
    reply.raw.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  writeEvent("ready", {
    mode: currentMode(),
    connectedAt: new Date().toISOString(),
  });

  const unsubscribe = eventBus.subscribe((event) => {
    writeEvent(event.type, event);
  });
  const interval = setInterval(() => {
    writeEvent("heartbeat", { timestamp: new Date().toISOString() });
  }, 15_000);

  request.raw.on("close", () => {
    clearInterval(interval);
    unsubscribe();
    reply.raw.end();
  });

  await new Promise<void>(() => {
    // Keep the connection open until the client disconnects.
  });
});

server.get("/portfolio", async () => getPortfolioResponse());

server.get("/portfolio/history", async () => ({
  snapshots: storage.portfolio.listRecentSnapshots(60),
}));

server.get("/orders", async () => ({
  ...toLiveModeResponse(currentMode()),
  orders: storage.trades.listOrders(),
}));

server.get("/fills", async () => ({
  ...toLiveModeResponse(currentMode()),
  fills: storage.trades.listFills(),
}));

server.get("/positions", async () => ({
  ...toLiveModeResponse(currentMode()),
  positions: storage.portfolio.listPositions(),
}));

server.get("/signals", async () => ({
  ...toLiveModeResponse(currentMode()),
  signals: storage.trades.listSignals(),
}));

server.get("/runs", async () => ({
  ...toLiveModeResponse(currentMode()),
  runs: storage.runs.list(50),
}));

server.get("/events", async () => ({
  ...toLiveModeResponse(currentMode()),
  events: storage.events.listRecent(100),
}));

server.get("/settings/mode", async () => getModeResponse());

server.get("/dashboard/state", async () => getDashboardState());

server.post("/settings/mode", async (request, reply) => {
  const body = request.body;
  const mode =
    body && typeof body === "object" && "mode" in body && body.mode === "LIVE"
      ? "LIVE"
      : body && typeof body === "object" && "mode" in body && body.mode === "SIMULATOR"
        ? "SIMULATOR"
        : null;

  if (!mode) {
    reply.code(400);
    return { error: "Body must be { mode: 'SIMULATOR' | 'LIVE' }." };
  }

  const now = new Date().toISOString();

  if (mode === "SIMULATOR") {
    storage.settings.setMode("SIMULATOR", now);
    return {
      ...toLiveModeResponse("SIMULATOR"),
      updatedAt: now,
    };
  }

  if (!isKiteConfigured(config)) {
    reply.code(400);
    return {
      error: "Kite credentials are not configured on the server.",
    };
  }

  try {
    const liveAdapter = new KiteExecutionAdapter(config.kite, storage);
    const marketData = new KiteMarketDataAdapter(config.kite, storage);
    const readiness = await evaluateLiveModeReadiness({
      allowLiveTrading: config.trading.allowLiveTrading,
      sessionIsValid: await sessionService.hasValidSession(),
      adapter: liveAdapter,
      storage: createStateStore(),
      syncInstruments: () => marketData.syncInstruments(),
    });

    if (!readiness.ready) {
      reply.code(400);
      return {
        ...toLiveModeResponse("SIMULATOR", readiness.reasons),
        checks: readiness,
      };
    }

    storage.settings.setMode("LIVE", now);
    notifier.warn("LIVE mode activated.", {
      updatedAt: now,
    });

    return {
      ...toLiveModeResponse("LIVE"),
      updatedAt: now,
      checks: readiness,
    };
  } catch (error) {
    reply.code(500);
    return {
      error: error instanceof Error ? error.message : String(error),
    };
  }
});

server.post("/runs/execute", async (request, reply) => {
  const body =
    request.body && typeof request.body === "object"
      ? (request.body as Record<string, unknown>)
      : {};
  const symbols =
    Array.isArray(body.symbols) && body.symbols.every((value) => typeof value === "string")
      ? (body.symbols as string[])
      : config.trading.universe;
  const mode = currentMode();
  const now = new Date().toISOString();
  const executionAdapter = createExecutionAdapter(mode);
  const marketData = createMarketDataAdapter(mode);
  const stateStore = createStateStore();

  try {
    const result = await runTradingCycle({
      runContext: {
        runId: createId("run"),
        mode,
        startedAt: now,
        trigger: "MANUAL",
        symbols,
        strategyVersion: "daily-breakout.v1",
      },
      marketData,
      executionAdapter,
      storage: stateStore,
      publishEvent: eventBus.publish.bind(eventBus),
      marketRegimeSymbol: config.trading.marketRegimeSymbol,
      strategyConfig: config.strategy,
      riskConfig: config.risk,
    });

    return {
      ...toLiveModeResponse(mode),
      result,
    };
  } catch (error) {
    reply.code(500);
    return {
      error: error instanceof Error ? error.message : String(error),
    };
  }
});

server.get("/auth/kite/login", async (_request, reply) => {
  if (!isKiteConfigured(config)) {
    reply.code(400);
    return { error: "Kite credentials are not configured." };
  }

  reply.redirect(sessionService.getLoginUrl());
});

server.get("/auth/kite/callback", async (request, reply) => {
  const query =
    request.query && typeof request.query === "object"
      ? (request.query as Record<string, unknown>)
      : {};
  const requestToken =
    typeof query.request_token === "string" ? query.request_token : null;

  if (!requestToken) {
    reply.code(400);
    return { error: "Missing request_token from Kite callback." };
  }

  try {
    const session = await sessionService.exchangeRequestToken(requestToken);
    return {
      ok: true,
      userId: session.userId ?? null,
      updatedAt: session.updatedAt,
    };
  } catch (error) {
    reply.code(500);
    return {
      error: error instanceof Error ? error.message : String(error),
    };
  }
});

const start = async (): Promise<void> => {
  try {
    await server.listen({
      host: "0.0.0.0",
      port: config.app.port,
    });
    notifier.info(`API server listening on ${config.app.port}`);
  } catch (error) {
    notifier.error("Failed to start API server.", {
      error: error instanceof Error ? error.message : String(error),
    });
    process.exit(1);
  }
};

const shutdown = async (): Promise<void> => {
  await server.close();
  storage.close();
};

process.on("SIGINT", () => {
  void shutdown();
});
process.on("SIGTERM", () => {
  void shutdown();
});

void start();
