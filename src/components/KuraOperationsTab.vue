<script setup lang="ts">
import { Bell, Play, RefreshCw, Zap } from '@lucide/vue'
import {
  KanmonBadge,
  KanmonButton,
  KanmonEmptyState,
  KanmonPanel,
  KanmonSelect,
  formatDateTime
} from '@kanmon-hq/kanmon-ui'
import type { KanmonBadgeTone } from '@kanmon-hq/kanmon-ui'
import type { AdminJobName, AdminNotification } from '../types'

const props = defineProps<{
  notifications: AdminNotification[]
  isLoadingNotifications: boolean
  runningJob: AdminJobName | null
}>()

const notificationLimit = defineModel<number>('notificationLimit', { required: true })

const emit = defineEmits<{
  refreshNotifications: []
  triggerJob: [jobName: AdminJobName]
}>()

const jobs: Array<{
  name: AdminJobName
  title: string
  badge: string
  tone: KanmonBadgeTone
  description: string
  buttonLabel: string
  variant: 'primary' | 'secondary'
}> = [
  {
    name: 'reconcile',
    title: 'カウンタ即時補正',
    badge: 'POST /jobs/reconcile',
    tone: 'cyan',
    description: '集計ストアの実績からコスト管理ストア（Valkey 等）のカウンタを再計算して整合性を補正します。',
    buttonLabel: '補正を実行',
    variant: 'primary'
  },
  {
    name: 'quota_alerts',
    title: '予算アラート判定',
    badge: 'quota_alerts',
    tone: 'amber',
    description: '全サービス・テナントの予算消化率をチェックし、閾値超過時にアプリ内通知を生成します。',
    buttonLabel: 'アラート判定を実行',
    variant: 'secondary'
  },
  {
    name: 'monthly_report',
    title: '月次レポート生成',
    badge: 'monthly_report',
    tone: 'emerald',
    description: '月次利用実績レポートを集計し、通知履歴へサマリを記録します。',
    buttonLabel: 'レポート生成を実行',
    variant: 'secondary'
  }
]

const limitOptions = [
  { value: 20, label: '20 件' },
  { value: 50, label: '50 件' },
  { value: 100, label: '100 件' }
]
</script>

<template>
  <div class="space-y-6">
    <KanmonPanel padding="medium" class="space-y-4">
      <div>
        <h2 class="text-sm font-bold text-white flex items-center gap-2">
          <Zap class="w-4 h-4 text-indigo-400" />
          <span>管理バッチジョブ手動実行</span>
        </h2>
        <p class="text-[11px] text-slate-400 mt-0.5">
          カウンタ補正・予算アラート判定・月次レポート生成を即時トリガーします（Admin API Key 必須）。
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          v-for="job in jobs"
          :key="job.name"
          class="bg-slate-950/70 rounded-xl border border-slate-800 p-4 flex flex-col justify-between gap-3"
        >
          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-xs font-bold text-white">{{ job.title }}</h3>
              <KanmonBadge :tone="job.tone" mono>{{ job.badge }}</KanmonBadge>
            </div>
            <p class="text-[11px] text-slate-400 leading-relaxed">{{ job.description }}</p>
          </div>
          <KanmonButton
            :variant="job.variant"
            size="small"
            block
            :disabled="props.runningJob !== null"
            @click="emit('triggerJob', job.name)"
          >
            <RefreshCw v-if="props.runningJob === job.name" class="w-3.5 h-3.5 animate-spin" />
            <Play v-else class="w-3.5 h-3.5" />
            <span>{{ props.runningJob === job.name ? '実行中...' : job.buttonLabel }}</span>
          </KanmonButton>
        </div>
      </div>
    </KanmonPanel>

    <KanmonPanel padding="none" overflow="hidden">
      <div class="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <Bell class="w-4 h-4 text-indigo-400" />
          <h2 class="text-sm font-bold text-white">アプリ内通知一覧</h2>
          <KanmonBadge tone="neutral" mono>{{ props.notifications.length }} 件</KanmonBadge>
        </div>
        <div class="flex items-center gap-2 text-xs">
          <span class="text-slate-400">取得上限:</span>
          <KanmonSelect
            id="kura-notification-limit"
            v-model.number="notificationLimit"
            name="notificationLimit"
            size="small"
            :options="limitOptions"
            class="w-auto"
            @change="emit('refreshNotifications')"
          />
          <KanmonButton
            variant="secondary"
            size="small"
            :disabled="props.isLoadingNotifications"
            @click="emit('refreshNotifications')"
          >
            <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': props.isLoadingNotifications }" />
            <span>更新</span>
          </KanmonButton>
        </div>
      </div>

      <div v-if="props.notifications.length > 0" class="divide-y divide-slate-800/70">
        <div
          v-for="notification in props.notifications"
          :key="notification.id"
          class="p-4 hover:bg-slate-800/20 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-2"
        >
          <div class="space-y-1 flex-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <KanmonBadge
                :tone="(notification.is_alert || notification.type === 'alert')
                  ? 'rose'
                  : notification.type === 'report'
                    ? 'indigo'
                    : 'neutral'"
                mono
                uppercase
              >
                {{ notification.type || (notification.is_alert ? 'alert' : 'info') }}
              </KanmonBadge>
              <span class="text-xs font-bold text-white">{{ notification.title }}</span>
            </div>
            <p class="text-xs text-slate-300 whitespace-pre-wrap break-words leading-relaxed">
              {{ notification.message }}
            </p>
          </div>
          <span class="text-[11px] font-mono text-slate-500 shrink-0">
            {{ formatDateTime(notification.created_at) }}
          </span>
        </div>
      </div>
      <KanmonEmptyState v-else message="保存されている通知はありません。" compact />
    </KanmonPanel>
  </div>
</template>
