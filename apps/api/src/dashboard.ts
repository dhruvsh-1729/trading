export const dashboardHtml = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Trading Control Room</title>
    <style>
      :root {
        --bg: #f5f1e8;
        --panel: rgba(255, 251, 244, 0.86);
        --panel-strong: #fffaf2;
        --ink: #192127;
        --muted: #68727b;
        --line: rgba(25, 33, 39, 0.1);
        --accent: #0f766e;
        --accent-soft: rgba(15, 118, 110, 0.12);
        --danger: #b42318;
        --danger-soft: rgba(180, 35, 24, 0.1);
        --warn: #b45309;
        --warn-soft: rgba(180, 83, 9, 0.12);
        --shadow: 0 18px 42px rgba(65, 49, 31, 0.12);
        --radius: 20px;
        --radius-sm: 14px;
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        min-height: 100vh;
        color: var(--ink);
        background:
          radial-gradient(circle at top left, rgba(15, 118, 110, 0.14), transparent 28%),
          radial-gradient(circle at top right, rgba(180, 83, 9, 0.11), transparent 24%),
          linear-gradient(180deg, #f8f4ea 0%, #efe7db 100%);
        font-family: "IBM Plex Sans", "Segoe UI", sans-serif;
      }

      .shell {
        max-width: 1440px;
        margin: 0 auto;
        padding: 28px 18px 48px;
      }

      .hero {
        display: grid;
        gap: 18px;
        grid-template-columns: 1.5fr 1fr;
        margin-bottom: 22px;
      }

      .hero-card,
      .panel {
        background: var(--panel);
        backdrop-filter: blur(18px);
        border: 1px solid rgba(255, 255, 255, 0.65);
        border-radius: var(--radius);
        box-shadow: var(--shadow);
      }

      .hero-card {
        padding: 26px;
      }

      .eyebrow {
        text-transform: uppercase;
        letter-spacing: 0.18em;
        font-size: 11px;
        color: var(--muted);
        margin-bottom: 10px;
      }

      h1 {
        margin: 0;
        font-size: clamp(32px, 4vw, 54px);
        line-height: 0.96;
        letter-spacing: -0.04em;
      }

      .subtitle {
        max-width: 60ch;
        margin: 12px 0 0;
        color: var(--muted);
        font-size: 15px;
        line-height: 1.55;
      }

      .status-strip {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        margin-top: 18px;
      }

      .pill {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 36px;
        padding: 0 14px;
        border-radius: 999px;
        background: rgba(25, 33, 39, 0.05);
        color: var(--ink);
        font-size: 13px;
        font-weight: 600;
      }

      .pill.live {
        background: var(--danger-soft);
        color: var(--danger);
      }

      .pill.simulator {
        background: var(--accent-soft);
        color: var(--accent);
      }

      .pill.warn {
        background: var(--warn-soft);
        color: var(--warn);
      }

      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        margin-top: 20px;
      }

      button,
      a.button-link {
        appearance: none;
        border: 0;
        text-decoration: none;
        cursor: pointer;
        border-radius: 999px;
        min-height: 44px;
        padding: 0 18px;
        font: inherit;
        font-weight: 700;
        transition: transform 140ms ease, opacity 140ms ease, box-shadow 140ms ease;
      }

      button:hover,
      a.button-link:hover {
        transform: translateY(-1px);
      }

      button:disabled {
        opacity: 0.55;
        cursor: not-allowed;
        transform: none;
      }

      .button-primary {
        background: linear-gradient(135deg, #115e59, #0f766e);
        color: white;
        box-shadow: 0 14px 24px rgba(15, 118, 110, 0.24);
      }

      .button-secondary {
        background: rgba(25, 33, 39, 0.06);
        color: var(--ink);
      }

      .button-danger {
        background: linear-gradient(135deg, #b42318, #d92d20);
        color: white;
        box-shadow: 0 14px 24px rgba(185, 28, 28, 0.18);
      }

      .button-link {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: rgba(180, 83, 9, 0.11);
        color: #8a4b12;
      }

      .summary-grid {
        display: grid;
        gap: 14px;
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }

      .metric {
        padding: 18px;
        background: var(--panel-strong);
        border-radius: var(--radius-sm);
        border: 1px solid var(--line);
      }

      .metric-label {
        color: var(--muted);
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.12em;
      }

      .metric-value {
        margin-top: 10px;
        font-size: clamp(24px, 2vw, 34px);
        line-height: 1;
        letter-spacing: -0.04em;
      }

      .metric-note {
        margin-top: 8px;
        color: var(--muted);
        font-size: 13px;
      }

      .dashboard-grid {
        display: grid;
        gap: 18px;
        grid-template-columns: 1.25fr 1fr;
        align-items: start;
      }

      .stack {
        display: grid;
        gap: 18px;
      }

      .panel {
        padding: 18px;
      }

      .panel-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 16px;
      }

      .panel-title {
        margin: 0;
        font-size: 20px;
        letter-spacing: -0.03em;
      }

      .panel-subtitle {
        color: var(--muted);
        font-size: 13px;
      }

      .chart-shell {
        padding: 10px 4px 0;
      }

      .chart-meta {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        margin-top: 10px;
        color: var(--muted);
        font-size: 13px;
      }

      .sparkline {
        width: 100%;
        height: 180px;
        display: block;
      }

      .empty {
        border: 1px dashed var(--line);
        border-radius: var(--radius-sm);
        padding: 18px;
        color: var(--muted);
        background: rgba(255, 255, 255, 0.45);
      }

      .table-wrap {
        overflow: auto;
        border-radius: 16px;
        border: 1px solid var(--line);
      }

      table {
        width: 100%;
        border-collapse: collapse;
        min-width: 640px;
        background: rgba(255, 255, 255, 0.5);
      }

      th,
      td {
        padding: 12px 14px;
        text-align: left;
        border-bottom: 1px solid var(--line);
        font-size: 13px;
      }

      th {
        position: sticky;
        top: 0;
        background: rgba(255, 250, 242, 0.94);
        color: var(--muted);
        text-transform: uppercase;
        letter-spacing: 0.08em;
        font-size: 11px;
      }

      .mono {
        font-family: "IBM Plex Mono", "SFMono-Regular", monospace;
      }

      .event-feed {
        display: grid;
        gap: 10px;
        max-height: 620px;
        overflow: auto;
      }

      .event-item {
        padding: 14px;
        border-radius: 16px;
        border: 1px solid var(--line);
        background: rgba(255, 255, 255, 0.55);
      }

      .event-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
      }

      .event-type {
        font-weight: 700;
      }

      .event-time {
        color: var(--muted);
        font-size: 12px;
      }

      .event-payload {
        margin: 0;
        white-space: pre-wrap;
        word-break: break-word;
        color: var(--muted);
        font-size: 12px;
        line-height: 1.45;
      }

      .banner {
        margin: 0 0 18px;
        padding: 14px 16px;
        border-radius: 16px;
        border: 1px solid transparent;
        font-size: 14px;
      }

      .banner.warn {
        color: var(--warn);
        background: var(--warn-soft);
        border-color: rgba(180, 83, 9, 0.15);
      }

      .banner.error {
        color: var(--danger);
        background: var(--danger-soft);
        border-color: rgba(180, 35, 24, 0.14);
      }

      @media (max-width: 1100px) {
        .hero,
        .dashboard-grid,
        .summary-grid {
          grid-template-columns: 1fr;
        }
      }
    </style>
  </head>
  <body>
    <div class="shell">
      <section class="hero">
        <div class="hero-card">
          <div class="eyebrow">Indian Cash Equity Algo System</div>
          <h1>Trading Control Room</h1>
          <p class="subtitle">
            Live operational view for simulator and Kite-backed execution. This dashboard reads
            the persisted trading state and subscribes to the event stream in real time.
          </p>
          <div id="status-strip" class="status-strip"></div>
          <div class="actions">
            <button id="execute-run" class="button-primary">Execute Trading Cycle</button>
            <button id="switch-sim" class="button-secondary">Switch to Simulator</button>
            <button id="switch-live" class="button-danger">Arm Live Mode</button>
            <a id="kite-login" class="button-link" href="/auth/kite/login">Kite Login</a>
          </div>
        </div>
        <div class="hero-card">
          <div class="eyebrow">Session</div>
          <div id="session-card"></div>
        </div>
      </section>

      <div id="banner"></div>

      <section class="summary-grid" id="summary-grid"></section>

      <section class="dashboard-grid" style="margin-top: 18px;">
        <div class="stack">
          <div class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Equity Curve</h2>
                <div class="panel-subtitle">Recent persisted portfolio snapshots</div>
              </div>
              <div id="equity-stats" class="panel-subtitle"></div>
            </div>
            <div id="equity-chart" class="chart-shell"></div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Positions</h2>
                <div class="panel-subtitle">Current holdings and PnL</div>
              </div>
            </div>
            <div id="positions-table"></div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Orders & Fills</h2>
                <div class="panel-subtitle">Latest intents realized through the adapter</div>
              </div>
            </div>
            <div id="orders-table" style="margin-bottom: 14px;"></div>
            <div id="fills-table"></div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Signals & Runs</h2>
                <div class="panel-subtitle">Deterministic strategy output and worker history</div>
              </div>
            </div>
            <div id="signals-table" style="margin-bottom: 14px;"></div>
            <div id="runs-table"></div>
          </div>
        </div>

        <div class="stack">
          <div class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Live Event Feed</h2>
                <div class="panel-subtitle">Server-sent events from the trading runtime</div>
              </div>
              <div id="sse-indicator" class="pill">Connecting...</div>
            </div>
            <div id="event-feed" class="event-feed"></div>
          </div>
        </div>
      </section>
    </div>
    <script type="module" src="/dashboard.js"></script>
  </body>
  </html>`;

export const dashboardScript = `const state = {
  dashboard: null,
  eventSource: null,
};

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));

