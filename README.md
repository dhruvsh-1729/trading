# Indian Equity Algo Trading Monorepo

TypeScript pnpm workspace for a boring, maintainable Indian cash-equity trading stack with two execution modes:

- `SIMULATOR`: fake money, simulated orders/fills, persistent ledger, SSE event stream
- `LIVE`: same strategy and risk flow, but execution routes through Kite Connect on the server

The architecture is intentionally conservative:

- Strategy is pure and broker-agnostic
- Risk engine is separate from strategy
- Simulator and live trading share the same signal/risk pipeline
- Only the execution adapter changes by mode
- Every run, signal, order intent, order, fill, position, portfolio snapshot, and event is persisted
- Mode defaults to `SIMULATOR`
- Browser code never talks to Kite directly

## Repo layout

```text
apps/
  api/
  trader/
packages/
  broker-kite/
  core/
  events/
  execution/
  market-data/
  notifications/
  simulator/
  storage/
scripts/
tests/
```

## What works immediately

Without any Kite credentials:

- SQLite-backed simulator mode
- Deterministic daily breakout strategy
- Risk engine with fixed-risk sizing, max positions, and max portfolio risk
- Event persistence
- REST API plus SSE endpoint
- Trader worker that runs one full cycle
- Backtest/simulation runner over bundled sample daily market data
- Unit tests for indicators, strategy, risk, simulator contract, and live-mode guard checks

The bundled simulator data is deterministic sample daily data for:

- `NSE:NIFTY 50`
- `NSE:INFY`
- `NSE:TCS`
- `NSE:RELIANCE`

This makes a fresh install runnable without external market-data credentials.

## Install

```bash
pnpm install
cp .env.example .env
pnpm db:init
```

## Run

Initialize the database and simulator state:

```bash
pnpm db:init
```

Run one simulator trading cycle:

```bash
pnpm run:cycle
```

Start the API server:

```bash
pnpm dev:api
```

Run the trader worker in watch mode:

```bash
pnpm dev:trader
```

Run the sample backtest/simulation replay:

```bash
pnpm run:backtest
```

Typecheck and test:

```bash
pnpm typecheck
pnpm test
```

## API surface

- `GET /health`
- `GET /events/stream`
- `GET /portfolio`
- `GET /orders`
- `GET /positions`
- `GET /settings/mode`
- `POST /settings/mode`
- `POST /runs/execute`
- `GET /auth/kite/login`
- `GET /auth/kite/callback`

Example:

```bash
curl -X POST http://127.0.0.1:3001/runs/execute
curl -N http://127.0.0.1:3001/events/stream
```

## Live mode guardrails

`LIVE` mode activation is blocked unless all of these pass:

- `ALLOW_LIVE_TRADING=true`
- Kite session is valid
- funds/account check passes
- instruments are synced
- reconciliation succeeds
- no unresolved order-intent mismatch exists

`GET /settings/mode`, `GET /portfolio`, `GET /orders`, and `GET /positions` include a visible warning state when mode is live.

## Kite setup

Manual setup is required before any live flow can work:

1. Create a Kite Connect app in the Zerodha developer portal.
2. Set the app redirect URL to `http://localhost:3001/auth/kite/callback`.
3. Add these to `.env`:

```bash
KITE_API_KEY=...
KITE_API_SECRET=...
KITE_REDIRECT_URL=http://localhost:3001/auth/kite/callback
ALLOW_LIVE_TRADING=true
```

4. Start the API:

```bash
pnpm dev:api
```

5. Open:

```text
http://127.0.0.1:3001/auth/kite/login
```

6. After the callback stores a session, switch mode:

```bash
curl -X POST http://127.0.0.1:3001/settings/mode \
  -H 'content-type: application/json' \
  -d '{"mode":"LIVE"}'
```

## Important live-mode notes

- The Kite adapter is server-side only.
- Order placement success does not imply execution success.
- Live fills are treated as asynchronous broker state; reconciliation is mandatory.
- The code uses the official Kite SDK method names and official login/session flow, but it was not validated against a real broker account in this workspace.
- Per Zerodha’s public Kite Connect terms, fully automated trading may require additional exchange/regulatory approvals. Handle that before using `LIVE` mode operationally.

## Current limitations and explicit non-claims

- No frontend UI is included yet; the live view is the SSE stream plus REST endpoints.
- The sample backtest uses bundled deterministic data, not real NSE historical data.
- Simulator limit orders support immediate-cross fills, modification, and cancellation, but there is no background matching engine for later fills yet.
- The live adapter supports auth, orders, positions, holdings, funds, instruments, quotes, historical candles, and reconciliation boundaries, but real-world broker behavior still needs account-level verification with actual credentials.
- No claim is made here that live trading is production-ready without broker credentials, session setup, compliance checks, and user validation.
