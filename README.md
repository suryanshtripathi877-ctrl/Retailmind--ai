# RetailMind AI

A multi-tenant retail SaaS platform, built out phase-by-phase per the original
12-phase spec. **Phases 1-11 are fully working** — architecture, auth &
multi-business isolation, onboarding, data management/import, the analytics
dashboard, multi-store support, team management, and a real (if intentionally
transparent) statistical AI engine covering demand forecasting, inventory
intelligence, anomaly detection, business diagnosis, growth recommendations,
and a rule-based copilot + price simulator. **Phase 12** (PDF/AI/risk report
export, notifications, production hardening) is partially built — see below.

## About the AI engine (Phases 6-11)

These phases compute real answers from this business's actual `Sale` and
`Product` data — nothing is fabricated or hard-coded. They are **not** a
trained machine-learning model, though; they're transparent statistical
heuristics: weighted moving averages for forecasting, z-scores for anomaly
detection, and rule-based decomposition for diagnosis and recommendations.
This is an honest, explainable baseline — the original spec itself calls for
"baseline models" before "stronger models" in Phase 6 — and every number is
traceable to a specific calculation in `backend/utils/aiEngine.js` and
`backend/utils/copilotEngine.js`.

| Phase | Feature | Method |
|---|---|---|
| 6 | Demand Forecasting | 7-day/30-day weighted moving average with a trend ratio; confidence scales with how much sales history exists. |
| 7 | Inventory Intelligence | Forecast vs. current stock → stockout probability, buffered reorder quantity, slow-moving flag. |
| 8 | Anomaly Detection | Z-score over transaction totals (>2σ flagged) and daily revenue; discount-percentage outliers. |
| 9 | Business Diagnosis | Current vs. prior period at category/AOV/stockout level; largest negative driver becomes the primary issue. |
| 10 | Growth Advisor | Recommendations assembled from 6-9's signals, ranked by priority. |
| 11 | Copilot + Simulator | Rule-based intent matching (not an LLM) routes questions to the engine above; price simulator uses a 30-day demand baseline and an assumed -1.2 price elasticity, explicitly labeled as an estimate. |

**To upgrade this to a trained ML model later**: swap the implementation
inside `aiEngine.js`'s functions (e.g. replace `forecastFromSeries` with a
call to a trained Prophet/LightGBM model) — the API contract each route
returns is already stable, so the frontend needs no changes.

## Architecture

```
retailmind-ai/
  backend/     Node.js + Express + MongoDB (Mongoose) REST API
  frontend/    React 18 + Vite + React Router + Recharts
```

- **Auth**: JWT-based, bcrypt password hashing.
- **Multi-tenancy**: every business-scoped request goes through
  `requireBusiness` middleware, which checks a `Membership` document before
  touching any data. Business A can never read or write Business B's data.
- **Roles**: `owner` / `manager` / `staff` per business, enforced with
  `requireRole`.
- **Data model**: `User`, `Business`, `Membership`, `Product`, `Sale`,
  `InventoryLog` — see `backend/models/`.

## Running it locally

### Prerequisites
- Node.js 18+
- A running MongoDB instance (local `mongod`, or a free MongoDB Atlas cluster)

### 1. Backend

```bash
cd backend
cp .env.example .env
# edit .env: set MONGO_URI (and a real JWT_SECRET)
npm install
npm run seed   # optional: creates a demo business with 60 days of sales
npm run dev    # starts on http://localhost:5000
```

Demo login after seeding: `demo@retailmind.ai` / `demo12345`

### 2. Frontend

```bash
cd frontend
npm install
npm run dev    # starts on http://localhost:5173, proxies /api to :5000
```

Open http://localhost:5173 — register a new account (or use the demo
login), create/onboard a business, and you'll land on the dashboard.

## Enhancements beyond the original spec

- **Multi-store support** — a real `Store` entity per business (`Stores`
  page: create/edit/deactivate/delete). Products can optionally be assigned
  to a specific store (a product with no store is treated as shared across
  the whole business). Products page has a store filter and per-product
  store assignment.
- **Team management UI** — the `Team` page surfaces the membership system
  that already existed in the backend: invite a member by email + role,
  change anyone's role (owner only), remove a member. Guarded so a business
  can never be left with zero owners.

