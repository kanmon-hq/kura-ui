<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import {
  Cpu,
  Sliders,
  DollarSign,
  Users,
  AlertTriangle,
  Zap,
  Layers,
  Server,
  Plus,
  Trash2,
  Bell
} from '@lucide/vue'
import {
  KanmonBadge,
  KanmonButton,
  KanmonConfirmDialog,
  KanmonConsoleShell,
  KanmonDataTable,
  KanmonFeatureGrid,
  KanmonFilterBar,
  KanmonFormModal,
  KanmonPagination,
  KanmonSelect,
  formatUsd,
  parseTenantsJson,
  readKanmonStorage,
  useKanmonAction,
  useKanmonAlert,
  useKanmonConnection,
  writeKanmonStorage
} from '@kanmon-hq/kanmon-ui'
import type {
  KanmonConnectionField,
  KanmonFeatureItem,
  KanmonFormFieldSchema,
  KanmonStatItem,
  KanmonTableColumn
} from '@kanmon-hq/kanmon-ui'
import { KuraApiClient } from '../api/client'
import KuraOperationsTab from './KuraOperationsTab.vue'
import KuraUsageDetails from './KuraUsageDetails.vue'
import {
  getDefaultApiBaseUrl,
  getDefaultAdminToken,
  getDefaultServiceId,
  getDefaultServicesList
} from '../config'
import type {
  TenantLlmUsage,
  ServiceMonthlyReport,
  TenantOption,
  TenantSummary,
  AdminNotification,
  AdminJobName
} from '../types'

const props = withDefaults(
  defineProps<{
    apiBaseUrl?: string
    adminToken?: string
    serviceId?: string
    services?: string[] | string
    tenantsJson?: string | TenantOption[]
    embedded?: boolean
    title?: string
  }>(),
  {
    apiBaseUrl: '',
    adminToken: '',
    serviceId: 'itcp-service',
    services: () => ['itcp-service', 'crm-service', 'search-service'],
    tenantsJson: () => [],
    embedded: false,
    title: 'LLM Gateway (Kura) 運用コンソール'
  }
)

function getInitialServicesList(): string[] {
  const saved = readKanmonStorage('kura_ui_services_list')
  if (saved) {
    try {
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    } catch {
      // ignore invalid JSON
    }
  }
  if (props.services) {
    const arr = Array.isArray(props.services)
      ? props.services.map((s) => String(s).trim()).filter(Boolean)
      : props.services.split(',').map((s) => s.trim()).filter(Boolean)
    if (arr.length > 0) return arr
  }
  const defaultList = getDefaultServicesList()
  return props.serviceId && !defaultList.includes(props.serviceId)
    ? [props.serviceId, ...defaultList]
    : defaultList
}

const currentServicesList = ref<string[]>(getInitialServicesList())
const alert = useKanmonAlert()
const action = useKanmonAction(alert)

const client = new KuraApiClient()

const connection = useKanmonConnection({
  storagePrefix: 'kura_ui_',
  fields: {
    apiBaseUrl: {
      storageKey: 'api_base_url',
      prop: () => props.apiBaseUrl,
      defaultValue: getDefaultApiBaseUrl()
    },
    adminToken: {
      storageKey: 'admin_token',
      prop: () => props.adminToken,
      defaultValue: getDefaultAdminToken()
    }
  },
  async onApply(vals) {
    client.setBaseUrl(vals.apiBaseUrl)
    client.setAdminToken(vals.adminToken)
    await fetchAllData()
  },
  async onTest(vals) {
    const temp = new KuraApiClient({ baseUrl: vals.apiBaseUrl, adminToken: vals.adminToken })
    const health = await temp.getHealth()
    return { ok: true, message: `接続成功 (Status: ${health.status ?? 'ok'}, DB: ${health.database ?? 'ok'})` }
  }
})

client.setBaseUrl(connection.values.apiBaseUrl)
client.setAdminToken(connection.values.adminToken)

const connectionFields = computed<KanmonConnectionField[]>(() => [
  {
    key: 'apiBaseUrl',
    label: 'API Base URL',
    placeholder: getDefaultApiBaseUrl() || '例: http://localhost:8080 (空で同一オリジン)',
    description: '空文字の場合は同一オリジン / リバースプロキシ経由で接続します。'
  },
  {
    key: 'adminToken',
    label: '管理者 API キー (ADMIN_API_KEY)',
    type: 'password',
    placeholder: 'Bearer / X-Admin-Secret トークン',
    hint: connection.values.adminToken ? '設定済' : '未設定'
  }
])

