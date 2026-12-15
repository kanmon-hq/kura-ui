import { resolveKanmonWindowConfig } from '@kanmon-hq/kanmon-ui'

declare global {
  interface Window {
    __KURA_CONFIG__?: {
      apiBaseUrl?: string
      adminToken?: string
      serviceId?: string
      services?: string[] | string
      tenantsJson?: string
    }
  }
}

function getConfig() {
  return resolveKanmonWindowConfig('__KURA_CONFIG__', {
    apiBaseUrl: typeof import.meta !== 'undefined' ? import.meta.env?.VITE_KURA_API_BASE_URL : undefined,
    adminToken: typeof import.meta !== 'undefined' ? import.meta.env?.VITE_KURA_ADMIN_TOKEN : undefined,
    serviceId: typeof import.meta !== 'undefined' ? import.meta.env?.VITE_KURA_SERVICE_ID : undefined
  })
}

export const getDefaultApiBaseUrl = () => getConfig().apiBaseUrl
export const getDefaultAdminToken = () => getConfig().adminToken
export const getDefaultServiceId = () => getConfig().serviceId || 'itcp-service'

export function getDefaultServicesList(): string[] {
  const envRaw = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_KURA_SERVICES : undefined
  const winRaw = typeof window !== 'undefined' ? window.__KURA_CONFIG__?.services : undefined
  const raw = envRaw ?? winRaw
  const list = Array.isArray(raw)
    ? raw.map((s) => String(s).trim()).filter(Boolean)
    : typeof raw === 'string'
      ? raw.split(',').map((s) => s.trim()).filter(Boolean)
      : []

  return Array.from(new Set(list.length > 0 ? list : [getDefaultServiceId()]))
}
