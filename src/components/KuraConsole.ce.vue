<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import {
  Cpu,
  RefreshCw,
  Search,
  Sliders,
  DollarSign,
  Users,
  PieChart,
  CheckCircle2,
  AlertTriangle,
  Settings,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  Zap,
  Globe,
  Database,
  Lock,
  Layers,
  Sparkles,
  Server,
  Plus,
  Trash2,
  Bell,
  Play
} from '@lucide/vue'
import { KuraApiClient } from '../api/client'
import {
  getDefaultApiBaseUrl,
  getDefaultAdminKey,
  getDefaultServiceId,
  getDefaultServicesList
} from '../config'
import type {
  TenantLlmUsage,
  ServiceMonthlyReport,
  HealthData,
  TenantOption,
  TenantSummary,
  AdminNotification,
  AdminJobName,
  ModelUsage
} from '../types'

const props = withDefaults(
  defineProps<{
    apiBaseUrl?: string
    adminKey?: string
    serviceId?: string
    services?: string[] | string
    tenantsJson?: string | TenantOption[]
    embedded?: boolean
    heading?: string
  }>(),
  {
    apiBaseUrl: '',
    adminKey: '',
    serviceId: 'itcp-service',
    services: () => ['itcp-service', 'crm-service', 'search-service'],
    tenantsJson: () => [],
    embedded: false,
    heading: 'LLM Gateway (Kura) 運用コンソール'
  }
)

// 初期値の解決関数 (localStorage > props > config/env)
function getInitialBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('kura_ui_api_base_url')
    if (saved !== null) return saved
  }
  return props.apiBaseUrl || getDefaultApiBaseUrl()
}

function getInitialAdminKey(): string {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('kura_ui_admin_key')
    if (saved !== null) return saved
  }
  return props.adminKey || getDefaultAdminKey()
}

function getInitialServicesList(): string[] {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('kura_ui_services_list')
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      } catch {}
    }
  }
  if (props.services) {
    if (Array.isArray(props.services) && props.services.length > 0) {
      return props.services.map((s) => String(s).trim()).filter(Boolean)
    }
    if (typeof props.services === 'string' && props.services.trim()) {
      return props.services.split(',').map((s) => s.trim()).filter(Boolean)
    }
  }
  const defaultList = getDefaultServicesList()
  if (props.serviceId && !defaultList.includes(props.serviceId)) {
    return [props.serviceId, ...defaultList]
  }
  return defaultList
}

function getInitialServiceId(servicesList: string[]): string {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('kura_ui_service_id')
    if (saved && servicesList.includes(saved)) return saved
  }
  if (props.serviceId && servicesList.includes(props.serviceId)) {
    return props.serviceId
  }
  return servicesList[0] || getDefaultServiceId()
}

// 登録サービス一覧 & 現在選択中のサービス ID
const currentServicesList = ref<string[]>(getInitialServicesList())
const currentServiceId = ref<string>(getInitialServiceId(currentServicesList.value))
const selectedServiceId = ref<string>(currentServiceId.value)

// 接続 URL & 管理者キー (UI から動的変更可能)
const currentApiBaseUrl = ref<string>(getInitialBaseUrl())
const currentAdminKey = ref<string>(getInitialAdminKey())
const defaultEnvBaseUrl = getDefaultApiBaseUrl()

// API クライアント初期化
const client = new KuraApiClient({
  baseUrl: currentApiBaseUrl.value,
  adminKey: currentAdminKey.value
})

watch(() => props.apiBaseUrl, (url) => {
  if (typeof window !== 'undefined' && localStorage.getItem('kura_ui_api_base_url') === null) {
    currentApiBaseUrl.value = url || getDefaultApiBaseUrl()
    client.setBaseUrl(currentApiBaseUrl.value)
  }
})
watch(() => props.adminKey, (key) => {
  if (typeof window !== 'undefined' && localStorage.getItem('kura_ui_admin_key') === null) {
    currentAdminKey.value = key || getDefaultAdminKey()
    client.setAdminKey(currentAdminKey.value)
  }
})
watch(() => props.serviceId, (svc) => {
  if (typeof window !== 'undefined' && localStorage.getItem('kura_ui_service_id') === null) {
    if (svc && !currentServicesList.value.includes(svc)) {
      currentServicesList.value.unshift(svc)
    }
    currentServiceId.value = svc || currentServicesList.value[0] || getDefaultServiceId()
    selectedServiceId.value = currentServiceId.value
  }
})

// サービス切り替え
function selectService(serviceId: string) {
  if (!serviceId) return
  currentServiceId.value = serviceId
  selectedServiceId.value = serviceId
  serviceFilter.value = serviceId
  if (typeof window !== 'undefined') {
    localStorage.setItem('kura_ui_service_id', serviceId)
  }
  showAlert(`表示対象サービスを「${serviceId}」に切り替えました。`, 'success')
  fetchAllData()
}

// 設定モーダル状態管理 (API Base URL & Admin API Key)
const showSettingsModal = ref(false)
const settingsForm = ref({
  apiBaseUrl: '',
  adminKey: ''
})
const isTesting = ref(false)
const testResult = ref<{ success: boolean; message: string; latencyMs?: number } | null>(null)

function openSettingsModal() {
  settingsForm.value = {
    apiBaseUrl: currentApiBaseUrl.value,
    adminKey: currentAdminKey.value
  }
  testResult.value = null
  showSettingsModal.value = true
}

async function testConnection() {
  isTesting.value = true
  testResult.value = null
  const tempClient = new KuraApiClient({
    baseUrl: settingsForm.value.apiBaseUrl.trim(),
    adminKey: settingsForm.value.adminKey.trim()
  })
  const start = performance.now()
  try {
    const health = await tempClient.getHealth()
    const latency = Math.round(performance.now() - start)
    testResult.value = {
      success: true,
      message: `接続成功 (Status: ${health.status}, DB: ${health.database || 'ok'})`,
      latencyMs: latency
    }
  } catch (err: any) {
    testResult.value = {
      success: false,
      message: err.message || '接続に失敗しました'
    }
  } finally {
    isTesting.value = false
  }
}

function saveSettings() {
  currentApiBaseUrl.value = settingsForm.value.apiBaseUrl.trim()
  currentAdminKey.value = settingsForm.value.adminKey.trim()

  if (typeof window !== 'undefined') {
    localStorage.setItem('kura_ui_api_base_url', currentApiBaseUrl.value)
    localStorage.setItem('kura_ui_admin_key', currentAdminKey.value)
  }

  client.setBaseUrl(currentApiBaseUrl.value)
  client.setAdminKey(currentAdminKey.value)
  showSettingsModal.value = false
  showAlert('接続先エンドポイント設定を更新しました。データを再同期します。', 'success')
  fetchAllData()
}

function resetSettings() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('kura_ui_api_base_url')
    localStorage.removeItem('kura_ui_admin_key')
  }

  currentApiBaseUrl.value = props.apiBaseUrl || getDefaultApiBaseUrl()
  currentAdminKey.value = props.adminKey || getDefaultAdminKey()

  client.setBaseUrl(currentApiBaseUrl.value)
  client.setAdminKey(currentAdminKey.value)
  showSettingsModal.value = false
  showAlert('設定を初期値に戻しました。', 'success')
  fetchAllData()
}

// テナントリストパース
const parsedTenants = computed<TenantOption[]>(() => {
  if (Array.isArray(props.tenantsJson)) {
    return props.tenantsJson
  }
  if (typeof props.tenantsJson === 'string' && props.tenantsJson.trim()) {
    try {
      return JSON.parse(props.tenantsJson)
    } catch {
      return []
    }
  }
  return []
})

// 状態管理
const tenantUsages = ref<TenantLlmUsage[]>([])
const selectedTenant = ref<TenantLlmUsage | null>(null)
const healthStatus = ref<HealthData>({ status: 'ready', database: 'connected' })
const isLoading = ref(false)
const alertMessage = ref('')
const alertType = ref<'success' | 'error'>('success')

const activeTab = ref<'usage' | 'operations' | 'system'>('usage')
const serviceReportsMap = ref<Record<string, ServiceMonthlyReport>>({})

// 課金タイプ正規化・表示ヘルパー
function normalizeBillingType(type?: string): 'capped' | 'pay_as_you_go' {
  return type === 'capped' ? 'capped' : 'pay_as_you_go'
}

function formatBillingTypeLabel(type?: string): string {
  return type === 'capped' ? 'Capped' : 'Pay As You Go'
}

// モデル別消費内訳の正規化・ソートヘルパー
interface NormalizedModelBreakdownItem {
  name: string
  tokens: number
  costUsd: number
  promptTokens?: number
  completionTokens?: number
}

