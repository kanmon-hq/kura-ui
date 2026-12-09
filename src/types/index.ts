export interface TenantOption {
  id: string
  name: string
  status?: string
  plan_id?: string
}

export interface TenantLlmUsage {
  service_id?: string
  tenant_id: string
  tenant_name: string
  plan_id: string
  month: string
  billing_type: string
  service_cost_limit_usd: number
  service_total_cost_usd: number
  service_remaining_cost_usd: number
  tenant_remaining_cost_usd: number
  total_tokens: number
  prompt_tokens: number
  completion_tokens: number
  is_quota_exceeded: boolean
  is_service_level?: boolean
  models?: Record<string, any>
}

export interface ServiceMonthlyReport {
  service_id: string
  month: string
  total_tokens: number
  total_cost_usd: number
  cost_limit: number
  billing_type: string
  models?: Record<string, any>
  tenants?: Record<string, any>
}

export interface HealthData {
  status?: string
  database?: string
}

export interface UpdateCreditLimitInput {
  service_id: string
  tenant_id?: string
  cost_limit: number
  billing_type: string
}

export interface ServiceSummary {
  service_id: string
  billing_type: string
  cost_limit: number
  updated_at?: string
}

export interface TenantSummary {
  service_id: string
  tenant_id: string
  billing_type: string
  cost_limit: number
  updated_at?: string
}
