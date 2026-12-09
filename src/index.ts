import { defineCustomElement } from 'vue'
import KuraConsoleSFC from './components/KuraConsole.ce.vue'
import { KuraApiClient } from './api/client'
import type {
  TenantLlmUsage,
  ServiceMonthlyReport,
  ServiceReportModel,
  ModelUsage,
  HealthData,
  TenantOption,
  UpdateCreditLimitInput,
  ServiceSummary,
  TenantSummary,
  AdminNotification,
  AdminJobName,
  AdminJobResult,
  DeleteResult
} from './types'

// Custom Element の定義
export const KuraConsoleElement = defineCustomElement(KuraConsoleSFC)

const KURA_PROPERTIES_STYLE_ATTR = 'data-kura-ui-properties'

function injectShadowDomProperties() {
  if (typeof document === 'undefined' || document.head.querySelector(`style[${KURA_PROPERTIES_STYLE_ATTR}]`)) {
    return
  }
  const styles = (KuraConsoleSFC as { styles?: string[] }).styles
  if (!Array.isArray(styles) || styles.length === 0) return

  const rules: string[] = []
  const propertyRegex = /@property\s+--[^{]+\{[^}]+\}/g
  for (const css of styles) {
    const matches = css.match(propertyRegex)
    if (matches) {
      rules.push(...matches)
    }
  }
  if (rules.length === 0) return

  const styleEl = document.createElement('style')
  styleEl.setAttribute(KURA_PROPERTIES_STYLE_ATTR, '')
  styleEl.textContent = rules.join('\n')
  document.head.appendChild(styleEl)
}

/**
 * Web Components を登録する関数
 * @param tagName カスタムタグ名 (デフォルト: 'kura-console')
 */
export function registerKuraUI(tagName = 'kura-console') {
  if (typeof window !== 'undefined') {
    injectShadowDomProperties()
    if (!customElements.get(tagName)) {
      customElements.define(tagName, KuraConsoleElement)
    }
  }
}

// 自動登録
if (typeof window !== 'undefined') {
  registerKuraUI()
}

export {
  KuraConsoleSFC,
  KuraApiClient
}

export type {
  TenantLlmUsage,
  ServiceMonthlyReport,
  ServiceReportModel,
  ModelUsage,
  HealthData,
  TenantOption,
  UpdateCreditLimitInput,
  ServiceSummary,
  TenantSummary,
  AdminNotification,
  AdminJobName,
  AdminJobResult,
  DeleteResult
}

export default registerKuraUI