function getModelBreakdown(models?: Record<string, ModelUsage>): NormalizedModelBreakdownItem[] {
  if (!models) return []
  return Object.entries(models)
    .map(([name, val]) => ({
      name,
      tokens: val?.tokens ?? val?.total_tokens ?? 0,
      costUsd: val?.cost_usd ?? val?.cost ?? 0,
      promptTokens: val?.prompt_tokens,
      completionTokens: val?.completion_tokens
    }))
    .filter((item) => item.tokens > 0 || item.costUsd > 0)
    .sort((a, b) => (b.costUsd !== a.costUsd ? b.costUsd - a.costUsd : b.tokens - a.tokens))
}

function formatDateTime(iso?: string): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('ja-JP')
}

// 物理削除確認モーダル状態管理
const showDeleteModal = ref(false)
const deleteTarget = ref<TenantLlmUsage | null>(null)
const isDeleting = ref(false)

function openDeleteModal(item: TenantLlmUsage) {
  deleteTarget.value = item
  showDeleteModal.value = true
}

async function confirmDelete() {
  const target = deleteTarget.value
  if (!target) return

  const svc = target.service_id || ''
  if (!svc) {
    showAlert('削除対象のサービスIDが不明です。', 'error')
    return
  }

  isDeleting.value = true
  try {
    if (target.is_service_level) {
      await client.deleteService(svc)
      currentServicesList.value = currentServicesList.value.filter((s) => s !== svc)
      if (typeof window !== 'undefined') {
        localStorage.setItem('kura_ui_services_list', JSON.stringify(currentServicesList.value))
      }
      if (serviceFilter.value === svc) {
        serviceFilter.value = 'all'
      }
      showAlert(`サービス「${svc}」および配下テナントの全データを物理削除しました。`, 'success')
    } else {
      await client.deleteTenant(svc, target.tenant_id)
      showAlert(`テナント「${target.tenant_id}」（サービス: ${svc}）の全データを物理削除しました。`, 'success')
    }
    showDeleteModal.value = false
    deleteTarget.value = null
    if (expandedRowKey.value === getRowKey(target)) {
      expandedRowKey.value = null
    }
    await fetchAllData()
  } catch (err: any) {
    showAlert(`削除に失敗しました: ${err.message}`, 'error')
  } finally {
    isDeleting.value = false
  }
}

// アプリ内通知 & バッチジョブ手動実行状態管理
const notifications = ref<AdminNotification[]>([])
const notificationLimit = ref(20)
const isLoadingNotifications = ref(false)
const runningJob = ref<AdminJobName | null>(null)

const alertNotificationsCount = computed(() =>
  notifications.value.filter((n) => n.is_alert || n.type === 'alert').length
)

async function fetchNotifications() {
  isLoadingNotifications.value = true
  try {
    notifications.value = await client.listNotifications(notificationLimit.value)
  } catch (err: any) {
    showAlert(`通知一覧の取得に失敗しました: ${err.message}`, 'error')
  } finally {
    isLoadingNotifications.value = false
  }
}

const adminJobLabels: Record<AdminJobName, string> = {
  reconcile: 'カウンタ即時補正',
  quota_alerts: '予算アラート判定',
  monthly_report: '月次レポート生成'
}

async function triggerAdminJob(jobName: AdminJobName) {
  if (runningJob.value) return
  runningJob.value = jobName
  try {
    const res = jobName === 'reconcile'
      ? await client.reconcileCounters()
      : await client.runAdminJob(jobName)
    showAlert(`${adminJobLabels[jobName]}が完了しました: ${res.message || res.status}`, 'success')
    await Promise.all([
      client.listNotifications(notificationLimit.value).then((list) => {
        notifications.value = list
      }).catch(() => {}),
      fetchAllData()
    ])
  } catch (err: any) {
    showAlert(`${adminJobLabels[jobName]}に失敗しました: ${err.message}`, 'error')
  } finally {
    runningJob.value = null
  }
}

// フィルタ & ページネーション状態
function getRecentMonthsJST(count = 12): string[] {
  const now = new Date()
  const jstMs = now.getTime() + 9 * 60 * 60 * 1000
  const jstDate = new Date(jstMs)
  const baseYear = jstDate.getUTCFullYear()
  const baseMonth = jstDate.getUTCMonth() // 0-indexed
  const months: string[] = []
  for (let i = 0; i < count; i++) {
    const d = new Date(Date.UTC(baseYear, baseMonth - i, 1))
    const yyyy = d.getUTCFullYear()
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
    months.push(`${yyyy}-${mm}`)
  }
  return months
}

const monthOptions = getRecentMonthsJST(12)
const selectedMonth = ref<string>(monthOptions[0])
const serviceFilter = ref<string>('all')
const scopeFilter = ref<'all' | 'service' | 'tenant'>('all')
const currentPage = ref(1)
const pageSize = ref(10)
const pageSizeOptions = [10, 20, 50]

// 行展開状態 (アコーディオン)
const expandedRowKey = ref<string | null>(null)
function getRowKey(item: TenantLlmUsage): string {
  return item.is_service_level
    ? `${item.service_id || 'svc'}::__service__`
    : `${item.service_id || 'svc'}::${item.tenant_id}`
}
function toggleRow(key: string) {
  expandedRowKey.value = expandedRowKey.value === key ? null : key
}

// 統一クォータ・上限設定モーダル
const showQuotaModal = ref(false)
const quotaModalMode = ref<'edit_service' | 'edit_tenant' | 'create'>('create')
const newQuotaScope = ref<'service' | 'tenant'>('service')
const isCustomService = ref(false)
const quotaForm = ref({
  service_id: '',
  tenant_id: '',
  cost_limit: 0,
  billing_type: 'capped'
})

function openQuotaModal(item?: TenantLlmUsage) {
  if (item) {
    isCustomService.value = false
    if (item.is_service_level) {
      quotaModalMode.value = 'edit_service'
      quotaForm.value = {
        service_id: item.service_id || (currentServicesList.value[0] || 'itcp-service'),
        tenant_id: '',
        cost_limit: item.service_cost_limit_usd || 0,
        billing_type: normalizeBillingType(item.billing_type)
      }
    } else {
      quotaModalMode.value = 'edit_tenant'
      quotaForm.value = {
        service_id: item.service_id || (currentServicesList.value[0] || 'itcp-service'),
        tenant_id: item.tenant_id,
        cost_limit: item.service_cost_limit_usd || 0,
        billing_type: normalizeBillingType(item.billing_type)
      }
    }
  } else {
    isCustomService.value = false
    quotaModalMode.value = 'create'
    newQuotaScope.value = scopeFilter.value === 'tenant' ? 'tenant' : 'service'
    quotaForm.value = {
      service_id: serviceFilter.value !== 'all' ? serviceFilter.value : (currentServicesList.value[0] || 'itcp-service'),
      tenant_id: '',
      cost_limit: 500,
      billing_type: 'capped'
    }
  }
  showQuotaModal.value = true
}

async function submitUpdateQuota() {
  const svc = quotaForm.value.service_id.trim()
  if (!svc) {
    showAlert('サービスIDを指定してください。', 'error')
    return
  }

  let isServiceLevel = false
  let tenant = ''

  if (quotaModalMode.value === 'edit_service') {
    isServiceLevel = true
    tenant = ''
  } else if (quotaModalMode.value === 'edit_tenant') {
    isServiceLevel = false
    tenant = quotaForm.value.tenant_id.trim()
  } else {
    // 新規登録モード (create)
    if (newQuotaScope.value === 'service') {
      isServiceLevel = true
      tenant = ''
    } else {
      isServiceLevel = false
      tenant = quotaForm.value.tenant_id.trim()
      if (!tenant) {
        showAlert('個別枠を設定する場合はテナントIDを入力してください。', 'error')
        return
      }
    }
  }

  isLoading.value = true
  try {
    await client.updateLimits({
      service_id: svc,
      tenant_id: isServiceLevel ? undefined : tenant,
      cost_limit: Number(quotaForm.value.cost_limit),
      billing_type: quotaForm.value.billing_type
    })

    // 新規サービスIDなら登録サービス一覧に追加して永続化
    if (!currentServicesList.value.includes(svc)) {
      currentServicesList.value.push(svc)
      if (typeof window !== 'undefined') {
        localStorage.setItem('kura_ui_services_list', JSON.stringify(currentServicesList.value))
      }
    }

    if (isServiceLevel) {
      showAlert(`サービス「${svc}」の親枠クレジット上限を更新しました。`, 'success')
    } else {
      showAlert(`テナント「${tenant}」（サービス: ${svc}）の個別クレジット上限を更新しました。`, 'success')
    }
    showQuotaModal.value = false
    await fetchAllData()
  } catch (err: any) {
    showAlert(`上限更新に失敗しました: ${err.message}`, 'error')
  } finally {
    isLoading.value = false
  }
}

// 算出メトリクス (全社全サービス横断)
const activeTenantsCount = computed(() => {
  return tenantUsages.value.filter((t) => !t.is_service_level).length
})

