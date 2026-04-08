import type Database from "better-sqlite3";

const schemaStatements = `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  context_json TEXT NOT NULL,
  error_message TEXT
);

CREATE TABLE IF NOT EXISTS signals (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  symbol TEXT NOT NULL,
  action TEXT NOT NULL,
  created_at TEXT NOT NULL,
  signal_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS order_intents (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  signal_id TEXT NOT NULL,
  symbol TEXT NOT NULL,
  side TEXT NOT NULL,
  order_type TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  intent_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  intent_id TEXT NOT NULL,
  broker_order_id TEXT NOT NULL,
  symbol TEXT NOT NULL,
  side TEXT NOT NULL,
  order_type TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  order_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS fills (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  broker_order_id TEXT NOT NULL,
  symbol TEXT NOT NULL,
  side TEXT NOT NULL,
  filled_at TEXT NOT NULL,
  fill_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS positions (
  symbol TEXT PRIMARY KEY,
  updated_at TEXT NOT NULL,
  position_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS portfolio_snapshots (
  id TEXT PRIMARY KEY,
  run_id TEXT,
  created_at TEXT NOT NULL,
  snapshot_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  run_id TEXT,
  type TEXT NOT NULL,
  severity TEXT NOT NULL,
  created_at TEXT NOT NULL,
  event_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS broker_sessions (
  broker TEXT PRIMARY KEY,
  access_token TEXT NOT NULL,
  user_id TEXT,
  expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  session_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS instruments (
  symbol TEXT PRIMARY KEY,
  exchange TEXT NOT NULL,
  trading_symbol TEXT NOT NULL,
  instrument_token INTEGER NOT NULL,
  tick_size REAL NOT NULL,
  lot_size INTEGER NOT NULL,
  last_synced_at TEXT NOT NULL,
  instrument_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_signals_run_id ON signals (run_id);
CREATE INDEX IF NOT EXISTS idx_order_intents_run_id ON order_intents (run_id);
CREATE INDEX IF NOT EXISTS idx_orders_run_id ON orders (run_id);
CREATE INDEX IF NOT EXISTS idx_orders_intent_id ON orders (intent_id);
CREATE INDEX IF NOT EXISTS idx_events_created_at ON events (created_at);
CREATE INDEX IF NOT EXISTS idx_portfolio_created_at ON portfolio_snapshots (created_at);
`;

export const applySchema = (database: Database.Database): void => {
  database.exec(schemaStatements);
};