const parsedTenants = computed<TenantOption[]>(() => parseTenantsJson(props.tenantsJson))

const tenantUsages = ref<TenantLlmUsage[]>([])
const serviceReportsMap = ref<Record<string, ServiceMonthlyReport>>({})
const activeTab = ref('usage')

const notifications = ref<AdminNotification[]>([])
const notificationLimit = ref(20)
const isLoadingNotifications = ref(false)
const runningJob = ref<AdminJobName | null>(null)

const alertNotificationsCount = computed(() =>
  notifications.value.filter((n) => n.is_alert || n.type === 'alert').length
)

const consoleTabs = computed(() => [
  { id: 'usage', label: 'クォータ & 消費一覧', icon: Users },
  {
    id: 'operations',
    label: '通知 & バッチ運用',
    icon: Bell,
    ...(alertNotificationsCount.value > 0
      ? { badge: alertNotificationsCount.value, badgeTone: 'danger' as const }
      : {})
  },
  { id: 'system', label: 'システム仕様 & ルーティング', icon: Sliders }
])

const systemFeatures: KanmonFeatureItem[] = [
  {
    title: 'マルチプロトコル LLM プロキシ',
    description: 'OpenAI 互換 (/v1/chat/completions, /v1/embeddings)、Anthropic Messages (/v1/messages)、Realtime WebSocket に対応し、テナント別のリアルタイムトークン計測とコスト換算を行います。',
    icon: Layers,
    accent: 'indigo'
  },
  {
    title: '2階層クレジット制御 & アトミック集計',
    description: 'サービス全体の総上限（親枠）とテナント個別上限（子枠）の2段階でクォータを制御。DynamoDB / Cosmos DB / Firestore / SQLite / Valkey の各バックエンドで高並列安全なアトミック集計を実施します。',
    icon: Zap,
    accent: 'cyan'
  },
  {
    title: 'ストリーミング & ライフサイクル運用',
    description: 'SSE ストリーミングのチャンク単位トークン計測に加え、解約時のテナント・サービス物理削除 API、カウンタ即時補正バッチ、アプリ内通知による運用自動化を備えています。',
    icon: Server,
    accent: 'emerald'
  }
]

const tableColumns: KanmonTableColumn[] = [
  { key: 'service_id', label: 'サービス ID' },
  { key: 'tenant', label: '対象 / テナント' },
  { key: 'scope', label: '種別' },
  { key: 'billing_type', label: '課金プラン' },
  { key: 'limit', label: 'クォータ上限 (USD)', align: 'right', mono: true },
  { key: 'tokens', label: '総トークン数', align: 'right', mono: true },
  { key: 'cost', label: '当月推計コスト', align: 'right', mono: true },
  { key: 'status', label: '状態', align: 'center' },
  { key: 'actions', label: '操作', align: 'right' }
]

const deleteTarget = ref<TenantLlmUsage | null>(null)
const isDeleting = ref(false)

async function confirmDelete() {
  const target = deleteTarget.value
  if (!target) return
  const svc = target.service_id || ''
  if (!svc) {
    alert.error('削除対象のサービスIDが不明です。')
    return
  }

  isDeleting.value = true
  try {
    if (target.is_service_level) {
      await client.deleteService(svc)
      currentServicesList.value = currentServicesList.value.filter((s) => s !== svc)
      writeKanmonStorage('kura_ui_services_list', JSON.stringify(currentServicesList.value))
      if (serviceFilter.value === svc) serviceFilter.value = 'all'
      alert.success(`サービス「${svc}」および配下テナントの全データを物理削除しました。`)
    } else {
      await client.deleteTenant(svc, target.tenant_id)
      alert.success(`テナント「${target.tenant_id}」（サービス: ${svc}）の全データを物理削除しました。`)
    }
    if (expandedRowKey.value === getRowKey(target)) expandedRowKey.value = null
    deleteTarget.value = null
    await fetchAllData()
  } catch (err: unknown) {
    alert.error(`削除に失敗しました: ${err instanceof Error ? err.message : String(err)}`)
  } finally {
    isDeleting.value = false
  }
}