const aggregateTotalTokens = computed(() =>
  tenantUsages.value
    .filter((item) => !item.is_service_level)
    .reduce((sum, item) => sum + (item.total_tokens || 0), 0)
)

const aggregateTotalCostUSD = computed(() =>
  tenantUsages.value
    .filter((item) => !item.is_service_level)
    .reduce((sum, item) => sum + (item.service_total_cost_usd || 0), 0)
)

const exceededTenantsCount = computed(() =>
  tenantUsages.value.filter((t) => t.is_quota_exceeded).length
)

// 全サービス親枠上限の合算
const totalServiceCostLimit = computed(() => {
  return Object.values(serviceReportsMap.value).reduce((sum, rep) => sum + (rep.cost_limit || 0), 0)
})

// 一覧フィルタ (サービスID、枠種別)
const filteredTenantUsages = computed(() => {
  let list = tenantUsages.value
  if (serviceFilter.value !== 'all') {
    list = list.filter((t) => t.service_id === serviceFilter.value)
  }
  if (scopeFilter.value === 'service') {
    list = list.filter((t) => t.is_service_level)
  } else if (scopeFilter.value === 'tenant') {
    list = list.filter((t) => !t.is_service_level)
  }
  return list
})

// ページネーション算出
const totalFilteredCount = computed(() => filteredTenantUsages.value.length)
const totalPages = computed(() => Math.max(1, Math.ceil(totalFilteredCount.value / pageSize.value)))
const startIndex = computed(() => (currentPage.value - 1) * pageSize.value)
const endIndex = computed(() => Math.min(startIndex.value + pageSize.value, totalFilteredCount.value))

const paginatedTenantUsages = computed(() => {
  return filteredTenantUsages.value.slice(startIndex.value, endIndex.value)
})

watch([serviceFilter, scopeFilter, pageSize], () => {
  currentPage.value = 1
})

function goToPage(page: number) {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
  }
}

function prevPage() {
  if (currentPage.value > 1) {
    currentPage.value--
  }
}

function nextPage() {
  if (currentPage.value < totalPages.value) {
    currentPage.value++
  }
}

function showAlert(msg: string, type: 'success' | 'error' = 'success') {
  alertMessage.value = msg
  alertType.value = type
  if (type === 'success') {
    setTimeout(() => {
      if (alertMessage.value === msg) alertMessage.value = ''
    }, 5000)
  }
}

// データ読み込み (サーバーから全サービス一覧 & 全テナント一覧を動的取得して完全同期)
async function fetchAllData() {
  isLoading.value = true
  try {
    healthStatus.value = await client.checkHealth()

    // 1. サーバーから登録済み全サービス一覧とアプリ内通知を並列取得
    const [serverServices, serverNotifications] = await Promise.all([
      client.listServices().catch(() => []),
      client.listNotifications(notificationLimit.value).catch(() => [])
    ])
    notifications.value = serverNotifications
    if (serverServices && serverServices.length > 0) {
      const serverSvcIds = serverServices.map((s) => s.service_id)
      for (const id of serverSvcIds) {
        if (!currentServicesList.value.includes(id)) {
          currentServicesList.value.push(id)
        }
      }
      if (typeof window !== 'undefined') {
        localStorage.setItem('kura_ui_services_list', JSON.stringify(currentServicesList.value))
      }
    }

    const allResults: TenantLlmUsage[] = []
    const reports: Record<string, ServiceMonthlyReport> = {}

    // 2. 各サービスについて親枠レポートと配下テナント一覧を動的取得
    await Promise.all(
      currentServicesList.value.map(async (svc) => {
        try {
          const [rep, registeredTenants] = await Promise.all([
            client.fetchServiceReport(svc, selectedMonth.value).catch(() => null),
            client.listTenants(svc).catch(() => [])
          ])

          if (rep) {
            reports[svc] = rep
          }

          // サービス全体親枠レコード
          const costLimit = rep?.cost_limit || 0
          const totalCost = rep?.total_cost_usd || 0
          const isExceeded = costLimit > 0 && totalCost >= costLimit
          allResults.push({
            service_id: svc,
            tenant_id: '',
            tenant_name: `${svc} (全体親枠)`,
            plan_id: 'service-root',
            month: rep?.month || '',
            billing_type: rep?.billing_type || 'capped',
            service_cost_limit_usd: costLimit,
            service_total_cost_usd: totalCost,
            service_remaining_cost_usd: Math.max(0, costLimit - totalCost),
            tenant_remaining_cost_usd: Math.max(0, costLimit - totalCost),
            total_tokens: rep?.total_tokens || 0,
            prompt_tokens: 0,
            completion_tokens: 0,
            is_quota_exceeded: isExceeded,
            is_service_level: true,
            models: rep?.models
          })

          // テナント一覧の統合: サーバー登録テナント + レポート内の実績テナント + props
          const tenantMap = new Map<string, string>()
          const registeredTenantMap = new Map<string, TenantSummary>()
          for (const t of registeredTenants) {
            tenantMap.set(t.tenant_id, t.tenant_id)
            registeredTenantMap.set(t.tenant_id, t)
          }
          if (rep?.tenants) {
            for (const tId of Object.keys(rep.tenants)) {
              if (tId) tenantMap.set(tId, tId)
            }
          }
          for (const p of parsedTenants.value) {
            if (p.id) tenantMap.set(p.id, p.name || p.id)
          }

          // テナント個別実績を取得し、登録済みテナント設定と月次レポート実績をマージ
          const tenantOptions: TenantOption[] = Array.from(tenantMap.entries()).map(([id, name]) => ({
            id,
            name
          }))

          if (tenantOptions.length > 0) {
            const list = await client.fetchAllTenantsUsage(tenantOptions, svc)
            const merged = list.map((row) => {
              const reg = registeredTenantMap.get(row.tenant_id)
              const repTenant = rep?.tenants?.[row.tenant_id]
              const costLimit = reg ? reg.cost_limit : row.service_cost_limit_usd
              const billingType = reg?.billing_type || row.billing_type
              const totalCost = row.service_total_cost_usd > 0
                ? row.service_total_cost_usd
                : (repTenant?.total_cost_usd || 0)
              const totalTokens = row.total_tokens > 0
                ? row.total_tokens
                : (repTenant?.total_tokens || 0)
              const remaining = costLimit > 0 ? Math.max(0, costLimit - totalCost) : -1
              return {
                ...row,
                billing_type: billingType,
                service_cost_limit_usd: costLimit,
                service_total_cost_usd: totalCost,
                service_remaining_cost_usd: remaining,
                tenant_remaining_cost_usd: remaining,
                total_tokens: totalTokens
              }
            })
            allResults.push(...merged)
          }
        } catch (e) {
          console.error(`Fetch data for service ${svc} failed:`, e)
        }
      })
    )

    serviceReportsMap.value = reports
    tenantUsages.value = allResults
  } catch (err: any) {
    showAlert(`データ取得に失敗しました: ${err.message}`, 'error')
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  fetchAllData()
})
</script>