const formatNumber = (value) =>
  new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
};

const formatPercent = (value) => \`\${formatNumber((Number(value ?? 0) * 100).toFixed(2))}%\`;

const byId = (id) => document.getElementById(id);

const renderEmpty = (message) => \`<div class="empty">\${escapeHtml(message)}</div>\`;

const renderTable = (columns, rows, emptyMessage) => {
  if (!rows.length) {
    return renderEmpty(emptyMessage);
  }

  const head = columns
    .map((column) => \`<th>\${escapeHtml(column.label)}</th>\`)
    .join("");
  const body = rows
    .map(
      (row) =>
        \`<tr>\${columns
          .map((column) => \`<td class="\${column.className ?? ""}">\${column.render(row)}</td>\`)
          .join("")}</tr>\`,
    )
    .join("");

  return \`<div class="table-wrap"><table><thead><tr>\${head}</tr></thead><tbody>\${body}</tbody></table></div>\`;
};

const createSparkline = (snapshots) => {
  if (!snapshots.length) {
    return renderEmpty("No portfolio snapshots yet.");
  }

  const ordered = [...snapshots].reverse();
  const values = ordered.map((snapshot) => Number(snapshot.totalEquity ?? 0));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const points = values
    .map((value, index) => {
      const x = (index / Math.max(values.length - 1, 1)) * 100;
      const y = 100 - ((value - min) / range) * 100;
      return \`\${x},\${y}\`;
    })
    .join(" ");
  const areaPoints = \`0,100 \${points} 100,100\`;
  const latest = ordered.at(-1);
  const first = ordered.at(0);
  const delta = Number(latest?.totalEquity ?? 0) - Number(first?.totalEquity ?? 0);

  byId("equity-stats").textContent = \`\${ordered.length} points | Delta \${formatCurrency(delta)}\`;

  return \`
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="sparkline" aria-label="Equity curve">
      <defs>
        <linearGradient id="equityFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="rgba(15,118,110,0.28)"></stop>
          <stop offset="100%" stop-color="rgba(15,118,110,0.03)"></stop>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="100" height="100" fill="rgba(255,255,255,0.35)" rx="6"></rect>
      <polyline points="\${areaPoints}" fill="url(#equityFill)" stroke="none"></polyline>
      <polyline points="\${points}" fill="none" stroke="#0f766e" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></polyline>
    </svg>
    <div class="chart-meta">
      <span>First: \${formatCurrency(first?.totalEquity ?? 0)}</span>
      <span>Latest: \${formatCurrency(latest?.totalEquity ?? 0)}</span>
    </div>
  \`;
};

const setBanner = (modeResponse, checksError = null) => {
  const banner = byId("banner");
  const warnings = [...(modeResponse?.warnings ?? [])];
  if (modeResponse?.warning) warnings.unshift(modeResponse.warning);
  if (checksError) warnings.unshift(checksError);

  if (!warnings.length) {
    banner.innerHTML = "";
    return;
  }

  const kind = modeResponse?.mode === "LIVE" ? "error" : "warn";
  banner.innerHTML = \`<div class="banner \${kind}">\${warnings
    .map((warning) => escapeHtml(warning))
    .join("<br>")}</div>\`;
};

const renderStatusStrip = (dashboard) => {
  const strip = byId("status-strip");
  const modeClass = dashboard.mode.mode === "LIVE" ? "live" : "simulator";
  const liveFlagClass = dashboard.mode.allowLiveTrading ? "warn" : "";
  const sessionClass = dashboard.kite.hasSession ? "simulator" : "warn";

  strip.innerHTML = [
    \`<div class="pill \${modeClass}">Mode: \${escapeHtml(dashboard.mode.mode)}</div>\`,
    \`<div class="pill \${liveFlagClass}">ALLOW_LIVE_TRADING: \${dashboard.mode.allowLiveTrading}</div>\`,
    \`<div class="pill \${sessionClass}">Kite Session: \${dashboard.kite.hasSession ? "Connected" : "Missing"}</div>\`,
    \`<div class="pill">Events: \${dashboard.events.length}</div>\`,
  ].join("");
};

const renderSessionCard = (dashboard) => {
  const sessionCard = byId("session-card");
  sessionCard.innerHTML = renderTable(
    [
      { label: "Field", render: (row) => escapeHtml(row.label) },
      { label: "Value", render: (row) => escapeHtml(row.value), className: "mono" },
    ],
    [
      { label: "Kite Configured", value: String(dashboard.kite.configured) },
      { label: "Kite Session", value: dashboard.kite.hasSession ? "Stored" : "Missing" },
      { label: "Kite User", value: dashboard.kite.userId ?? "—" },
      { label: "Session Updated", value: formatDateTime(dashboard.kite.updatedAt) },
      { label: "API Health", value: dashboard.health.status },
    ],
    "No session details.",
  );
};

const renderSummary = (dashboard) => {
  const portfolio = dashboard.portfolio;
  const summary = byId("summary-grid");
  summary.innerHTML = [
    {
      label: "Total Equity",
      value: formatCurrency(portfolio.totalEquity),
      note: \`Cash \${formatCurrency(portfolio.cash)} | Holdings \${formatCurrency(portfolio.holdingsValue)}\`,
    },
    {
      label: "Realized PnL",
      value: formatCurrency(portfolio.realizedPnL),
      note: \`Unrealized \${formatCurrency(portfolio.unrealizedPnL)}\`,
    },
    {
      label: "Open Positions",
      value: formatNumber(portfolio.positionsCount),
      note: \`\${dashboard.positions.length} rows in book\`,
    },
    {
      label: "Runs",
      value: formatNumber(dashboard.runs.length),
      note: dashboard.runs[0] ? \`Latest \${formatDateTime(dashboard.runs[0].startedAt)}\` : "No runs yet",
    },
  ]
    .map(
      (metric) => \`
        <article class="metric">
          <div class="metric-label">\${escapeHtml(metric.label)}</div>
          <div class="metric-value">\${escapeHtml(metric.value)}</div>
          <div class="metric-note">\${escapeHtml(metric.note)}</div>
        </article>
      \`,
    )
    .join("");
};

const renderPositions = (positions) => {
  byId("positions-table").innerHTML = renderTable(
    [
      { label: "Symbol", render: (row) => escapeHtml(row.symbol), className: "mono" },
      { label: "Qty", render: (row) => escapeHtml(String(row.quantity)) },
      { label: "Avg", render: (row) => escapeHtml(formatCurrency(row.averagePrice)) },
      { label: "Market", render: (row) => escapeHtml(formatCurrency(row.marketPrice)) },
      { label: "Stop", render: (row) => escapeHtml(row.stopPrice ? formatCurrency(row.stopPrice) : "—") },
      { label: "Unrealized", render: (row) => escapeHtml(formatCurrency(row.unrealizedPnL)) },
      { label: "Updated", render: (row) => escapeHtml(formatDateTime(row.updatedAt)) },
    ],
    positions,
    "No open positions.",
  );
};

const renderOrders = (orders) => {
  byId("orders-table").innerHTML = renderTable(
    [
      { label: "Symbol", render: (row) => escapeHtml(row.symbol), className: "mono" },
      { label: "Side", render: (row) => escapeHtml(row.side) },
      { label: "Type", render: (row) => escapeHtml(row.orderType) },
      { label: "Qty", render: (row) => escapeHtml(String(row.quantity)) },
      { label: "Status", render: (row) => escapeHtml(row.status) },
      { label: "Broker ID", render: (row) => escapeHtml(row.brokerOrderId), className: "mono" },
      { label: "Placed", render: (row) => escapeHtml(formatDateTime(row.placedAt)) },
    ],
    orders,
    "No orders yet.",
  );
};

const renderFills = (fills) => {
  byId("fills-table").innerHTML = renderTable(
    [
      { label: "Symbol", render: (row) => escapeHtml(row.symbol), className: "mono" },
      { label: "Side", render: (row) => escapeHtml(row.side) },
      { label: "Qty", render: (row) => escapeHtml(String(row.quantity)) },
      { label: "Price", render: (row) => escapeHtml(formatCurrency(row.price)) },
      { label: "Fee", render: (row) => escapeHtml(formatCurrency(row.fee)) },
      { label: "Filled At", render: (row) => escapeHtml(formatDateTime(row.filledAt)) },
    ],
    fills,
    "No fills yet.",
  );
};

const renderSignals = (signals) => {
  byId("signals-table").innerHTML = renderTable(
    [
      { label: "Symbol", render: (row) => escapeHtml(row.symbol), className: "mono" },
      { label: "Action", render: (row) => escapeHtml(row.action) },
      { label: "Price", render: (row) => escapeHtml(formatCurrency(row.price)) },
      { label: "Stop", render: (row) => escapeHtml(row.stopPrice ? formatCurrency(row.stopPrice) : "—") },
      { label: "Reason", render: (row) => escapeHtml(row.reason) },
      { label: "Time", render: (row) => escapeHtml(formatDateTime(row.generatedAt)) },
    ],
    signals,
    "No signals recorded.",
  );
};

const renderRuns = (runs) => {
  byId("runs-table").innerHTML = renderTable(
    [
      { label: "Run ID", render: (row) => escapeHtml(row.id), className: "mono" },
      { label: "Mode", render: (row) => escapeHtml(row.mode) },
      { label: "Status", render: (row) => escapeHtml(row.status) },
      { label: "Trigger", render: (row) => escapeHtml(row.context?.trigger ?? "—") },
      { label: "Started", render: (row) => escapeHtml(formatDateTime(row.startedAt)) },
      { label: "Completed", render: (row) => escapeHtml(formatDateTime(row.completedAt)) },
    ],
    runs,
    "No runs recorded.",
  );
};

const renderEvents = (events) => {
  const feed = byId("event-feed");
  if (!events.length) {
    feed.innerHTML = renderEmpty("No events yet.");
    return;
  }

  feed.innerHTML = events
    .map(
      (event) => \`
        <article class="event-item">
          <div class="event-top">
            <span class="event-type">\${escapeHtml(event.type)}</span>
            <span class="event-time">\${escapeHtml(formatDateTime(event.createdAt))}</span>
          </div>
          <div class="panel-subtitle">Severity: \${escapeHtml(event.severity)} | Mode: \${escapeHtml(event.mode)}</div>
          <pre class="event-payload mono">\${escapeHtml(JSON.stringify(event.payload, null, 2))}</pre>
        </article>
      \`,
    )
    .join("");
};

const renderDashboard = (dashboard) => {
  state.dashboard = dashboard;
  renderStatusStrip(dashboard);
  renderSessionCard(dashboard);
  renderSummary(dashboard);
  setBanner(dashboard.mode);
  byId("equity-chart").innerHTML = createSparkline(dashboard.portfolioHistory);
  renderPositions(dashboard.positions);
  renderOrders(dashboard.orders);
  renderFills(dashboard.fills);
  renderSignals(dashboard.signals);
  renderRuns(dashboard.runs);
  renderEvents(dashboard.events);
  byId("switch-live").disabled = !dashboard.mode.allowLiveTrading;
};

const fetchJson = async (url, options) => {
  const response = await fetch(url, {
    headers: {
      "content-type": "application/json",
    },
    ...options,
  });
  const payload = await response.json();
  if (!response.ok) {
    const message = payload?.error ?? JSON.stringify(payload);
    throw new Error(message);
  }
  return payload;
};

const refresh = async () => {
  const dashboard = await fetchJson("/dashboard/state");
  renderDashboard(dashboard);
};

const prependEvent = (event) => {
  if (!state.dashboard) return;
  state.dashboard.events = [event, ...state.dashboard.events].slice(0, 60);
  renderEvents(state.dashboard.events);
};

const connectSse = () => {
  const indicator = byId("sse-indicator");
  const source = new EventSource("/events/stream");
  state.eventSource = source;

  source.addEventListener("open", () => {
    indicator.textContent = "SSE Connected";
    indicator.className = "pill simulator";
  });

  source.addEventListener("error", () => {
    indicator.textContent = "SSE Disconnected";
    indicator.className = "pill live";
  });

  source.onmessage = () => {};

  source.addEventListener("ready", async () => {
    await refresh();
  });

  const liveEvents = [
    "run.started",
    "signal.generated",
    "risk.accepted",
    "risk.rejected",
    "order.intent.created",
    "order.placed",
    "order.filled",
    "position.updated",
    "portfolio.updated",
    "error.occurred",
    "run.completed",
  ];

  for (const eventName of liveEvents) {
    source.addEventListener(eventName, async (message) => {
      const event = JSON.parse(message.data);
      prependEvent(event);

      if (
        eventName === "portfolio.updated" ||
        eventName === "position.updated" ||
        eventName === "order.placed" ||
        eventName === "order.filled" ||
        eventName === "run.completed"
      ) {
        await refresh();
      }
    });
  }
};

const bindActions = () => {
  byId("execute-run").addEventListener("click", async () => {
    const button = byId("execute-run");
    button.disabled = true;
    button.textContent = "Running...";
    try {
      await fetchJson("/runs/execute", {
        method: "POST",
        body: JSON.stringify({}),
      });
      await refresh();
    } catch (error) {
      setBanner(state.dashboard?.mode, error instanceof Error ? error.message : String(error));
    } finally {
      button.disabled = false;
      button.textContent = "Execute Trading Cycle";
    }
  });

  byId("switch-sim").addEventListener("click", async () => {
    try {
      await fetchJson("/settings/mode", {
        method: "POST",
        body: JSON.stringify({ mode: "SIMULATOR" }),
      });
      await refresh();
    } catch (error) {
      setBanner(state.dashboard?.mode, error instanceof Error ? error.message : String(error));
    }
  });

  byId("switch-live").addEventListener("click", async () => {
    const confirmed = window.confirm(
      "LIVE mode can place real orders after safety checks pass. Continue?",
    );
    if (!confirmed) return;

    try {
      await fetchJson("/settings/mode", {
        method: "POST",
        body: JSON.stringify({ mode: "LIVE" }),
      });
      await refresh();
    } catch (error) {
      setBanner(state.dashboard?.mode, error instanceof Error ? error.message : String(error));
    }
  });
};

const boot = async () => {
  bindActions();
  await refresh();
  connectSse();
};

void boot();`;