- **Dashboard 3D treatment** — the dashboard header is a gradient hero panel
  with a live, low-poly Three.js backdrop (wireframe icosahedrons + a drifting
  particle field, slow rotation, subtle mouse parallax) rendered in the app's
  navy/emerald palette. KPI cards tilt in 3D toward the cursor and their
  numbers count up on load/refresh. Panels fade/slide in with a staggered
  entrance. All implemented with `three` (added as a dependency) and CSS —
  no extra animation library needed.

## What's fully working (Phases 1-5)

- **Phase 1** — Architecture as described above.
- **Phase 2** — Register / login / logout, JWT auth, hashed passwords,
  business membership & roles, protected routes, strict data isolation.
- **Phase 3** — Onboarding wizard: name → type → location → stores/currency
  → review → workspace created.
- **Phase 4** — Product/sale/inventory CRUD, plus CSV/Excel import with
  automatic column-mapping suggestions ("Units Sold" → Quantity, "Item Name"
  → Product Name, etc.) and a confirmation screen before anything is saved.
- **Phase 5** — Dashboard: revenue, profit (estimated from current catalog
  cost vs. sale price — see note below), orders, average order value,
  inventory value, period-over-period growth, top/worst products, category
  performance, and a sales trend chart.

**Profit note**: this schema doesn't store the cost-at-time-of-sale, so
profit is estimated using each product's *current* cost field against
historical sale prices. If a product's cost has changed since old sales
happened, historical profit will be an approximation. A production version
would snapshot cost onto the `Sale` document at the time of sale.

## What's stubbed (Phase 12 only)

| Feature | Status |
|---|---|
| Sales & product performance reports (CSV) | Working — `Reports` page. |
| PDF export | Not built — CSV only today. |
| AI business report / risk report | Not built — would bundle Diagnosis + Growth Advisor + Anomalies output into one exportable document; all three now have real data to draw from. |
| Notifications (stockout alerts, anomaly alerts) | Not built — the data to power them (stockout risk, anomalies) is already computed by `/api/ai/*`; needs a notification/email delivery layer. |
| Audit logs | Not built. |
| Rate limiting on auth routes | Not built. |

## Security notes for going to production

- Set a long random `JWT_SECRET` and never commit `.env`.
- Add rate limiting on `/api/auth/*`.
- Add input validation (`express-validator` is already a dependency) on all
  write routes.
- Add audit logging on business-data mutations, per the original spec's
  Phase 12 security checklist.
- Restrict CORS `CLIENT_ORIGIN` to your real frontend domain(s).


## RetailMind AI — Advanced AI modules

The project now includes production-oriented extension points without changing the existing `/api/ai/*` frontend contract:

- **ML forecasting:** `backend/ml_engine/forecast.py` and `backend/utils/mlForecastEngine.js`. Set `ML_ENGINE_ENABLED=true` after installing `backend/ml_engine/requirements.txt`. LightGBM is preferred when enough history exists; Prophet is the secondary model; the transparent statistical baseline remains the final fallback.
- **AI Copilot:** the existing rule-based copilot remains available. When `OPENAI_API_KEY` is configured, `backend/utils/llmCopilotEngine.js` can use the OpenAI Responses API with function-calling for real inventory/product analytics.
- **Reports:** `GET /api/reports/pdf` and `GET /api/reports/excel`.
- **Alerts:** `GET /api/alerts` for low-stock, stockout-risk and anomaly alerts.
- **Barcode:** `GET /api/barcode/lookup?code=SKU` and `POST /api/barcode/sale` for SKU/barcode-driven billing.
- **No mobile-app layer is included.** The scope is web SaaS for retail businesses.

## Live dashboard (real-time data)

The dashboard updates itself without a page reload:

- **Server-Sent Events stream** at `GET /api/dashboard/stream` (token and business passed as query parameters because the browser's `EventSource` cannot send headers). It sends the summary immediately and pushes a new one whenever the business's data changes.
- **What triggers an update:** every successful write (POST/PUT/PATCH/DELETE) scoped to a business, including sales, barcode sales, product changes, imports and inventory logs. This is handled centrally in `backend/server.js` through `backend/utils/liveBus.js`.
- **Fallback:** if streaming is unavailable, the dashboard polls every 30 seconds while the tab is visible. The status badge shows Live, Reconnecting, or Auto-refresh.
- **Scaling note:** the event bus is in-process, so it works for one server instance. For several instances, replace `liveBus.js` with Redis pub/sub.
