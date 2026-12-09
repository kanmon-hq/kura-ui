/**
 * 環境変数およびグローバル設定の安全な取得ユーティリティ
 */

// グローバル window 型定義の拡張
declare global {
  interface Window {
    __KURA_CONFIG__?: {
      apiBaseUrl?: string
      adminKey?: string
      serviceId?: string
      tenantsJson?: string
    }
  }
}

/**
 * デフォルトの API Base URL を取得する
 * 解決優先順位:
 * 1. import.meta.env.VITE_KURA_API_BASE_URL
 * 2. window.__KURA_CONFIG__.apiBaseUrl
 * 3. '' (空文字: 同一ホスト / リバースプロキシ経由)
 */
export function getDefaultApiBaseUrl(): string {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_KURA_API_BASE_URL) {
    return import.meta.env.VITE_KURA_API_BASE_URL
  }
  if (typeof window !== 'undefined' && window.__KURA_CONFIG__?.apiBaseUrl) {
    return window.__KURA_CONFIG__.apiBaseUrl
  }
  return ''
}

/**
 * デフォルトの管理者 API キーを取得する
 * 解決優先順位:
 * 1. import.meta.env.VITE_KURA_ADMIN_TOKEN
 * 2. window.__KURA_CONFIG__.adminKey
 * 3. ''
 */
export function getDefaultAdminKey(): string {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_KURA_ADMIN_TOKEN) {
    return import.meta.env.VITE_KURA_ADMIN_TOKEN
  }
  if (typeof window !== 'undefined' && window.__KURA_CONFIG__?.adminKey) {
    return window.__KURA_CONFIG__.adminKey
  }
  return ''
}

/**
 * デフォルトのサービス ID を取得する
 */
export function getDefaultServiceId(): string {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_KURA_SERVICE_ID) {
    return import.meta.env.VITE_KURA_SERVICE_ID
  }
  if (typeof window !== 'undefined' && window.__KURA_CONFIG__?.serviceId) {
    return window.__KURA_CONFIG__.serviceId
  }
  return 'itcp-service'
}

/**
 * デフォルトの登録サービス一覧を取得する
 * 解決優先順位:
 * 1. import.meta.env.VITE_KURA_SERVICES (カンマ区切り)
 * 2. window.__KURA_CONFIG__.services (配列またはカンマ区切り)
 * 3. [getDefaultServiceId()]
 */
export function getDefaultServicesList(): string[] {
  let list: string[] = []
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_KURA_SERVICES) {
    list = import.meta.env.VITE_KURA_SERVICES.split(',').map((s) => s.trim()).filter(Boolean)
  } else if (typeof window !== 'undefined' && (window.__KURA_CONFIG__ as any)?.services) {
    const raw = (window.__KURA_CONFIG__ as any).services
    if (Array.isArray(raw)) {
      list = raw.map((s: any) => String(s).trim()).filter(Boolean)
    } else if (typeof raw === 'string') {
      list = raw.split(',').map((s: string) => s.trim()).filter(Boolean)
    }
  }

  if (list.length === 0) {
    const def = getDefaultServiceId()
    list = [def || 'itcp-service']
  }
  return Array.from(new Set(list))
}
