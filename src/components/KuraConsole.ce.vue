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
  Bell
} from '@lucide/vue'
import { KuraApiClient } from '../api/client'
import KuraDeleteDialog from './KuraDeleteDialog.vue'
import KuraOperationsTab from './KuraOperationsTab.vue'
import KuraQuotaDialog from './KuraQuotaDialog.vue'
import KuraSettingsDialog from './KuraSettingsDialog.vue'
import KuraSystemTab from './KuraSystemTab.vue'
import KuraUsageDetails from './KuraUsageDetails.vue'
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
  AdminJobName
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
                      <KuraUsageDetails :usage="t" />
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

    <KuraOperationsTab
      v-if="activeTab === 'operations'"
      v-model:notification-limit="notificationLimit"
      :notifications="notifications"
      :is-loading-notifications="isLoadingNotifications"
      :running-job="runningJob"
      @refresh-notifications="fetchNotifications"
      @trigger-job="triggerAdminJob"
    />

    <KuraSystemTab v-if="activeTab === 'system'" />

    <KuraQuotaDialog
      :open="showQuotaModal"
      :mode="quotaModalMode"
      :services="currentServicesList"
      :is-loading="isLoading"
      v-model:form="quotaForm"
      v-model:new-quota-scope="newQuotaScope"
      v-model:is-custom-service="isCustomService"
      @close="showQuotaModal = false"
      @save="submitUpdateQuota"
    />

    <KuraSettingsDialog
      :open="showSettingsModal"
      v-model:settings-form="settingsForm"
      :current-admin-key="currentAdminKey"
      :default-env-base-url="defaultEnvBaseUrl"
      :is-testing="isTesting"
      :test-result="testResult"
      @close="showSettingsModal = false"
      @test="testConnection"
      @reset="resetSettings"
      @save="saveSettings"
    />

    <KuraDeleteDialog
      :target="showDeleteModal ? deleteTarget : null"
      :is-deleting="isDeleting"
      @close="showDeleteModal = false"
      @confirm="confirmDelete"
    />

  </div>
</template>

<style>
@import '../styles/main.css';
</style>
