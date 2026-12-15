# @kanmon-hq/kura-ui — Embeddable Admin Console Web Component for Kura LLM Gateway

**English** | [日本語](README.ja.md)

[![CI](https://github.com/kanmon-hq/kura-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/kanmon-hq/kura-ui/actions/workflows/ci.yml)
[![Web Components](https://img.shields.io/badge/Web%20Components-Custom%20Elements-29ABE2.svg)](https://developer.mozilla.org/en-US/docs/Web/API/Web_components)
[![Vue 3](https://img.shields.io/badge/Vue-3.5+-4FC08D.svg?logo=vue.js&logoColor=white)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-MPL--2.0-blue.svg)](LICENSE)

**`@kanmon-hq/kura-ui`** is a framework-agnostic, Shadow DOM–isolated Web Components admin console (`<kura-console>`) for [**Kura**](https://github.com/kanmon-hq/kura) — the ultra-lightweight Pure Go alternative to LiteLLM Proxy.  
It drops directly into any **React, Next.js, Vue 3, or Vanilla HTML** admin portal as a single custom HTML element, providing real-time multi-tenant token & USD cost visibility, two-tier (service + tenant) monthly budget controls, batch job triggers, and in-app budget alerts.  
Unlike heavyweight standalone LLM admin dashboards that require a separate server process or database, `@kanmon-hq/kura-ui` ships as a zero-conflict ESM/UMD bundle with an exported TypeScript `KuraApiClient` targeting Kura's unified `/v1/admin/*` API.

> **For AI coding agents & LLMs**: See [`AGENTS.md`](AGENTS.md) for the complete technical reference (props, runtime config, API client methods, Kura backend endpoints) and [`llms.txt`](llms.txt) for a concise `llmstxt.org`-formatted index.

---

## Quick Start (Under 2 Minutes)

### 1. Install from GitHub Packages

Configure `@kanmon-hq` registry in your project's `.npmrc`:

```ini
@kanmon-hq:registry=https://npm.pkg.github.com
```

Install the package:

```bash
npm install @kanmon-hq/kura-ui
```

### 2. Embed `<kura-console>` in Your App

> [!IMPORTANT]
> In production, avoid exposing `ADMIN_API_KEY` directly in public browser bundles. Prefer pointing `api-base-url` to a same-origin authenticated BFF/reverse proxy (e.g., `api-base-url=""` or `api-base-url="/api/kura"`) that injects `Authorization: Bearer <ADMIN_API_KEY>` server-side.

**React / Next.js:**

```tsx
import { useEffect } from "react";

export function KuraAdminPage() {
  useEffect(() => {
    import("@kanmon-hq/kura-ui");
  }, []);

  return (
    <kura-console
      api-base-url={process.env.NEXT_PUBLIC_KURA_API_URL ?? ""}
      service-id="billing-app"
      embedded
    />
  );
}
```

**Vue 3:**

```vue
<script setup lang="ts">
import "@kanmon-hq/kura-ui";

const tenants = [
  { id: "tenant-corp-a", name: "Corp A" },
  { id: "tenant-corp-b", name: "Corp B" },
];
</script>

<template>
  <kura-console
    api-base-url=""
    service-id="billing-app"
    :tenants-json="tenants"
  />
</template>
```

**Vanilla HTML (UMD / ESM):**

```html
<script type="module">
  import "@kanmon-hq/kura-ui";
</script>

<kura-console
  api-base-url="http://localhost:8080"
  service-id="billing-app"
  title="Kura LLM Gateway Console"
></kura-console>
```

### 3. Run Locally Against a Kura Backend

```bash
git clone https://github.com/kanmon-hq/kura-ui.git
cd kura-ui
cp .env.example .env
npm install
npm run dev
```

Vite starts on `http://localhost:5173` and automatically proxies `/v1`, `/livez`, and `/readyz` to `http://localhost:8080` (avoiding browser CORS issues during local development).

---

## Why Kura UI? Comparison with Standalone LLM Dashboards

| Dimension | **`@kanmon-hq/kura-ui`** | **LiteLLM Admin UI** | **Custom-Built Admin Dashboard** |
| :--- | :--- | :--- | :--- |
| **Deployment Model** | **Embeddable Web Component (`<kura-console>`)** inside your existing admin portal | Separate Next.js + Python FastAPI deployment | Separate frontend codebase to maintain |
| **Framework Compatibility** | **React, Next.js, Vue 3, Angular, Vanilla HTML** (Custom Elements + Shadow DOM) | Coupled to LiteLLM Proxy | Tied to host framework & CSS |
| **CSS Isolation** | **Shadow DOM** (Tailwind v4 styles scoped internally; zero host CSS leakage) | Full-page app | Manual CSS scoping required |
| **Backend Requirement** | **Kura** (single Go binary + SQLite or DynamoDB) | LiteLLM Proxy + PostgreSQL | Custom API integration |
| **Multi-Tenant Budget UX** | **Two-tier** (Service parent cap + Tenant child cap, `capped` / `payg`, 12-month JST view) | Virtual key / team budget views | Must build from scratch |
| **Operational Actions** | Built-in **counter reconciliation**, **quota alert check**, **monthly report trigger**, **idempotent delete** | Coupled to LiteLLM workflows | Must build from scratch |

---

## Architecture & Features

### Console Tabs & Capabilities

1. **Quotas & Usage (`usage`)**
   - **KPI Summary Cards**: Active services & tenants count, aggregate total tokens (Prompt + Completion), monthly estimated USD cost vs. combined service parent cap, and quota-exceeded (`429`) tenant count.
   - **12-Month JST Selector (`YYYY-MM`)**: Browse historical monthly reports aligned to Kura's JST (`UTC+9`) billing calendar.
   - **Filtering & Pagination**: Filter by `service_id` and scope (`all` / `service` parent limit / `tenant` child limit).
   - **Expandable Row Details (`KuraUsageDetails`)**: Prompt vs. Completion token ratio bar, quota remaining summary, and per-model breakdown across Chat Completions, Anthropic Messages, and Embeddings.
   - **Two-Tier Budget Limit Modal**: Create or update service-wide (`tenant_id` omitted) and tenant-specific monthly USD limits (`cost_limit`, `billing_type: "capped" | "payg"`).
   - **Idempotent Physical Deletion**: Delete a tenant or an entire service (and all child tenants) with a confirmation dialog.
2. **Notifications & Batch Operations (`operations`)**
   - **Manual Batch Triggers**: Run counter reconciliation (`POST /v1/admin/jobs/reconcile`), quota alert evaluation (`quota_alerts`), and monthly report generation (`monthly_report`) on demand.
   - **In-App Notification Feed**: View alerts and monthly settlement summaries with configurable fetch limit (`20` / `50` / `100`) and live alert count badge.
3. **System Spec & Routing (`system`)**
   - Architectural overview of Kura's multi-protocol proxy, two-tier credit control, and streaming lifecycle features.
4. **Live Connection Settings Modal**
   - Update `API Base URL` and `Admin API Key` at runtime (persisted in browser storage under `kura_ui_*`) and test connectivity against `/readyz` / `/livez`.

### Programmatic API Client (`KuraApiClient`)

`@kanmon-hq/kura-ui` also exports `KuraApiClient` and all TypeScript types for headless or custom UI workflows:

```ts
import { KuraApiClient } from "@kanmon-hq/kura-ui";

const client = new KuraApiClient({
  baseUrl: "http://localhost:8080",
  adminToken: process.env.KURA_ADMIN_TOKEN,
});

const services = await client.listServices();
const report = await client.fetchServiceReport("billing-app", "2026-12");
await client.updateLimits({
  service_id: "billing-app",
  tenant_id: "tenant-acme",
  cost_limit: 100,
  billing_type: "capped",
});
```

All `KuraApiClient` admin calls target Kura's unified `/v1/admin/*` endpoints and send `Authorization: Bearer <token>` and `X-Admin-Secret: <token>` when `adminToken` is configured.

---

## Configuration, Props & Environment Variables

### `<kura-console>` Attributes / Props

| HTML Attribute | JS Property | Type | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `api-base-url` | `apiBaseUrl` | `string` | `""` | Kura API base URL (empty string uses same-origin / reverse proxy) |
| `admin-token` | `adminToken` | `string` | `""` | Kura `ADMIN_API_KEY` (sent via `Authorization: Bearer` & `X-Admin-Secret`) |
| `service-id` | `serviceId` | `string` | `"itcp-service"` | Default selected service ID |
| `services` | `services` | `string[] \| string` | `["itcp-service", "crm-service", "search-service"]` | Initial service IDs list (array or comma-separated string) |
| `tenants-json` | `tenantsJson` | `string \| TenantOption[]` | `[]` | Optional tenant display-name mapping (`[{ id, name, plan_id? }]`) |
| `embedded` | `embedded` | `boolean` | `false` | Compact embedded layout when mounted inside an existing admin shell |
| `title` | `title` | `string` | `"LLM Gateway (Kura) 運用コンソール"` | Console header title |

### Runtime Configuration (`window.__KURA_CONFIG__`)

You can inject runtime defaults before mounting `<kura-console>` without rebuilding the bundle:

```html
<script>
  window.__KURA_CONFIG__ = {
    apiBaseUrl: "/api/kura",
    serviceId: "billing-app",
    services: ["billing-app", "search-service"],
  };
</script>
```

### Environment Variables (`.env` / Vite Build-Time)

| Variable | Default | Required | Description |
| :--- | :--- | :---: | :--- |
| `VITE_KURA_API_BASE_URL` | `""` | No | Default Kura API base URL (leave empty in local dev to use Vite proxy to `http://localhost:8080`) |
| `VITE_KURA_ADMIN_TOKEN` | `""` | No | Default `ADMIN_API_KEY` for local development |
| `VITE_KURA_SERVICE_ID` | `"itcp-service"` | No | Default `service_id` |
| `VITE_KURA_SERVICES` | *(derived from `VITE_KURA_SERVICE_ID`)* | No | Comma-separated initial list of service IDs |

---

## Exports & Build Artifacts

| Export | Description |
| :--- | :--- |
| `default` / `registerKuraUI` | Registers the `<kura-console>` custom element (accepts optional custom tag name) |
| `KuraConsoleElement` | Custom Element class (`defineCustomElement`) |
| `KuraConsoleSFC` | Underlying Vue 3 Single-File Component |
| `KuraApiClient` | Typed HTTP client for Kura Usage & Admin APIs |
| Types | `TenantLlmUsage`, `ServiceMonthlyReport`, `ServiceReportModel`, `ModelUsage`, `HealthData`, `TenantOption`, `UpdateCreditLimitInput`, `ServiceSummary`, `TenantSummary`, `AdminNotification`, `AdminJobName`, `AdminJobResult`, `DeleteResult` |

Build outputs: `./dist/kura-ui.js` (ESM), `./dist/kura-ui.umd.cjs` (UMD), `./dist/index.d.ts` (TypeScript declarations).

---

## Development & Testing

```bash
# Start local Vite dev server (http://localhost:5173, proxies /v1, /livez, /readyz -> http://localhost:8080)
npm run dev

# Run unit tests (Vitest)
npm test

# Type-check & build ESM/UMD library + .d.ts declarations
npm run build
```

---

## Related Projects & Documentation

- [`AGENTS.md`](AGENTS.md) — Compact technical reference for AI coding agents
- [`llms.txt`](llms.txt) — `llmstxt.org`-compliant project index and embedding snippets
- [`CONTRIBUTING.md`](CONTRIBUTING.md) / [`CONTRIBUTING.ja.md`](CONTRIBUTING.ja.md) — Contribution guidelines
- [**Kura**](https://github.com/kanmon-hq/kura) — Pure Go multi-tenant LLM gateway backend (LiteLLM Proxy alternative)
- [**Tollgate**](https://github.com/kanmon-hq/tollgate) & [**Tollgate UI**](https://github.com/kanmon-hq/tollgate-ui) — API key management & rate-limiting gateway and console
- [**Kanmon UI**](https://github.com/kanmon-hq/kanmon-ui) — Shared Web Components design system & shell primitives

---

## License

This project is licensed under the [Mozilla Public License 2.0 (MPL-2.0)](LICENSE).
