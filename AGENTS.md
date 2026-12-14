# AGENTS.md — `@kanmon-hq/kura-ui` Technical Reference for AI Coding Agents

`@kanmon-hq/kura-ui` (`github.com/kanmon-hq/kura-ui`, MPL-2.0, published to GitHub Packages `https://npm.pkg.github.com`) is a framework-agnostic Web Components admin console (`<kura-console>`) for the **Kura** Pure Go multi-tenant LLM gateway (`github.com/kanmon-hq/kura`). Built with Vue 3.5+ Custom Elements, TypeScript, Tailwind CSS v4 (Shadow DOM–isolated), Vite 8, and `@kanmon-hq/kanmon-ui`.

---

## 1. Architecture & File Layout

```text
src/
  index.ts                         # Custom element registration (registerKuraUI -> <kura-console>) & public exports
  config.ts                        # Runtime config resolver (window.__KURA_CONFIG__ + VITE_KURA_* env vars)
  types/index.ts                   # Shared TypeScript interfaces for usage, reports, limits, jobs, notifications
  api/client.ts                    # KuraApiClient (wraps @kanmon-hq/kanmon-ui createApiClient + BFF path fallbacks)
  api/client.test.ts               # Vitest unit tests for KuraApiClient
  components/
    KuraConsole.ce.vue             # Root Custom Element SFC (shell, KPI cards, 3 tabs, quota & delete modals)
    KuraUsageDetails.vue           # Expandable row breakdown (prompt/completion tokens, remaining quota, per-model usage)
    KuraOperationsTab.vue          # Manual batch job triggers (reconcile, quota_alerts, monthly_report) & notification feed
  styles/main.css                  # Shadow DOM scoped Tailwind v4 styles
vite.config.ts                     # Library build (dist/kura-ui.js ESM, dist/kura-ui.umd.cjs UMD, dist/index.d.ts) + dev proxy
index.html                         # Local development harness mounting <kura-console>
```

---

## 2. Public Exports (`src/index.ts`)

- `registerKuraUI` (default & named export): Registers `<kura-console>` via `createKanmonElement(KuraConsoleSFC, { defaultTagName: 'kura-console', styleAttr: 'data-kura-ui-properties' })`. Importing `@kanmon-hq/kura-ui` auto-registers `<kura-console>` when invoked/imported in browser.
- `KuraConsoleElement`: Vue Custom Element constructor.
- `KuraConsoleSFC`: Native Vue 3 SFC for direct Vue usage without Custom Elements.
- `KuraApiClient`: Standalone typed HTTP client for Kura backend endpoints.
- Types: `TenantLlmUsage`, `ServiceMonthlyReport`, `ServiceReportModel`, `ModelUsage`, `HealthData`, `TenantOption`, `UpdateCreditLimitInput`, `ServiceSummary`, `TenantSummary`, `AdminNotification`, `AdminJobName`, `AdminJobResult`, `DeleteResult`.

---

## 3. `<kura-console>` Props / Attributes & Config Precedence

| Attribute | Prop | Type | Default |
| :--- | :--- | :--- | :--- |
| `api-base-url` | `apiBaseUrl` | `string` | `""` (same-origin) |
| `admin-key` | `adminKey` | `string` | `""` |
| `service-id` | `serviceId` | `string` | `"itcp-service"` |
| `services` | `services` | `string[] \| string` | `["itcp-service", "crm-service", "search-service"]` |
| `tenants-json` | `tenantsJson` | `string \| TenantOption[]` | `[]` |
| `embedded` | `embedded` | `boolean` | `false` |
| `heading` | `heading` | `string` | `"LLM Gateway (Kura) 運用コンソール"` |

