# @kanmon-hq/kura-ui — Kura LLM Gateway 向け組み込み型 Web Components 管理コンソール

[English](README.md) | **日本語**

[![CI](https://github.com/kanmon-hq/kura-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/kanmon-hq/kura-ui/actions/workflows/ci.yml)
[![Web Components](https://img.shields.io/badge/Web%20Components-Custom%20Elements-29ABE2.svg)](https://developer.mozilla.org/en-US/docs/Web/API/Web_components)
[![Vue 3](https://img.shields.io/badge/Vue-3.5+-4FC08D.svg?logo=vue.js&logoColor=white)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-MPL--2.0-blue.svg)](LICENSE)

**`@kanmon-hq/kura-ui`** は、Pure Go 製マルチテナント LLM Gateway **[Kura](https://github.com/kanmon-hq/kura)** 向けの **組み込み型・Shadow DOM 隔離 Web Components 管理コンソール**（`<kura-console>`）および TypeScript クライアント（`KuraApiClient`）です。  
React / Next.js / Vue 3 / Vanilla HTML の管理画面へ単一のカスタム要素として組み込め、トークン消費量・USD コストのリアルタイム可視化、2段階（サービス親枠・テナント子枠）の月次予算統制、バッチジョブ実行、アプリ内通知フィードを提供します。

---

## インストール

プロジェクト直下の `.npmrc` に `@kanmon-hq` レジストリを設定してインストールします：

```ini
@kanmon-hq:registry=https://npm.pkg.github.com
```

```bash
npm install @kanmon-hq/kura-ui
```

---

## 使い方

> [!IMPORTANT]
> 本番環境では `ADMIN_API_KEY` をブラウザバンドルへ直接埋め込まず、認証済み BFF / リバースプロキシ（例: `api-base-url="/api/kura"`）経由でサーバー側から `Authorization: Bearer <ADMIN_API_KEY>` または `X-Admin-Secret` を注入してください。

### Vue 3

```vue
<script setup lang="ts">
import '@kanmon-hq/kura-ui'

const tenants = [
  { id: 'tenant-corp-a', name: '企業 A' },
  { id: 'tenant-corp-b', name: '企業 B' }
]
</script>

<template>
  <kura-console
    api-base-url=""
    service-id="itcp-service"
    :tenants-json="tenants"
  />
</template>
```

### React / Next.js

```tsx
import { useEffect } from 'react'

export function KuraAdminPage() {
  useEffect(() => {
    import('@kanmon-hq/kura-ui')
  }, [])

  return (
    <kura-console
      api-base-url={process.env.NEXT_PUBLIC_KURA_API_URL ?? ''}
      service-id="itcp-service"
      embedded
    />
  )
}
```

### Programmatic API クライアント (`KuraApiClient`)

```ts
import { KuraApiClient } from '@kanmon-hq/kura-ui'

const client = new KuraApiClient({
  baseUrl: 'http://localhost:8080',
  adminToken: process.env.KURA_ADMIN_TOKEN,
})

const services = await client.listServices()
const report = await client.fetchServiceReport('billing-app', '2026-12')
```

すべての管理 API 呼び出しは統一された `/v1/admin/*` エンドポイントを対象とし、`adminToken` 設定時は `Authorization: Bearer` および `X-Admin-Secret` ヘッダーで認証します。

---

## `<kura-console>` 属性 / Props

| HTML 属性 | JS プロパティ | 型 | デフォルト | 説明 |
| :--- | :--- | :--- | :--- | :--- |
| `api-base-url` | `apiBaseUrl` | `string` | `""` | Kura API ベース URL（空文字 = 同一オリジン / リバースプロキシ） |
| `admin-token` | `adminToken` | `string` | `""` | Kura `ADMIN_API_KEY`（`Authorization: Bearer` & `X-Admin-Secret` で送信） |
| `service-id` | `serviceId` | `string` | `"itcp-service"` | 初期選択サービス ID |
| `services` | `services` | `string[] \| string` | `["itcp-service", "crm-service", "search-service"]` | 初期サービス ID 一覧 |
| `tenants-json` | `tenantsJson` | `string \| TenantOption[]` | `[]` | テナント表示名マッピング（`[{ id, name, plan_id? }]`） |
| `embedded` | `embedded` | `boolean` | `false` | 埋め込み時のコンパクトレイアウト |
| `title` | `title` | `string` | `"LLM Gateway (Kura) 運用コンソール"` | コンソールヘッダータイトル |

---

## 開発・テスト

```bash
cp .env.example .env
npm install
npm run dev       # http://localhost:5173 (/v1, /livez, /readyz -> http://localhost:8080)
npm test          # Vitest ユニットテスト
npm run build     # 型チェック & ESM/UMD/.d.ts ビルド
```

---

## ドキュメント & 関連リポジトリ

- [AGENTS.md](AGENTS.md) — AI コーディングエージェント向け技術リファレンス
- [llms.txt](llms.txt) — LLM 向けプロジェクトインデックス
- [CONTRIBUTING.md](CONTRIBUTING.md) / [CONTRIBUTING.ja.md](CONTRIBUTING.ja.md) — コントリビューションガイド
- [Kura 本体リポジトリ](https://github.com/kanmon-hq/kura) — Pure Go マルチテナント LLM Gateway
- [SECURITY.md](SECURITY.md) — セキュリティポリシー

---

## ライセンス

[Mozilla Public License 2.0 (MPL-2.0)](LICENSE)
