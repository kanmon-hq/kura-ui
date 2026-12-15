import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { KuraApiClient } from './client'

function mockFetchResponse(body: unknown, status = 200) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    json: async () => body
  })
}

describe('KuraApiClient', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('fetchTenantUsage uses tenant-scoped fields without falling back to service limits/billing', async () => {
    const fetchMock = mockFetchResponse({
      service_id: 'svc-a',
      tenant_id: 'tenant-payg',
      month: '2026-12',
      billing_type: 'capped',
      service_cost_limit_usd: 100,
      service_total_cost_usd: 40,
      service_remaining_cost_usd: 60,
      tenant_cost_limit_usd: 0,
      tenant_total_cost_usd: 1.25,
      tenant_remaining_cost_usd: -1,
      tenant_billing_type: 'pay_as_you_go',
      total_tokens: 27,
      prompt_tokens: 15,
      completion_tokens: 12,
      models: {
        'gpt-5.4-mini': { prompt_tokens: 15, completion_tokens: 12, total_tokens: 27, cost: 0.0001 }
      },
      is_quota_exceeded: false
    })
    globalThis.fetch = fetchMock as any

    const client = new KuraApiClient({ baseUrl: 'http://localhost:8080', adminToken: 'adm-key' })
    const usage = await client.fetchTenantUsage('tenant-payg', 'svc-a')

    expect(usage.billing_type).toBe('pay_as_you_go')
    expect(usage.service_cost_limit_usd).toBe(0)
    expect(usage.service_total_cost_usd).toBe(1.25)
    expect(usage.total_tokens).toBe(27)
    expect(usage.models?.['gpt-5.4-mini']?.total_tokens).toBe(27)
  })

  it('fetchServiceReport appends month query parameter when specified', async () => {
    const fetchMock = mockFetchResponse({
      service_id: 'svc-a',
      month: '2026-11',
      total_tokens: 100,
      total_cost_usd: 0.5,
      cost_limit: 100,
      billing_type: 'capped'
    })
    globalThis.fetch = fetchMock as any

    const client = new KuraApiClient({ baseUrl: 'http://localhost:8080', adminToken: 'adm-key' })
    const report = await client.fetchServiceReport('svc-a', '2026-11')

    expect(report.month).toBe('2026-11')
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/v1/admin/usage?service_id=svc-a&month=2026-11',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer adm-key',
          'X-Admin-Secret': 'adm-key'
        })
      })
    )
  })

  it('deleteTenant and deleteService issue DELETE requests to admin endpoints', async () => {
    const fetchMock = mockFetchResponse({ status: 'ok', message: 'deleted', service_id: 'svc-a', tenant_id: 't-1' })
    globalThis.fetch = fetchMock as any

    const client = new KuraApiClient({ baseUrl: 'http://localhost:8080', adminToken: 'adm-key' })
    await client.deleteTenant('svc-a', 't-1')
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/v1/admin/services/svc-a/tenants/t-1',
      expect.objectContaining({ method: 'DELETE' })
    )

    await client.deleteService('svc-a')
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/v1/admin/services/svc-a',
      expect.objectContaining({ method: 'DELETE' })
    )
  })

  it('listNotifications handles null/empty notifications gracefully', async () => {
    globalThis.fetch = mockFetchResponse({ notifications: null }) as any
    const client = new KuraApiClient({ baseUrl: 'http://localhost:8080', adminToken: 'adm-key' })
    const list = await client.listNotifications(50)
    expect(list).toEqual([])
  })

  it('runAdminJob and reconcileCounters send POST requests', async () => {
    const fetchMock = mockFetchResponse({ status: 'ok', message: 'done' })
    globalThis.fetch = fetchMock as any

    const client = new KuraApiClient({ baseUrl: 'http://localhost:8080', adminToken: 'adm-key' })
    await client.runAdminJob('monthly_report')
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/v1/admin/jobs/run',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ job_name: 'monthly_report' })
      })
    )

    await client.reconcileCounters()
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/v1/admin/jobs/reconcile',
      expect.objectContaining({ method: 'POST' })
    )
  })
})
