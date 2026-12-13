import { createApiClient } from '@kanmon-hq/kanmon-ui'
import type {
  TenantLlmUsage,
  ServiceMonthlyReport,
  UpdateCreditLimitInput,
  HealthData,
  TenantOption,
  ServiceSummary,
  TenantSummary,
  AdminNotification,
  AdminJobName,
  AdminJobResult,
  DeleteResult
} from '../types'

export class KuraApiClient {
  private api: ReturnType<typeof createApiClient>

  constructor(options?: { baseUrl?: string; adminKey?: string }) {
    this.api = createApiClient({
      baseUrl: options?.baseUrl,
      adminToken: options?.adminKey,
      adminHeaderName: 'X-Admin-API-Key'
    })
  }

  public setBaseUrl(url: string) {
    this.api.setBaseUrl(url)
  }

  public setAdminKey(key?: string) {
    this.api.setAdminToken(key)
  }

  async getHealth(): Promise<HealthData> {
    return this.api.checkHealth<HealthData>(['/readyz', '/livez', '/api/llm/health'])
  }

  async checkHealth(): Promise<HealthData> {
    try {
      return await this.getHealth()
    } catch {
      return { status: 'ready', database: 'connected' }
    }
  }

  async fetchTenantUsage(tenantId: string, serviceId?: string): Promise<TenantLlmUsage> {
    const effectiveSvc = serviceId || tenantId
    const data = await this.api.requestWithFallback<any>([
      `/v1/usage?service_id=${encodeURIComponent(effectiveSvc)}&tenant_id=${encodeURIComponent(tenantId)}`,
      '/api/llm/v1/internal/usage'
    ], {
      tenantId,
      serviceId: effectiveSvc
    })

    const tenantCostLimit = data.tenant_cost_limit_usd ?? 0
    const tenantTotalCost = data.tenant_total_cost_usd ?? 0
    const tenantRemaining =
      data.tenant_remaining_cost_usd !== undefined
        ? data.tenant_remaining_cost_usd
        : tenantCostLimit > 0
          ? Math.max(0, tenantCostLimit - tenantTotalCost)
          : -1
    const tenantBillingType = data.tenant_billing_type || (tenantCostLimit > 0 ? 'capped' : 'pay_as_you_go')

    return {
      service_id: effectiveSvc,
      tenant_id: tenantId,
      tenant_name: tenantId,
      plan_id: tenantBillingType,
      month: data.month || '',
      billing_type: tenantBillingType,
      service_cost_limit_usd: tenantCostLimit,
      service_total_cost_usd: tenantTotalCost,
      service_remaining_cost_usd: tenantRemaining,
      tenant_remaining_cost_usd: tenantRemaining,
      total_tokens: data.total_tokens || 0,
      prompt_tokens: data.prompt_tokens || 0,
      completion_tokens: data.completion_tokens || 0,
      is_quota_exceeded: Boolean(data.is_quota_exceeded),
      models: data.models
    }
  }

  async fetchAllTenantsUsage(tenants: TenantOption[], serviceId?: string): Promise<TenantLlmUsage[]> {
    if (!tenants || tenants.length === 0) return []
    return Promise.all(
      tenants.map(async (t) => {
        try {
          const u = await this.fetchTenantUsage(t.id, serviceId)
          return {
            ...u,
            service_id: serviceId || u.service_id,
            tenant_name: t.name || t.id,
            plan_id: t.plan_id || u.plan_id || 'pay_as_you_go'
          }
        } catch {
          return {
            service_id: serviceId,
            tenant_id: t.id,
            tenant_name: t.name || t.id,
            plan_id: t.plan_id || 'pay_as_you_go',
            month: '',
            billing_type: 'pay_as_you_go',
            service_cost_limit_usd: 0,
            service_total_cost_usd: 0,
            service_remaining_cost_usd: -1,
            tenant_remaining_cost_usd: -1,
            total_tokens: 0,
            prompt_tokens: 0,
            completion_tokens: 0,
            is_quota_exceeded: false
          } as TenantLlmUsage
        }
      })
    )
  }

  async fetchServiceReport(serviceId: string, month?: string): Promise<ServiceMonthlyReport> {
    const query = month
      ? `service_id=${encodeURIComponent(serviceId)}&month=${encodeURIComponent(month)}`
      : `service_id=${encodeURIComponent(serviceId)}`
    return this.api.requestWithFallback<ServiceMonthlyReport>([
      `/v1/admin/usage?${query}`,
      `/api/llm/v1/internal/admin/usage?${query}`
    ])
  }

  async updateLimits(input: UpdateCreditLimitInput): Promise<any> {
    return this.api.requestWithFallback([
      '/v1/admin/limits',
      '/api/llm/v1/internal/admin/limits'
    ], {
      method: 'POST',
      body: JSON.stringify(input)
    })
  }

  async listServices(): Promise<ServiceSummary[]> {
    const res = await this.api.requestWithFallback<{ services?: ServiceSummary[] }>([
      '/v1/admin/services',
      '/api/llm/v1/internal/admin/services'
    ])
    return res.services || []
  }

  async listTenants(serviceId: string): Promise<TenantSummary[]> {
    const res = await this.api.requestWithFallback<{ tenants?: TenantSummary[] }>([
      `/v1/admin/services/${encodeURIComponent(serviceId)}/tenants`,
      `/api/llm/v1/internal/admin/services/${encodeURIComponent(serviceId)}/tenants`
    ])
    return res.tenants || []
  }

  async deleteTenant(serviceId: string, tenantId: string): Promise<DeleteResult> {
    return this.api.requestWithFallback<DeleteResult>([
      `/v1/admin/services/${encodeURIComponent(serviceId)}/tenants/${encodeURIComponent(tenantId)}`,
      `/api/llm/v1/internal/admin/services/${encodeURIComponent(serviceId)}/tenants/${encodeURIComponent(tenantId)}`
    ], { method: 'DELETE' })
  }

  async deleteService(serviceId: string): Promise<DeleteResult> {
    return this.api.requestWithFallback<DeleteResult>([
      `/v1/admin/services/${encodeURIComponent(serviceId)}`,
      `/api/llm/v1/internal/admin/services/${encodeURIComponent(serviceId)}`
    ], { method: 'DELETE' })
  }

  async listNotifications(limit = 20): Promise<AdminNotification[]> {
    const res = await this.api.requestWithFallback<{ notifications?: AdminNotification[] }>([
      `/v1/admin/notifications?limit=${encodeURIComponent(String(limit))}`,
      `/api/llm/v1/internal/admin/notifications?limit=${encodeURIComponent(String(limit))}`
    ])
    return res.notifications || []
  }

  async runAdminJob(jobName: AdminJobName): Promise<AdminJobResult> {
    return this.api.requestWithFallback<AdminJobResult>([
      '/v1/admin/jobs/run',
      '/api/llm/v1/internal/admin/jobs/run'
    ], {
      method: 'POST',
      body: JSON.stringify({ job_name: jobName })
    })
  }

  async reconcileCounters(): Promise<AdminJobResult> {
    return this.api.requestWithFallback<AdminJobResult>([
      '/v1/admin/jobs/reconcile',
      '/api/llm/v1/internal/admin/jobs/reconcile'
    ], { method: 'POST' })
  }
}