async function fetchNotifications() {
  isLoadingNotifications.value = true
  try {
    notifications.value = await client.listNotifications(notificationLimit.value)
  } catch (err: unknown) {
    alert.error(`通知一覧の取得に失敗しました: ${err instanceof Error ? err.message : String(err)}`)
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
    alert.success(`${adminJobLabels[jobName]}が完了しました: ${res.message || res.status}`)
    await Promise.all([
      client.listNotifications(notificationLimit.value).then((list) => {
        notifications.value = list
      }).catch(() => {}),
      fetchAllData()
    ])
  } catch (err: unknown) {
    alert.error(`${adminJobLabels[jobName]}に失敗しました: ${err instanceof Error ? err.message : String(err)}`)
  } finally {
    runningJob.value = null
  }
}

function getRecentMonthsJST(count = 12): string[] {
  const jstDate = new Date(Date.now() + 9 * 60 * 60 * 1000)
  const baseYear = jstDate.getUTCFullYear()
  const baseMonth = jstDate.getUTCMonth()
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(baseYear, baseMonth - i, 1))
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  })
}

const monthOptions = getRecentMonthsJST(12)
const selectedMonth = ref<string>(monthOptions[0])
const serviceFilter = ref<string>('all')
const scopeFilter = ref<'all' | 'service' | 'tenant'>('all')
const currentPage = ref(1)
const pageSize = ref(10)

const expandedRowKey = ref<string | null>(null)
function getRowKey(item: TenantLlmUsage): string {
  return item.is_service_level
    ? `${item.service_id || 'svc'}::__service__`
    : `${item.service_id || 'svc'}::${item.tenant_id}`
}
function toggleRow(key: string) {
  expandedRowKey.value = expandedRowKey.value === key ? null : key
}

const showQuotaModal = ref(false)
const quotaModalMode = ref<'edit_service' | 'edit_tenant' | 'create'>('create')
const isCustomService = ref(false)
const quotaForm = ref<Record<string, any>>({
  scope: 'service',
  service_id: '',
  tenant_id: '',
  cost_limit: 0,
  billing_type: 'capped'
})

const quotaModalTitle = computed(() =>
  quotaModalMode.value === 'edit_service'
    ? '親枠（サービス全体）上限設定'
    : quotaModalMode.value === 'edit_tenant'
      ? 'テナント個別枠 上限設定'
      : 'クォータ・上限設定の登録'
)

const quotaModalSubtitle = computed(() =>
  quotaModalMode.value === 'edit_service'
    ? 'サービス配下全体の共通総上限クレジットを更新します'
    : quotaModalMode.value === 'edit_tenant'
      ? `テナント「${quotaForm.value.tenant_id}」の個別クレジット枠を更新します`
      : '親枠または個別テナント枠を新たに登録・設定します'
)

