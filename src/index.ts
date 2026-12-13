import { createKanmonElement } from '@kanmon-hq/kanmon-ui'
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

const { Element: KuraConsoleElement, register: registerKuraUI } = createKanmonElement(KuraConsoleSFC, {
  defaultTagName: 'kura-console',
  styleAttr: 'data-kura-ui-properties'
})

export {
  KuraConsoleElement,
  registerKuraUI,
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