### Configuration Resolution
- Connection fields (`apiBaseUrl`, `adminKey`): persisted via `useKanmonConnection` (`storagePrefix: 'kura_ui_'` -> `kura_ui_api_base_url`, `kura_ui_admin_key`), falling back to element props, then `window.__KURA_CONFIG__`, then Vite env vars (`VITE_KURA_API_BASE_URL`, `VITE_KURA_ADMIN_TOKEN`).
- Services list: `kura_ui_services_list` storage -> `services` prop -> `VITE_KURA_SERVICES` / `window.__KURA_CONFIG__.services` -> `[serviceId]`, augmented dynamically from `GET /v1/admin/services`.
- Security note: In production, mount behind an authenticated BFF / reverse proxy (`api-base-url=""` or `"/api/kura"`) rather than embedding `ADMIN_API_KEY` in client bundles.

---

## 4. Kura Backend API Mapping (`src/api/client.ts`)

`KuraApiClient` sends admin auth via `X-Admin-API-Key` (and Bearer via `createApiClient`) and tries primary Kura routes with automatic BFF fallback (`/api/llm/v1/internal/...`):

| Method | Primary Endpoint | Fallback Endpoint | Purpose |
| :--- | :--- | :--- | :--- |
| `getHealth()` | `GET /readyz`, `GET /livez` | `GET /api/llm/health` | Health / connection test |
| `fetchTenantUsage(tenantId, serviceId?)` | `GET /v1/usage?service_id=...&tenant_id=...` | `GET /api/llm/v1/internal/usage` | Per-tenant real-time usage & quota |
| `fetchServiceReport(serviceId, month?)` | `GET /v1/admin/usage?service_id=...&month=...` | `GET /api/llm/v1/internal/admin/usage?...` | Service monthly report & model breakdown |
| `updateLimits(input)` | `POST /v1/admin/limits` | `POST /api/llm/v1/internal/admin/limits` | Upsert service (`tenant_id` omitted) or tenant USD limit & `billing_type` |
| `listServices()` | `GET /v1/admin/services` | `GET /api/llm/v1/internal/admin/services` | List registered services |
| `listTenants(serviceId)` | `GET /v1/admin/services/{service_id}/tenants` | `GET /api/llm/v1/internal/admin/services/{service_id}/tenants` | List tenants under a service |
| `deleteTenant(serviceId, tenantId)` | `DELETE /v1/admin/services/{service_id}/tenants/{tenant_id}` | `DELETE /api/llm/v1/internal/admin/services/{service_id}/tenants/{tenant_id}` | Idempotent tenant physical deletion |
| `deleteService(serviceId)` | `DELETE /v1/admin/services/{service_id}` | `DELETE /api/llm/v1/internal/admin/services/{service_id}` | Idempotent service physical deletion |
| `listNotifications(limit)` | `GET /v1/admin/notifications?limit=...` | `GET /api/llm/v1/internal/admin/notifications?limit=...` | List in-app alerts & monthly reports |
| `runAdminJob(jobName)` | `POST /v1/admin/jobs/run` (`{"job_name": ...}`) | `POST /api/llm/v1/internal/admin/jobs/run` | Trigger `quota_alerts`, `monthly_report`, or `reconcile` |
| `reconcileCounters()` | `POST /v1/admin/jobs/reconcile` | `POST /api/llm/v1/internal/admin/jobs/reconcile` | Rebuild CostStore counters from UsageStore |

---

## 5. Environment Variables & Commands

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `VITE_KURA_API_BASE_URL` | `""` | Default Kura API URL (empty uses Vite dev proxy to `http://localhost:8080`) |
| `VITE_KURA_ADMIN_TOKEN` | `""` | Default admin token for local dev |
| `VITE_KURA_SERVICE_ID` | `"itcp-service"` | Default service ID |
| `VITE_KURA_SERVICES` | `""` | Comma-separated initial service IDs |

```bash
npm run dev      # Vite dev server on :5173 (proxies /v1, /livez, /readyz -> http://localhost:8080)
npm test         # Vitest unit tests (vitest run)
npm run build    # vue-tsc --noEmit && vite build
```