const quotaFormFields = computed<KanmonFormFieldSchema[]>(() => [
  {
    key: 'scope',
    label: '登録種別 (スコープ)',
    type: 'segment',
    required: true,
    options: [
      { value: 'service', label: '親枠 (サービス全体)' },
      { value: 'tenant', label: '個別枠 (テナント)' }
    ],
    description: quotaForm.value.scope === 'service'
      ? 'サービス配下の全テナントに適用される総上限（親枠）を設定します。'
      : '特定テナントに適用される個別上限（子枠）を設定します。',
    visible: () => quotaModalMode.value === 'create'
  },
  {
    key: 'service_id',
    label: '対象サービス (Service ID)',
    type: quotaModalMode.value !== 'create' ? 'readonly' : isCustomService.value ? 'text' : 'select',
    required: true,
    readonlyBadge: '※固定（変更不可）',
    readonlyTone: 'indigo',
    placeholder: '例: notification-service, auth-service, order-api',
    description: quotaModalMode.value === 'create' && isCustomService.value
      ? '※ 未登録の新しいサービス識別子を事前登録します。保存後に管理対象サービスへ自動追加されます。'
      : undefined,
    options: [
      ...currentServicesList.value.map((s) => ({ value: s, label: s })),
      { value: '__new__', label: '＋ 新しいサービスIDを直接入力...' }
    ],
    labelAction: quotaModalMode.value === 'create'
      ? {
          label: isCustomService.value ? '← 登録済み一覧から選択' : '＋ 新規サービスIDを入力',
          onClick: (vals) => {
            isCustomService.value = !isCustomService.value
            vals.service_id = isCustomService.value ? '' : (currentServicesList.value[0] || getDefaultServiceId())
          }
        }
      : undefined,
    onChange: (val, vals) => {
      if (val === '__new__') {
        isCustomService.value = true
        vals.service_id = ''
      }
    }
  },
  {
    key: 'tenant_id',
    label: '対象テナント (Tenant ID)',
    type:
      quotaModalMode.value === 'edit_service' ||
      (quotaModalMode.value === 'create' && quotaForm.value.scope === 'service') ||
      quotaModalMode.value === 'edit_tenant'
        ? 'readonly'
        : 'text',
    required: quotaModalMode.value === 'create' && quotaForm.value.scope === 'tenant',
    readonlyDisplay:
      quotaModalMode.value === 'edit_tenant' ? quotaForm.value.tenant_id : 'サービス全体（親枠）',
    readonlyBadge:
      quotaModalMode.value === 'edit_tenant' ? '※固定（変更不可）' : 'テナント指定なし',
    readonlyTone: quotaModalMode.value === 'edit_tenant' ? 'cyan' : 'indigo',
    placeholder: '例: tenant-a, tenant-finance, tenant-marketing',
    description: quotaModalMode.value === 'create' && quotaForm.value.scope === 'tenant'
      ? '個別上限を設定するテナントの識別子を入力してください。'
      : undefined
  },
  {
    key: 'cost_limit',
    label: '月次コスト上限 (USD, 0 = 無制限)',
    type: 'number',
    min: 0,
    step: '0.01'
  },
  {
    key: 'billing_type',
    label: '課金モード',
    type: 'select',
    options: [
      { value: 'capped', label: 'Capped (上限到達時に 429 遮断)' },
      { value: 'pay_as_you_go', label: 'Pay As You Go (従量課金)' }
    ]
  }
])

function openQuotaModal(item?: TenantLlmUsage) {
  isCustomService.value = false
  if (item) {
    quotaModalMode.value = item.is_service_level ? 'edit_service' : 'edit_tenant'
    quotaForm.value = {
      scope: item.is_service_level ? 'service' : 'tenant',
      service_id: item.service_id || (currentServicesList.value[0] || getDefaultServiceId()),
      tenant_id: item.is_service_level ? '' : item.tenant_id,
      cost_limit: item.service_cost_limit_usd || 0,
      billing_type: item.billing_type === 'capped' ? 'capped' : 'pay_as_you_go'
    }
  } else {
    quotaModalMode.value = 'create'
    quotaForm.value = {
      scope: scopeFilter.value === 'tenant' ? 'tenant' : 'service',
      service_id: serviceFilter.value !== 'all' ? serviceFilter.value : (currentServicesList.value[0] || getDefaultServiceId()),
      tenant_id: '',
      cost_limit: 500,
      billing_type: 'capped'
    }
  }
  showQuotaModal.value = true
}

async function submitUpdateQuota() {
  const svc = String(quotaForm.value.service_id || '').trim()
  if (!svc) {
    alert.error('サービスIDを指定してください。')
    return
  }
  const isServiceLevel =
    quotaModalMode.value === 'edit_service' ||
    (quotaModalMode.value === 'create' && quotaForm.value.scope === 'service')
  const tenant = isServiceLevel ? '' : String(quotaForm.value.tenant_id || '').trim()
  if (!isServiceLevel && !tenant) {
    alert.error('個別枠を設定する場合はテナントIDを入力してください。')
    return
  }

  await action.run(
    async () => {
      await client.updateLimits({
        service_id: svc,
        tenant_id: isServiceLevel ? undefined : tenant,
        cost_limit: Number(quotaForm.value.cost_limit),
        billing_type: quotaForm.value.billing_type
      })
      if (!currentServicesList.value.includes(svc)) {
        currentServicesList.value.push(svc)
        writeKanmonStorage('kura_ui_services_list', JSON.stringify(currentServicesList.value))
      }
      showQuotaModal.value = false
    },
    {
      successMessage: isServiceLevel
        ? `サービス「${svc}」の親枠クレジット上限を更新しました。`
        : `テナント「${tenant}」（サービス: ${svc}）の個別クレジット上限を更新しました。`,
      errorPrefix: '上限更新に失敗しました',
      onSuccess: () => fetchAllData()
    }
  )
}