<template>
  <div class="kura-root min-h-[600px] w-full bg-slate-950 text-slate-100 p-4 sm:p-6 lg:p-8 font-sans antialiased space-y-8 rounded-2xl border border-slate-800/80 shadow-2xl">
    
    <!-- ページヘッダー -->
    <div v-if="!embedded" class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
      <div class="flex items-center gap-3">
        <div class="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 inset-shadow-sm">
          <Cpu class="w-6 h-6" />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h1 class="text-xl sm:text-2xl font-black tracking-tight text-white">{{ heading }}</h1>
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-800/60 flex items-center gap-1">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Kura Connected</span>
            </span>
          </div>
          <p class="text-xs sm:text-sm text-slate-400 mt-1">
            全テナント横断のトークン消費計測 (KuraUsage)・推計コスト・月次クォータ監視
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2.5">
        <!-- 接続先設定ボタン -->
        <button
          @click="openSettingsModal"
          class="group px-3 py-2 bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 hover:border-indigo-500/50 rounded-xl flex items-center gap-2 transition-all cursor-pointer shadow-sm text-xs"
          title="接続エンドポイント設定"
        >
          <Server class="w-3.5 h-3.5 text-indigo-400 group-hover:scale-110 transition-transform" />
          <span class="text-slate-400 font-mono text-[11px] max-w-[140px] truncate">
            {{ currentApiBaseUrl || '(同一ホスト/プロキシ)' }}
          </span>
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
          <Settings class="w-3.5 h-3.5 text-slate-400 group-hover:rotate-45 transition-transform" />
        </button>

        <button
          @click="fetchAllData()"
          :disabled="isLoading"
          class="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all active:scale-95 cursor-pointer"
        >
          <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': isLoading }" />
          <span>再読み込み</span>
        </button>
      </div>
    </div>

    <!-- アラートメッセージ通知 -->
    <div
      v-if="alertMessage"
      class="p-4 rounded-2xl flex items-center gap-3 text-xs sm:text-sm border"
      :class="alertType === 'success' ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300' : 'bg-rose-950/40 border-rose-800 text-rose-300'"
    >
      <CheckCircle2 v-if="alertType === 'success'" class="w-5 h-5 text-emerald-400 shrink-0" />
      <AlertTriangle v-else class="w-5 h-5 text-rose-400 shrink-0" />
      <span class="flex-1">{{ alertMessage }}</span>
      <button @click="alertMessage = ''" class="text-slate-400 hover:text-white">&times;</button>
    </div>

    <!-- 4大メトリクスカード -->
    <!-- 4大メトリクスカード (全サービス合算) -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="bg-slate-900/80 p-5 rounded-2xl border border-slate-800 shadow-lg">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-400">連携サービス &amp; テナント</span>
          <div class="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Users class="w-4 h-4" />
          </div>
        </div>
        <div class="mt-3 flex items-baseline gap-2">
          <span class="text-2xl sm:text-3xl font-black text-white">{{ activeTenantsCount }}</span>
          <span class="text-xs text-slate-500 font-medium">テナント</span>
        </div>
        <p class="mt-1 text-[11px] text-slate-400">対象サービス: {{ currentServicesList.length }} 件</p>
      </div>

      <div class="bg-slate-900/80 p-5 rounded-2xl border border-slate-800 shadow-lg">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-400">全社総消費トークン</span>
          <div class="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            <Zap class="w-4 h-4" />
          </div>
        </div>
        <div class="mt-3 flex items-baseline gap-2">
          <span class="text-2xl sm:text-3xl font-black text-cyan-400">{{ aggregateTotalTokens.toLocaleString() }}</span>
          <span class="text-xs text-slate-500 font-medium">tokens</span>
        </div>
        <p class="mt-1 text-[11px] text-slate-400">Prompt &amp; Completion 累計</p>
      </div>

      <div class="bg-slate-900/80 p-5 rounded-2xl border border-slate-800 shadow-lg">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-400">当月総推計コスト</span>
          <div class="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <DollarSign class="w-4 h-4" />
          </div>
        </div>
        <div class="mt-3 flex items-baseline gap-2">
          <span class="text-2xl sm:text-3xl font-black text-emerald-400">${{ aggregateTotalCostUSD.toFixed(4) }}</span>
          <span class="text-xs text-slate-500 font-medium">USD</span>
        </div>
        <p class="mt-1 text-[11px] text-slate-400">
          親枠合算上限: {{ totalServiceCostLimit > 0 ? `$${totalServiceCostLimit.toFixed(2)}` : '無制限' }}
        </p>
      </div>

      <div class="bg-slate-900/80 p-5 rounded-2xl border border-slate-800 shadow-lg">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold uppercase tracking-wider text-slate-400">クォータ超過件数</span>
          <div class="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <AlertTriangle class="w-4 h-4" />
          </div>
        </div>
        <div class="mt-3 flex items-baseline gap-2">
          <span class="text-2xl sm:text-3xl font-black text-amber-400">{{ exceededTenantsCount }}</span>
          <span class="text-xs text-slate-500 font-medium">社</span>
        </div>
        <p class="mt-1 text-[11px] text-slate-400">429 Rate Limit 発動中</p>
      </div>
    </div>

    <!-- タブ切り替え -->
    <div class="flex items-center gap-2 border-b border-slate-800">
      <button
        @click="activeTab = 'usage'"
        class="pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 flex items-center gap-2 transition-colors cursor-pointer"
        :class="activeTab === 'usage' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'"
      >
        <Users class="w-4 h-4" />
        <span>クォータ &amp; 消費一覧</span>
      </button>

      <button
        @click="activeTab = 'operations'"
        class="pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 flex items-center gap-2 transition-colors cursor-pointer"
        :class="activeTab === 'operations' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'"
      >
        <Bell class="w-4 h-4" />
        <span>通知 &amp; バッチ運用</span>
        <span
          v-if="alertNotificationsCount > 0"
          class="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40"
        >
          {{ alertNotificationsCount }}
        </span>
      </button>

      <button
        @click="activeTab = 'system'"
        class="pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 flex items-center gap-2 transition-colors cursor-pointer"
        :class="activeTab === 'system' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'"
      >
        <Sliders class="w-4 h-4" />
        <span>システム仕様 &amp; ルーティング</span>
      </button>
    </div>

    <!-- ─── タブ 1: クォータ & 消費一覧 ──────────────────────────────────── -->
    <div v-if="activeTab === 'usage'" class="space-y-6">
      
      <!-- フィルタバー (サービスID絞り込み、枠種別、状態、上限設定追加) -->
      <div class="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 bg-slate-900/60 p-3.5 rounded-2xl border border-slate-800">
        <!-- 左側: サービスID絞り込み & 枠種別 -->
        <div class="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <div class="flex items-center gap-2 text-xs font-bold text-slate-300 shrink-0">
            <Layers class="w-4 h-4 text-indigo-400" />
            <span>サービス:</span>
          </div>
          <select
            id="kura-service-filter"
            name="serviceFilter"
            v-model="serviceFilter"
            class="bg-slate-950 border border-slate-700 hover:border-indigo-500 rounded-xl px-3 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-indigo-500 cursor-pointer shadow-sm"
          >
            <option value="all">すべてのサービス (全 {{ tenantUsages.length }} 件)</option>
            <option v-for="svc in currentServicesList" :key="svc" :value="svc">
              {{ svc }}
            </option>
          </select>

          <span class="hidden sm:inline text-slate-700">|</span>

          <!-- 対象月フィルタ -->
          <div class="flex items-center gap-1.5 text-xs">
            <label for="kura-month-filter" class="text-slate-400 font-semibold text-[11px]">対象月:</label>
            <select
              id="kura-month-filter"
              name="selectedMonth"
              v-model="selectedMonth"
              @change="fetchAllData()"
              class="bg-slate-950 border border-slate-700 hover:border-indigo-500 rounded-xl px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-indigo-500 cursor-pointer shadow-sm"
            >
              <option v-for="(m, idx) in monthOptions" :key="m" :value="m">
                {{ idx === 0 ? `${m} (当月)` : m }}
              </option>
            </select>
          </div>

          <span class="hidden sm:inline text-slate-700">|</span>

          <!-- 枠種別フィルタ -->
          <div class="flex items-center gap-1.5 text-xs">
            <span class="text-slate-400 font-semibold text-[11px]">種別:</span>
            <div class="flex items-center bg-slate-950 p-0.5 rounded-xl border border-slate-800">
              <button
                v-for="s in [
                  { key: 'all', label: 'すべて' },
                  { key: 'service', label: '親枠 (サービス)' },
                  { key: 'tenant', label: '個別枠 (テナント)' }
                ]"
                :key="s.key"
                @click="scopeFilter = s.key as any"
                class="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                :class="scopeFilter === s.key
                  ? 'bg-indigo-600 text-white font-bold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'"
              >
                {{ s.label }}
              </button>
            </div>
          </div>
        </div>

        <!-- 右側: クォータ上限設定ボタン -->
        <div class="flex items-center gap-2.5 w-full lg:w-auto justify-end">
          <button
            @click="openQuotaModal()"
            class="px-3.5 py-1.5 rounded-xl text-xs font-bold border border-indigo-600 bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 cursor-pointer transition-all shadow-md shadow-indigo-600/30 shrink-0"
            title="サービス全体（親枠）またはテナント個別の上限を設定"
          >
            <Plus class="w-3.5 h-3.5" />
            <span>クォータ・上限設定</span>
          </button>
        </div>
      </div>

      <!-- フル幅: クォータ & 利用実績一覧テーブル -->
      <div class="bg-slate-900/60 rounded-2xl border border-slate-800 shadow-xl overflow-hidden flex flex-col justify-between">
        <div>
          <div class="p-4 border-b border-slate-800 flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <Users class="w-4 h-4 text-indigo-400" />
              <h2 class="text-sm font-bold text-white">クォータ設定 &amp; 利用実績一覧</h2>
              <span class="text-[11px] text-slate-500">（行をクリックすると詳細内訳を展開します）</span>
            </div>
            <span class="text-xs text-slate-400 font-medium">該当: <span class="text-indigo-400 font-mono font-bold">{{ totalFilteredCount }}</span> 件</span>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold text-[11px] uppercase tracking-wider">
                  <th class="py-3 px-4 w-10"></th>
                  <th class="py-3 px-4">サービス ID</th>
                  <th class="py-3 px-4">対象 / テナント</th>
                  <th class="py-3 px-3">種別</th>
                  <th class="py-3 px-3">課金プラン</th>
                  <th class="py-3 px-4 font-mono text-right">クォータ上限 (USD)</th>
                  <th class="py-3 px-4 font-mono text-right">総トークン数</th>
                  <th class="py-3 px-4 font-mono text-right">当月推計コスト</th>
                  <th class="py-3 px-3 text-center">状態</th>
                  <th class="py-3 px-4 text-right">操作</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/60 text-slate-200">
                <template v-for="t in paginatedTenantUsages" :key="getRowKey(t)">
                  <!-- メインデータ行 -->
                  <tr
                    @click="toggleRow(getRowKey(t))"
                    class="hover:bg-slate-800/30 transition-colors cursor-pointer text-xs group"
                    :class="[
                      expandedRowKey === getRowKey(t) ? 'bg-indigo-950/20' : '',
                      t.is_service_level ? 'bg-slate-900/30 font-semibold' : ''
                    ]"
                  >
                    <!-- 展開トグルアイコン -->
                    <td class="py-3 px-4 text-slate-500 group-hover:text-slate-300">
                      <ChevronDown v-if="expandedRowKey === getRowKey(t)" class="w-3.5 h-3.5 text-indigo-400" />
                      <ChevronRight v-else class="w-3.5 h-3.5" />
                    </td>

                    <!-- サービス ID -->
                    <td class="py-3 px-4">
                      <span class="px-2 py-0.5 rounded-md text-[10px] font-mono bg-slate-950 border border-slate-800 text-indigo-300 font-medium">
                        {{ t.service_id || 'default' }}
                      </span>
                    </td>

                    <!-- 対象 / テナント -->
                    <td class="py-3 px-4">
                      <div v-if="t.is_service_level" class="flex items-center gap-2">
                        <span class="font-bold text-white">{{ t.tenant_name }}</span>
                      </div>
                      <div v-else>
                        <div class="font-bold text-white">{{ t.tenant_name }}</div>
                        <div class="text-[10px] font-mono text-slate-500">{{ t.tenant_id }}</div>
                      </div>
                    </td>

                    <!-- 種別バッジ -->
                    <td class="py-3 px-3">
                      <span
                        v-if="t.is_service_level"
                        class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-950 text-indigo-300 border border-indigo-700/80"
                      >
                        親枠 (サービス)
                      </span>
                      <span
                        v-else
                        class="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-950 text-slate-400 border border-slate-800"
                      >
                        個別枠 (テナント)
                      </span>
                    </td>

                    <!-- 課金プラン -->
                    <td class="py-3 px-3">
                      <span
                        class="px-2 py-0.5 rounded-md text-[10px] font-mono uppercase tracking-wider font-bold border"
                        :class="t.billing_type === 'capped'
                          ? 'bg-amber-950/60 text-amber-300 border-amber-800/80'
                          : 'bg-cyan-950/60 text-cyan-300 border-cyan-800/80'"
                      >
                        {{ formatBillingTypeLabel(t.billing_type) }}
                      </span>
                    </td>

                    <!-- クォータ上限 -->
                    <td class="py-3 px-4 font-mono text-right">
                      <span v-if="t.service_cost_limit_usd > 0" class="text-white font-bold">
                        ${{ t.service_cost_limit_usd.toFixed(2) }}
                      </span>
                      <span v-else class="text-slate-500 text-[11px]">
                        無制限
                      </span>
                    </td>

                    <!-- 総トークン数 -->
                    <td class="py-3 px-4 font-mono text-slate-300 text-right">
                      {{ t.total_tokens.toLocaleString() }}
                    </td>

                    <!-- 当月推計コスト -->
                    <td class="py-3 px-4 font-mono text-emerald-400 font-bold text-right">
                      ${{ t.service_total_cost_usd.toFixed(4) }}
                    </td>

                    <!-- 状態 -->
                    <td class="py-3 px-3 text-center">
                      <span
                        class="px-2 py-0.5 rounded-full text-[10px] font-bold border inline-block"
                        :class="t.is_quota_exceeded
                          ? 'bg-rose-950 text-rose-300 border-rose-800'
                          : 'bg-emerald-950 text-emerald-300 border-emerald-800'"
                      >
                        {{ t.is_quota_exceeded ? '超過 (429)' : '正常' }}
                      </span>
                    </td>

                    <!-- 操作 -->
                    <td class="py-3 px-4 text-right">
                      <div class="inline-flex items-center justify-end gap-1.5">
                        <button
                          @click.stop="openQuotaModal(t)"
                          class="px-2.5 py-1 bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-300 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer border border-slate-700/80"
                        >
                          設定変更
                        </button>
                        <button
                          @click.stop="openDeleteModal(t)"
                          class="px-2 py-1 bg-slate-900 hover:bg-rose-600 hover:text-white hover:border-rose-500 text-rose-400 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer border border-rose-900/60 inline-flex items-center gap-1"
                          :title="t.is_service_level ? 'サービス全体のデータを物理削除' : 'テナント個別データを物理削除'"
                        >
                          <Trash2 class="w-3 h-3" />
                          <span>削除</span>
                        </button>
                      </div>
                    </td>
                  </tr>

                  <!-- アコーディオン展開行 (詳細内訳) -->
                  <tr v-if="expandedRowKey === getRowKey(t)" class="bg-slate-950/80 border-y border-slate-800/80">
                    <td colspan="10" class="p-4 sm:px-6">
                      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        <!-- トークン内訳 -->
                        <div class="bg-slate-900/80 p-3 rounded-xl border border-slate-800/80 space-y-2">
                          <div class="flex items-center justify-between text-slate-400 font-semibold text-[11px]">
                            <span>トークン種別内訳</span>
                            <span class="font-mono text-white">{{ t.total_tokens.toLocaleString() }} tokens</span>
                          </div>
                          <div class="flex justify-between text-[11px]">
                            <span class="text-slate-400">Prompt:</span>
                            <span class="font-mono text-indigo-300 font-bold">
                              {{ t.prompt_tokens.toLocaleString() }}
                              <span v-if="t.total_tokens > 0">({{ Math.round((t.prompt_tokens / t.total_tokens) * 100) }}%)</span>
                            </span>
                          </div>
                          <div class="flex justify-between text-[11px]">
                            <span class="text-slate-400">Completion:</span>
                            <span class="font-mono text-cyan-300 font-bold">
                              {{ t.completion_tokens.toLocaleString() }}
                              <span v-if="t.total_tokens > 0">({{ Math.round((t.completion_tokens / t.total_tokens) * 100) }}%)</span>
                            </span>
                          </div>
                          <div class="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden flex">
                            <div
                              class="bg-indigo-500 h-full"
                              :style="{ width: `${t.total_tokens > 0 ? (t.prompt_tokens / t.total_tokens) * 100 : 0}%` }"
                            ></div>
                            <div
                              class="bg-cyan-500 h-full"
                              :style="{ width: `${t.total_tokens > 0 ? (t.completion_tokens / t.total_tokens) * 100 : 0}%` }"
                            ></div>
                          </div>
                        </div>

                        <!-- 残枠状況 -->
                        <div class="bg-slate-900/80 p-3 rounded-xl border border-slate-800/80 space-y-2">
                          <div class="text-slate-400 font-semibold text-[11px]">クォータ残枠サマリ</div>
                          <div class="flex justify-between text-[11px]">
                            <span class="text-slate-400">設定上限:</span>
                            <span class="font-mono text-white font-bold">
                              {{ t.service_cost_limit_usd > 0 ? `$${t.service_cost_limit_usd.toFixed(2)}` : '無制限 (従量課金)' }}
                            </span>
                          </div>
                          <div class="flex justify-between text-[11px]">
                            <span class="text-slate-400">当月利用済コスト:</span>
                            <span class="font-mono text-emerald-400 font-bold">${{ t.service_total_cost_usd.toFixed(4) }}</span>
                          </div>
                          <div class="flex justify-between text-[11px]">
                            <span class="text-slate-400">残り利用可能枠:</span>
                            <span class="font-mono text-indigo-300 font-bold">
                              {{ t.service_cost_limit_usd > 0 ? `$${Math.max(0, t.service_cost_limit_usd - t.service_total_cost_usd).toFixed(4)}` : '無制限' }}
                            </span>
                          </div>
                        </div>

                        <!-- モデル内訳または識別子情報 -->
                        <div class="bg-slate-900/80 p-3 rounded-xl border border-slate-800/80 space-y-2">
                          <div class="text-slate-400 font-semibold text-[11px]">コンテキスト情報</div>
                          <div class="flex justify-between text-[11px]">
                            <span class="text-slate-400">サービス:</span>
                            <span class="font-mono text-indigo-300">{{ t.service_id }}</span>
                          </div>
                          <div class="flex justify-between text-[11px]">
                            <span class="text-slate-400">テナントID:</span>
                            <span class="font-mono text-slate-300">{{ t.tenant_id || '(サービス全体枠のためなし)' }}</span>
                          </div>
                          <div class="flex justify-between text-[11px]">
                            <span class="text-slate-400">集計対象月:</span>
                            <span class="font-mono text-slate-400">{{ t.month || '当月' }}</span>
                          </div>
                        </div>
                      </div>

                      <!-- モデル別利用内訳 -->
                      <div class="mt-4 bg-slate-900/80 p-3.5 rounded-xl border border-slate-800/80 space-y-2.5">
                        <div class="flex items-center justify-between text-[11px]">
                          <span class="text-slate-300 font-semibold">モデル別消費内訳 (Chat / Messages / Embeddings)</span>
                          <span class="text-slate-500 font-mono">{{ getModelBreakdown(t.models).length }} モデル</span>
                        </div>
                        <div v-if="getModelBreakdown(t.models).length > 0" class="space-y-2">
                          <div
                            v-for="m in getModelBreakdown(t.models)"
                            :key="m.name"
                            class="space-y-1"
                          >
                            <div class="flex items-center justify-between text-[11px] gap-3">
                              <span class="font-mono text-indigo-300 truncate">{{ m.name }}</span>
                              <div class="flex items-center gap-3 shrink-0 font-mono">
                                <span class="text-slate-300">{{ m.tokens.toLocaleString() }} tokens</span>
                                <span class="text-emerald-400 font-bold">${{ m.costUsd.toFixed(4) }}</span>
                              </div>
                            </div>
                            <div class="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                              <div
                                class="bg-indigo-500 h-full"
                                :style="{ width: `${t.total_tokens > 0 ? Math.min(100, (m.tokens / t.total_tokens) * 100) : 100}%` }"
                              ></div>
                            </div>
                          </div>
                        </div>
                        <p v-else class="text-[11px] text-slate-500">
                          モデル別の詳細内訳はまだ記録されていません。
                        </p>
                      </div>
                    </td>
                  </tr>
                </template>

                <tr v-if="paginatedTenantUsages.length === 0">
                  <td colspan="10" class="py-8 text-center text-slate-500">
                    該当するレコードは見つかりませんでした。
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- ページネーションコントロール -->
        <div class="p-3.5 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400 bg-slate-950/40">
          <div class="flex items-center gap-2">
            <span>全 <strong class="text-white">{{ totalFilteredCount }}</strong> 件中</span>
            <span class="font-mono text-slate-300">{{ totalFilteredCount > 0 ? startIndex + 1 : 0 }} - {{ endIndex }} 件を表示</span>
            <span class="text-slate-600">|</span>
            <div class="flex items-center gap-1.5">
              <span>表示件数:</span>
              <select
                id="kura-page-size"
                name="pageSize"
                v-model.number="pageSize"
                class="bg-slate-900 border border-slate-700 rounded-lg px-2 py-0.5 text-xs text-slate-200 focus:outline-none cursor-pointer"
              >
                <option v-for="size in pageSizeOptions" :key="size" :value="size">{{ size }} 件</option>
              </select>
            </div>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              @click="prevPage"
              :disabled="currentPage <= 1"
              class="px-2.5 py-1 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-300 font-medium transition-colors cursor-pointer"
            >
              前へ
            </button>
            
            <div class="flex items-center gap-1">
              <button
                v-for="p in totalPages"
                :key="p"
                @click="goToPage(p)"
                class="w-7 h-7 rounded-lg text-xs font-mono font-medium flex items-center justify-center border transition-all cursor-pointer"
                :class="currentPage === p
                  ? 'bg-indigo-600 border-indigo-500 text-white font-bold shadow-md shadow-indigo-600/30'
                  : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'"
              >
                {{ p }}
              </button>
            </div>

            <button
              @click="nextPage"
              :disabled="currentPage >= totalPages"
              class="px-2.5 py-1 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-300 font-medium transition-colors cursor-pointer"
            >
              次へ
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ─── タブ 2: 通知 & バッチ運用 ────────────────────────────────────── -->
    <div v-if="activeTab === 'operations'" class="space-y-6">
      <!-- バッチジョブ手動実行パネル -->
      <div class="bg-slate-900/60 rounded-2xl border border-slate-800 p-5 space-y-4 shadow-xl">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-sm font-bold text-white flex items-center gap-2">
              <Zap class="w-4 h-4 text-indigo-400" />
              <span>管理バッチジョブ手動実行</span>
            </h2>
            <p class="text-[11px] text-slate-400 mt-0.5">
              カウンタ補正・予算アラート判定・月次レポート生成を即時トリガーします（Admin API Key 必須）。
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="bg-slate-950/70 rounded-xl border border-slate-800 p-4 flex flex-col justify-between gap-3">
            <div class="space-y-1">
              <div class="flex items-center justify-between">
                <h3 class="text-xs font-bold text-white">カウンタ即時補正</h3>
                <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 text-cyan-300 border border-slate-800">POST /jobs/reconcile</span>
              </div>
              <p class="text-[11px] text-slate-400 leading-relaxed">
                集計ストアの実績からコスト管理ストア（Valkey 等）のカウンタを再計算して整合性を補正します。
              </p>
            </div>
            <button
              @click="triggerAdminJob('reconcile')"
              :disabled="runningJob !== null"
              class="w-full py-2 px-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
            >
              <RefreshCw v-if="runningJob === 'reconcile'" class="w-3.5 h-3.5 animate-spin" />
              <Play v-else class="w-3.5 h-3.5" />
              <span>{{ runningJob === 'reconcile' ? '実行中...' : '補正を実行' }}</span>
            </button>
          </div>

          <div class="bg-slate-950/70 rounded-xl border border-slate-800 p-4 flex flex-col justify-between gap-3">
            <div class="space-y-1">
              <div class="flex items-center justify-between">
                <h3 class="text-xs font-bold text-white">予算アラート判定</h3>
                <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 text-amber-300 border border-slate-800">quota_alerts</span>
              </div>
              <p class="text-[11px] text-slate-400 leading-relaxed">
                全サービス・テナントの予算消化率をチェックし、閾値超過時にアプリ内通知を生成します。
              </p>
            </div>
            <button
              @click="triggerAdminJob('quota_alerts')"
              :disabled="runningJob !== null"
              class="w-full py-2 px-3 bg-slate-800 hover:bg-amber-600 hover:text-white disabled:opacity-50 text-amber-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border border-amber-800/60 transition-all"
            >
              <RefreshCw v-if="runningJob === 'quota_alerts'" class="w-3.5 h-3.5 animate-spin" />
              <Play v-else class="w-3.5 h-3.5" />
              <span>{{ runningJob === 'quota_alerts' ? '実行中...' : 'アラート判定を実行' }}</span>
            </button>
          </div>

          <div class="bg-slate-950/70 rounded-xl border border-slate-800 p-4 flex flex-col justify-between gap-3">
            <div class="space-y-1">
              <div class="flex items-center justify-between">
                <h3 class="text-xs font-bold text-white">月次レポート生成</h3>
                <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 text-emerald-300 border border-slate-800">monthly_report</span>
              </div>
              <p class="text-[11px] text-slate-400 leading-relaxed">
                月次利用実績レポートを集計し、通知履歴へサマリを記録します。
              </p>
            </div>
            <button
              @click="triggerAdminJob('monthly_report')"
              :disabled="runningJob !== null"
              class="w-full py-2 px-3 bg-slate-800 hover:bg-emerald-600 hover:text-white disabled:opacity-50 text-emerald-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border border-emerald-800/60 transition-all"
            >
              <RefreshCw v-if="runningJob === 'monthly_report'" class="w-3.5 h-3.5 animate-spin" />
              <Play v-else class="w-3.5 h-3.5" />
              <span>{{ runningJob === 'monthly_report' ? '実行中...' : 'レポート生成を実行' }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- アプリ内通知一覧パネル -->
      <div class="bg-slate-900/60 rounded-2xl border border-slate-800 shadow-xl overflow-hidden">
        <div class="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <Bell class="w-4 h-4 text-indigo-400" />
            <h2 class="text-sm font-bold text-white">アプリ内通知一覧</h2>
            <span class="text-xs text-slate-400 font-mono">({{ notifications.length }} 件)</span>
          </div>
          <div class="flex items-center gap-2 text-xs">
            <span class="text-slate-400">取得上限:</span>
            <select
              id="kura-notification-limit"
              name="notificationLimit"
              v-model.number="notificationLimit"
              @change="fetchNotifications()"
              class="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200 focus:outline-none cursor-pointer"
            >
              <option :value="20">20 件</option>
              <option :value="50">50 件</option>
              <option :value="100">100 件</option>
            </select>
            <button
              @click="fetchNotifications()"
              :disabled="isLoadingNotifications"
              class="px-3 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer border border-slate-700"
            >
              <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': isLoadingNotifications }" />
              <span>更新</span>
            </button>
          </div>
        </div>

        <div v-if="notifications.length > 0" class="divide-y divide-slate-800/70">
          <div
            v-for="ntf in notifications"
            :key="ntf.id"
            class="p-4 hover:bg-slate-800/20 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-2"
          >
            <div class="space-y-1 flex-1 min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span
                  class="px-2 py-0.5 rounded-md text-[10px] font-mono uppercase font-bold border"
                  :class="(ntf.is_alert || ntf.type === 'alert')
                    ? 'bg-rose-950/80 text-rose-300 border-rose-800'
                    : ntf.type === 'report'
                      ? 'bg-indigo-950/80 text-indigo-300 border-indigo-800'
                      : 'bg-slate-950 text-slate-300 border-slate-700'"
                >
                  {{ ntf.type || (ntf.is_alert ? 'alert' : 'info') }}
                </span>
                <span class="text-xs font-bold text-white">{{ ntf.title }}</span>
              </div>
              <p class="text-xs text-slate-300 whitespace-pre-wrap break-words leading-relaxed">
                {{ ntf.message }}
              </p>
            </div>
            <span class="text-[11px] font-mono text-slate-500 shrink-0">
              {{ formatDateTime(ntf.created_at) }}
            </span>
          </div>
        </div>
        <div v-else class="py-10 text-center text-xs text-slate-500">
          保存されている通知はありません。
        </div>
      </div>
    </div>

    <!-- ─── タブ 3: システム仕様 & ルーティング ────────────────────────── -->
    <div v-if="activeTab === 'system'" class="space-y-6">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div class="bg-slate-900/60 rounded-2xl border border-slate-800 p-5 space-y-3">
          <div class="flex items-center gap-2 text-indigo-400">
            <Layers class="w-5 h-5" />
            <h3 class="font-bold text-white text-sm">マルチプロトコル LLM プロキシ</h3>
          </div>
          <p class="text-xs text-slate-400 leading-relaxed">
            OpenAI 互換（<code class="text-indigo-300">/v1/chat/completions</code>, <code class="text-indigo-300">/v1/embeddings</code>）、Anthropic Messages（<code class="text-indigo-300">/v1/messages</code>）、Realtime WebSocket に対応し、テナント別のリアルタイムトークン計測とコスト換算を行います。
          </p>
        </div>

        <div class="bg-slate-900/60 rounded-2xl border border-slate-800 p-5 space-y-3">
          <div class="flex items-center gap-2 text-cyan-400">
            <Zap class="w-5 h-5" />
            <h3 class="font-bold text-white text-sm">2階層クレジット制御 &amp; アトミック集計</h3>
          </div>
          <p class="text-xs text-slate-400 leading-relaxed">
            サービス全体の総上限（親枠）とテナント個別上限（子枠）の 2 段階でクォータを制御。DynamoDB / Cosmos DB / Firestore / SQLite / Valkey の各バックエンドで高並列安全なアトミック集計を実施します。
          </p>
        </div>

        <div class="bg-slate-900/60 rounded-2xl border border-slate-800 p-5 space-y-3">
          <div class="flex items-center gap-2 text-emerald-400">
            <Server class="w-5 h-5" />
            <h3 class="font-bold text-white text-sm">ストリーミング &amp; ライフサイクル運用</h3>
          </div>
          <p class="text-xs text-slate-400 leading-relaxed">
            SSE ストリーミングのチャンク単位トークン計測に加え、解約時のテナント・サービス物理削除 API、カウンタ即時補正バッチ、アプリ内通知による運用自動化を備えています。
          </p>
        </div>
      </div>
    </div>

    <!-- ─── モーダル: クォータ・上限設定 (サービス親枠 / テナント個別) ──────────── -->
    <div v-if="showQuotaModal" class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div class="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 class="text-base font-bold text-white">
              {{ quotaModalMode === 'edit_service' ? '親枠（サービス全体）上限設定' : quotaModalMode === 'edit_tenant' ? 'テナント個別枠 上限設定' : 'クォータ・上限設定の登録' }}
            </h3>
            <p class="text-xs text-slate-400 mt-0.5">
              {{ quotaModalMode === 'edit_service' ? 'サービス配下全体の共通総上限クレジットを更新します' : quotaModalMode === 'edit_tenant' ? `テナント「${quotaForm.tenant_id}」の個別クレジット枠を更新します` : '親枠または個別テナント枠を新たに登録・設定します' }}
            </p>
          </div>
          <button @click="showQuotaModal = false" class="text-slate-400 hover:text-white cursor-pointer text-lg">&times;</button>
        </div>

        <div class="space-y-4 text-xs">
          <!-- 新規登録時のみ: 枠種別の選択タブ -->
          <div v-if="quotaModalMode === 'create'" class="space-y-1.5">
            <label class="block font-semibold text-slate-300">登録種別 (スコープ) <span class="text-rose-400">*</span></label>
            <div class="grid grid-cols-2 gap-2">
              <button
                type="button"
                @click="newQuotaScope = 'service'"
                class="px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer text-center"
                :class="newQuotaScope === 'service'
                  ? 'bg-indigo-950 text-indigo-300 border-indigo-600 shadow-md shadow-indigo-950/50'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'"
              >
                親枠 (サービス全体)
              </button>
              <button
                type="button"
                @click="newQuotaScope = 'tenant'"
                class="px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer text-center"
                :class="newQuotaScope === 'tenant'
                  ? 'bg-cyan-950 text-cyan-300 border-cyan-600 shadow-md shadow-cyan-950/50'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'"
              >
                個別枠 (テナント)
              </button>
            </div>
            <p class="text-[11px] text-slate-400">
              {{ newQuotaScope === 'service' ? 'サービス配下の全テナントに適用される総上限（親枠）を設定します。' : '特定テナントに適用される個別上限（子枠）を設定します。' }}
            </p>
          </div>

          <!-- 対象サービス (Service ID) -->
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="block font-semibold text-slate-300">対象サービス (Service ID) <span class="text-rose-400">*</span></label>
              <!-- 新規登録時のみ切り替えボタンを表示 -->
              <button
                v-if="quotaModalMode === 'create'"
                type="button"
                @click="() => {
                  isCustomService = !isCustomService
                  if (isCustomService) {
                    quotaForm.service_id = ''
                  } else {
                    quotaForm.service_id = currentServicesList[0] || 'itcp-service'
                  }
                }"
                class="text-[11px] text-indigo-400 hover:text-indigo-300 font-medium transition-colors cursor-pointer"
              >
                {{ isCustomService ? '← 登録済み一覧から選択' : '＋ 新規サービスIDを入力' }}
              </button>
            </div>

            <!-- 編集モードの場合: サービスIDは変更不可で固定表示 -->
            <div v-if="quotaModalMode !== 'create'" class="px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
              <span class="font-mono text-indigo-300 font-bold text-xs">{{ quotaForm.service_id }}</span>
              <span class="text-[10px] text-slate-500 font-medium">※固定（変更不可）</span>
            </div>

            <!-- 新規作成 & 既存選択 -->
            <div v-else-if="!isCustomService">
              <select
                id="kura-quota-service-select"
                name="quotaServiceId"
                v-model="quotaForm.service_id"
                @change="() => {
                  if (quotaForm.service_id === '__new__') {
                    isCustomService = true
                    quotaForm.service_id = ''
                  }
                }"
                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-slate-100 font-mono focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option v-for="svc in currentServicesList" :key="svc" :value="svc">
                  {{ svc }}
                </option>
                <option value="__new__">＋ 新しいサービスIDを直接入力...</option>
              </select>
            </div>

            <!-- 新規作成 & 直接入力 -->
            <div v-else class="space-y-1">
              <input
                id="kura-quota-service-input"
                name="quotaCustomServiceId"
                v-model="quotaForm.service_id"
                type="text"
                placeholder="例: notification-service, auth-service, order-api"
                class="w-full bg-slate-950 border border-indigo-500/80 rounded-xl px-3.5 py-2 text-slate-100 font-mono focus:outline-none focus:border-indigo-400 shadow-sm shadow-indigo-500/10"
                autofocus
              />
              <p class="text-[11px] text-indigo-300/80">
                ※ 未登録の新しいサービス識別子を事前登録します。保存後に管理対象サービスへ自動追加されます。
              </p>
            </div>
          </div>

          <!-- 対象テナント (Tenant ID) -->
          <div>
            <label class="block font-semibold text-slate-300 mb-1">
              対象テナント (Tenant ID)
              <span v-if="quotaModalMode === 'create' && newQuotaScope === 'tenant'" class="text-rose-400">*</span>
            </label>

            <!-- 1. 親枠更新時: テナントID入力は不要・非表示 -->
            <div v-if="quotaModalMode === 'edit_service'" class="px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-slate-400 text-xs flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="w-2 h-2 rounded-full bg-indigo-500"></span>
                <span class="text-indigo-300 font-bold">サービス全体（親枠）</span>
              </div>
              <span class="text-[10px] text-slate-500">テナント指定なし</span>
            </div>

            <!-- 2. テナント個別更新時: テナントIDは固定表示 -->
            <div v-else-if="quotaModalMode === 'edit_tenant'" class="px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
              <span class="font-mono text-cyan-300 font-bold text-xs">{{ quotaForm.tenant_id }}</span>
              <span class="text-[10px] text-slate-500 font-medium">※固定（変更不可）</span>
            </div>

            <!-- 3. 新規作成 - 親枠選択時 -->
            <div v-else-if="newQuotaScope === 'service'" class="px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-slate-400 text-xs flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="w-2 h-2 rounded-full bg-indigo-500"></span>
                <span class="text-indigo-300 font-bold">サービス全体（親枠）</span>
              </div>
              <span class="text-[10px] text-slate-500">入力不要（全テナント共通）</span>
            </div>

            <!-- 4. 新規作成 - 個別枠選択時 -->
            <div v-else class="space-y-1">
              <input
                id="kura-quota-tenant-input"
                name="quotaTenantId"
                v-model="quotaForm.tenant_id"
                type="text"
                placeholder="例: tenant-a, tenant-finance, tenant-marketing"
                class="w-full bg-slate-950 border border-cyan-700/80 rounded-xl px-3.5 py-2 text-slate-100 font-mono focus:outline-none focus:border-cyan-500"
              />
              <p class="text-[11px] text-cyan-300/80">
                個別上限を設定するテナントの識別子を入力してください。
              </p>
            </div>
          </div>

          <!-- 月次コスト上限 (USD) -->
          <div>
            <label class="block font-semibold text-slate-300 mb-1">月次コスト上限 (USD, 0 = 無制限)</label>
            <input
              id="kura-quota-cost-limit"
              name="quotaCostLimit"
              v-model.number="quotaForm.cost_limit"
              type="number"
              step="0.01"
              min="0"
              class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-slate-100 font-mono focus:outline-none focus:border-indigo-500"
            />
          </div>

          <!-- 課金モード -->
          <div>
            <label class="block font-semibold text-slate-300 mb-1">課金モード</label>
            <select
              id="kura-quota-billing-type"
              name="quotaBillingType"
              v-model="quotaForm.billing_type"
              class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-slate-100 focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="capped">Capped (上限到達時に 429 遮断)</option>
              <option value="pay_as_you_go">Pay As You Go (従量課金)</option>
            </select>
          </div>
        </div>

        <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
          <button
            @click="showQuotaModal = false"
            class="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
          >
            キャンセル
          </button>
          <button
            @click="submitUpdateQuota"
            :disabled="isLoading"
            class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/30"
          >
            <CheckCircle2 class="w-3.5 h-3.5" />
            <span>設定を保存</span>
          </button>
        </div>
      </div>
    </div>

    <!-- モーダル: 接続エンドポイント設定 -->
    <div v-if="showSettingsModal" class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div class="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <div class="flex items-center gap-2.5">
            <div class="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Settings class="w-5 h-5" />
            </div>
            <div>
              <h3 class="text-base font-bold text-white">接続エンドポイント設定</h3>
              <p class="text-[11px] text-slate-400">Nginx / Tollgate リバースプロキシ・Gateway の接続 URL 変更</p>
            </div>
          </div>
          <button @click="showSettingsModal = false" class="text-slate-400 hover:text-white cursor-pointer text-lg">&times;</button>
        </div>

        <div class="space-y-4 text-xs">
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="font-semibold text-slate-300">API Base URL (エンドポイント)</label>
              <span class="text-[10px] text-slate-500 font-mono">
                環境変数: {{ defaultEnvBaseUrl || '(未指定)' }}
              </span>
            </div>
            <div class="relative">
              <input
                id="kura-settings-api-base-url"
                name="settingsApiBaseUrl"
                v-model="settingsForm.apiBaseUrl"
                type="text"
                placeholder="例: http://localhost:8080 または /api/kura"
                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-100 font-mono text-xs placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <p class="text-[11px] text-slate-400 mt-1">
              ※ 空文字の場合は同一オリジン（<code>/v1/...</code>）または Vite プロキシを使用します。
            </p>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="font-semibold text-slate-300">Admin API Key (管理者キー)</label>
              <span class="text-[10px] text-slate-500 font-mono">
                {{ currentAdminKey ? '設定済み' : '未設定' }}
              </span>
            </div>
            <div class="relative">
              <input
                id="kura-settings-admin-key"
                name="settingsAdminKey"
                v-model="settingsForm.adminKey"
                type="password"
                placeholder="X-Admin-API-Key (ADMIN_API_KEY)"
                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-100 font-mono text-xs placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <p class="text-[11px] text-slate-400 mt-1">
              ※ 利用量取得・上限変更に必要な管理者認証キーです。
            </p>
          </div>



          <!-- 接続テスト結果 -->
          <div v-if="testResult" class="p-3 rounded-xl border text-xs" :class="testResult.success ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300' : 'bg-rose-950/40 border-rose-800 text-rose-300'">
            <div class="flex items-center gap-2">
              <CheckCircle2 v-if="testResult.success" class="w-4 h-4 text-emerald-400 shrink-0" />
              <AlertTriangle v-else class="w-4 h-4 text-rose-400 shrink-0" />
              <span class="font-bold">{{ testResult.success ? '接続テスト成功' : '接続テスト失敗' }}</span>
              <span v-if="testResult.latencyMs !== undefined" class="text-[10px] opacity-75 font-mono">({{ testResult.latencyMs }}ms)</span>
            </div>
            <p class="mt-1 text-[11px] opacity-90 break-all">{{ testResult.message }}</p>
          </div>
        </div>

        <div class="flex items-center justify-between pt-2 border-t border-slate-800">
          <div class="flex items-center gap-2">
            <button
              @click="testConnection"
              :disabled="isTesting"
              class="px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-indigo-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': isTesting }" />
              <span>接続テスト</span>
            </button>
            <button
              @click="resetSettings"
              class="px-3 py-2 text-slate-400 hover:text-slate-200 text-xs font-medium cursor-pointer"
            >
              初期値に戻す
            </button>
          </div>
          <div class="flex items-center gap-2">
            <button
              @click="showSettingsModal = false"
              class="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
            >
              キャンセル
            </button>
            <button
              @click="saveSettings"
              class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-indigo-600/30 cursor-pointer transition-all"
            >
              保存して接続
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ─── モーダル: 物理削除確認 (サービス全体 / テナント個別) ──────────────── -->
    <div v-if="showDeleteModal && deleteTarget" class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div class="bg-slate-900 border border-rose-900/80 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <div class="flex items-center gap-2.5">
            <div class="p-2 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/30">
              <Trash2 class="w-5 h-5" />
            </div>
            <div>
              <h3 class="text-base font-bold text-white">
                {{ deleteTarget.is_service_level ? 'サービス全データの物理削除' : 'テナントデータの物理削除' }}
              </h3>
              <p class="text-[11px] text-rose-300">
                この操作は取り消せません
              </p>
            </div>
          </div>
          <button @click="showDeleteModal = false" class="text-slate-400 hover:text-white cursor-pointer text-lg">&times;</button>
        </div>

        <div class="space-y-3 text-xs">
          <div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-slate-400">対象サービス:</span>
              <span class="font-mono font-bold text-indigo-300">{{ deleteTarget.service_id }}</span>
            </div>
            <div v-if="!deleteTarget.is_service_level" class="flex items-center justify-between">
              <span class="text-slate-400">対象テナント:</span>
              <span class="font-mono font-bold text-cyan-300">{{ deleteTarget.tenant_id }}</span>
            </div>
          </div>

          <p class="text-[11px] text-rose-200/90 leading-relaxed bg-rose-950/40 border border-rose-900/60 rounded-xl p-3">
            {{
              deleteTarget.is_service_level
                ? 'サービス親枠設定、カタログ、配下の全テナント設定および全利用実績・カウンターを完全に物理削除します。'
                : '該当テナントの個別設定、カタログ、月次利用実績・カウンターを完全に物理削除します。'
            }}
          </p>
        </div>

        <div class="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
          <button
            @click="showDeleteModal = false"
            :disabled="isDeleting"
            class="px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
          >
            キャンセル
          </button>
          <button
            @click="confirmDelete"
            :disabled="isDeleting"
            class="px-4 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-lg shadow-rose-600/30 transition-all"
          >
            <RefreshCw v-if="isDeleting" class="w-3.5 h-3.5 animate-spin" />
            <Trash2 v-else class="w-3.5 h-3.5" />
            <span>{{ isDeleting ? '削除中...' : '完全に削除する' }}</span>
          </button>
        </div>
      </div>
    </div>

  </div>
</template>

<style>
@import '../styles/main.css';
</style>
