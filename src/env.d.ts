/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_KURA_API_BASE_URL?: string
  readonly VITE_KURA_ADMIN_TOKEN?: string
  readonly VITE_KURA_SERVICE_ID?: string
  readonly VITE_KURA_SERVICES?: string
  readonly VITE_KURA_TENANTS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