const activeTenantsCount = computed(() => tenantUsages.value.filter((t) => !t.is_service_level).length)
const aggregateTotalTokens = computed(() =>
  tenantUsages.value.filter((t) => !t.is_service_level).reduce((s, t) => s + (t.total_tokens || 0), 0)
)
const aggregateTotalCostUSD = computed(() =>
  tenantUsages.value.filter((t) => !t.is_service_level).reduce((s, t) => s + (t.service_total_cost_usd || 0), 0)
)
const exceededTenantsCount = computed(() => tenantUsages.value.filter((t) => t.is_quota_exceeded).length)
const totalServiceCostLimit = computed(() =>
  Object.values(serviceReportsMap.value).reduce((sum, rep) => sum + (rep.cost_limit || 0), 0)
)

const consoleStats = computed<KanmonStatItem[]>(() => [
  { label: '連携サービス & テナント', value: activeTenantsCount.value, unit: 'テナント', description: `対象サービス: ${currentServicesList.value.length} 件`, accent: 'indigo', icon: Users },
  { label: '全社総消費トークン', value: aggregateTotalTokens.value.toLocaleString(), unit: 'tokens', description: 'Prompt & Completion 累計', accent: 'cyan', icon: Zap },
  { label: '当月総推計コスト', value: formatUsd(aggregateTotalCostUSD.value), unit: 'USD', description: `親枠合算上限: ${totalServiceCostLimit.value > 0 ? formatUsd(totalServiceCostLimit.value, 2) : '無制限'}`, accent: 'emerald', icon: DollarSign },
  { label: 'クォータ超過件数', value: exceededTenantsCount.value, unit: '社', description: '429 Rate Limit 発動中', accent: 'amber', icon: AlertTriangle }
])

const filteredTenantUsages = computed(() =>
  tenantUsages.value.filter((t) => {
    if (serviceFilter.value !== 'all' && t.service_id !== serviceFilter.value) return false
    if (scopeFilter.value === 'service' && !t.is_service_level) return false
    if (scopeFilter.value === 'tenant' && t.is_service_level) return false
    return true
  })
)

const paginatedTenantUsages = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return filteredTenantUsages.value.slice(start, start + pageSize.value)
})

watch([serviceFilter, scopeFilter, pageSize], () => {
  currentPage.value = 1
})

async function fetchAllData() {
  await action.run(
    async () => {
      await client.checkHealth()
      const [serverServices, serverNotifications] = await Promise.all([
        client.listServices().catch(() => []),
        client.listNotifications(notificationLimit.value).catch(() => [])
      ])
      notifications.value = serverNotifications
      if (serverServices.length > 0) {
        for (const s of serverServices) {
          if (!currentServicesList.value.includes(s.service_id)) {
            currentServicesList.value.push(s.service_id)
          }
        }
        writeKanmonStorage('kura_ui_services_list', JSON.stringify(currentServicesList.value))
      }

      const allResults: TenantLlmUsage[] = []
      const reports: Record<string, ServiceMonthlyReport> = {}

      await Promise.all(
        currentServicesList.value.map(async (svc) => {
          try {
            const [rep, registeredTenants] = await Promise.all([
              client.fetchServiceReport(svc, selectedMonth.value).catch(() => null),
              client.listTenants(svc).catch(() => [])
            ])
            if (rep) reports[svc] = rep

            const costLimit = rep?.cost_limit || 0
            const totalCost = rep?.total_cost_usd || 0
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
              is_quota_exceeded: costLimit > 0 && totalCost >= costLimit,
              is_service_level: true,
              models: rep?.models
            })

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

            const tenantOptions: TenantOption[] = Array.from(tenantMap.entries()).map(([id, name]) => ({ id, name }))
            if (tenantOptions.length > 0) {
              const list = await client.fetchAllTenantsUsage(tenantOptions, svc)
              allResults.push(
                ...list.map((row) => {
                  const reg = registeredTenantMap.get(row.tenant_id)
                  const repTenant = rep?.tenants?.[row.tenant_id]
                  const tLimit = reg ? reg.cost_limit : row.service_cost_limit_usd
                  const tCost = row.service_total_cost_usd > 0 ? row.service_total_cost_usd : (repTenant?.total_cost_usd || 0)
                  const tTokens = row.total_tokens > 0 ? row.total_tokens : (repTenant?.total_tokens || 0)
                  const remaining = tLimit > 0 ? Math.max(0, tLimit - tCost) : -1
                  return {
                    ...row,
                    billing_type: reg?.billing_type || row.billing_type,
                    service_cost_limit_usd: tLimit,
                    service_total_cost_usd: tCost,
                    service_remaining_cost_usd: remaining,
                    tenant_remaining_cost_usd: remaining,
                    total_tokens: tTokens
                  }
                })
              )
            }
          } catch (e) {
            console.error(`Fetch data for service ${svc} failed:`, e)
          }
        })
      )

      serviceReportsMap.value = reports
      tenantUsages.value = allResults
    },
    { errorPrefix: 'データ取得に失敗しました', retryable: true }
  )
}

onMounted(() => {
  fetchAllData()
})
</script>

<template>
  <KanmonConsoleShell
    v-model:active-tab="activeTab"
    :title="title"
    subtitle="全テナント横断のトークン消費計測 (KuraUsage)・推計コスト・月次クォータ監視"
    badge="Kura Connected"
    badge-tone="emerald"
    badge-pulse
    accent="indigo"
    :embedded="embedded"
    :loading="action.isLoading.value"
    :tabs="consoleTabs"
    :stats="consoleStats"
    :alert="alert.alert.value"
    :connection="connection"
    :connection-fields="connectionFields"
    connection-title="Kura 接続先設定"
    connection-subtitle="API Base URL と管理者キーを設定します"
    @refresh="fetchAllData"
    @dismiss-alert="alert.clear"
    @retry-alert="fetchAllData"
    @connection-saved="alert.success('接続先設定を更新しました。')"
    @connection-reset="alert.success('設定を初期値に戻しました。')"
  >
    <template #icon><Cpu class="w-6 h-6" /></template>

    <div v-if="activeTab === 'usage'" class="space-y-4">
      <KanmonFilterBar>
        <div class="flex items-center gap-2 text-xs text-slate-300">
          <Layers class="w-4 h-4 text-indigo-400" />
          <KanmonSelect id="kura-service-filter" v-model="serviceFilter" size="small" class="w-auto">
            <option value="all">すべてのサービス (全 {{ tenantUsages.length }} 件)</option>
            <option v-for="svc in currentServicesList" :key="svc" :value="svc">{{ svc }}</option>
          </KanmonSelect>
        </div>

        <KanmonSelect
          id="kura-month-filter"
          v-model="selectedMonth"
          size="small"
          class="w-auto"
          @change="fetchAllData"
        >
          <option v-for="(m, idx) in monthOptions" :key="m" :value="m">
            {{ idx === 0 ? `${m} (当月)` : m }}
          </option>
        </KanmonSelect>

        <div class="inline-flex items-center gap-1 bg-slate-950 p-0.5 rounded-xl border border-slate-800">
          <KanmonButton
            v-for="s in [
              { key: 'all', label: 'すべて' },
              { key: 'service', label: '親枠' },
              { key: 'tenant', label: '個別枠' }
            ]"
            :key="s.key"
            size="small"
            :variant="scopeFilter === s.key ? 'primary' : 'quiet'"
            @click="scopeFilter = s.key as any"
          >
            {{ s.label }}
          </KanmonButton>
        </div>

        <template #actions>
          <KanmonButton variant="primary" size="small" @click="openQuotaModal()">
            <Plus class="w-3.5 h-3.5" />
            <span>クォータ・上限設定</span>
          </KanmonButton>
        </template>
      </KanmonFilterBar>

      <KanmonDataTable
        title="クォータ設定 & 利用実績一覧"
        subtitle="行をクリックすると詳細内訳を展開します"
        :count="filteredTenantUsages.length"
        :columns="tableColumns"
        :rows="paginatedTenantUsages"
        :row-key="getRowKey"
        empty-message="該当するレコードは見つかりませんでした。"
        expandable
        :expanded-key="expandedRowKey"
        @toggle-expand="(key) => toggleRow(key)"
      >
        <template #icon><Users class="w-4 h-4 text-indigo-400" /></template>

        <template #cell-service_id="{ row }">
          <KanmonBadge tone="indigo" mono>{{ row.service_id || 'default' }}</KanmonBadge>
        </template>

        <template #cell-tenant="{ row }">
          <div class="font-bold text-white">{{ row.tenant_name }}</div>
          <div v-if="!row.is_service_level" class="text-[10px] font-mono text-slate-500">{{ row.tenant_id }}</div>
        </template>

        <template #cell-scope="{ row }">
          <KanmonBadge :tone="row.is_service_level ? 'indigo' : 'neutral'">
            {{ row.is_service_level ? '親枠 (サービス)' : '個別枠 (テナント)' }}
          </KanmonBadge>
        </template>

        <template #cell-billing_type="{ row }">
          <KanmonBadge :tone="row.billing_type === 'capped' ? 'amber' : 'cyan'" mono uppercase>
            {{ row.billing_type === 'capped' ? 'Capped' : 'Pay As You Go' }}
          </KanmonBadge>
        </template>

        <template #cell-limit="{ row }">
          <span v-if="row.service_cost_limit_usd > 0" class="text-white font-bold">
            {{ formatUsd(row.service_cost_limit_usd, 2) }}
          </span>
          <span v-else class="text-slate-500">無制限</span>
        </template>

        <template #cell-tokens="{ row }">
          {{ row.total_tokens.toLocaleString() }}
        </template>

        <template #cell-cost="{ row }">
          <span class="text-emerald-400 font-bold">{{ formatUsd(row.service_total_cost_usd) }}</span>
        </template>

        <template #cell-status="{ row }">
          <KanmonBadge :tone="row.is_quota_exceeded ? 'rose' : 'emerald'" variant="pill">
            {{ row.is_quota_exceeded ? '超過 (429)' : '正常' }}
          </KanmonBadge>
        </template>

        <template #cell-actions="{ row }">
          <div class="inline-flex items-center justify-end gap-1.5" @click.stop>
            <KanmonButton variant="secondary" size="small" @click="openQuotaModal(row)">
              設定変更
            </KanmonButton>
            <KanmonButton
              variant="danger"
              size="small"
              :title="row.is_service_level ? 'サービス全体のデータを物理削除' : 'テナント個別データを物理削除'"
              @click="deleteTarget = row"
            >
              <Trash2 class="w-3 h-3" />
            </KanmonButton>
          </div>
        </template>

        <template #expanded="{ row }">
          <KuraUsageDetails :usage="row" />
        </template>

        <template #footer>
          <KanmonPagination
            mode="offset"
            :page-size="pageSize"
            :page-size-options="[10, 20, 50]"
            :item-count="paginatedTenantUsages.length"
            :total-count="filteredTenantUsages.length"
            :current-page="currentPage"
            accent="indigo"
            @update:page-size="(s) => (pageSize = s)"
            @prev="currentPage--"
            @next="currentPage++"
            @go-to-page="(p) => (currentPage = p)"
          />
        </template>
      </KanmonDataTable>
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

    <KanmonFeatureGrid v-if="activeTab === 'system'" :items="systemFeatures" :columns="3" />

    <KanmonFormModal
      v-model:values="quotaForm"
      :open="showQuotaModal"
      :title="quotaModalTitle"
      :subtitle="quotaModalSubtitle"
      :fields="quotaFormFields"
      :loading="action.isLoading.value"
      submit-label="設定を保存"
      @close="showQuotaModal = false"
      @submit="submitUpdateQuota"
    />

    <KanmonConfirmDialog
      :open="deleteTarget !== null"
      :title="deleteTarget?.is_service_level ? 'サービス全データの物理削除' : 'テナントデータの物理削除'"
      subtitle="この操作は取り消せません"
      :description="deleteTarget?.is_service_level
        ? 'サービス親枠設定、カタログ、配下の全テナント設定および全利用実績・カウンターを完全に物理削除します。'
        : '該当テナントの個別設定、カタログ、月次利用実績・カウンターを完全に物理削除します。'"
      variant="danger"
      confirm-label="完全に削除する"
      loading-label="削除中..."
      :loading="isDeleting"
      :details="deleteTarget ? [
        { label: '対象サービス', value: deleteTarget.service_id || '', tone: 'indigo' },
        ...(!deleteTarget.is_service_level ? [{ label: '対象テナント', value: deleteTarget.tenant_id, tone: 'cyan' as const }] : [])
      ] : []"
      @close="deleteTarget = null"
      @confirm="confirmDelete"
    >
      <template #icon><Trash2 class="w-4 h-4 text-rose-400" /></template>
    </KanmonConfirmDialog>
  </KanmonConsoleShell>
</template>

<style>
@import '../styles/main.css';
</style>

