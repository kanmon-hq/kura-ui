<script setup lang="ts">
import { Bell, Play, RefreshCw, Zap } from '@lucide/vue'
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

function formatDateTime(iso?: string): string {
  if (!iso) return '-'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString('ja-JP')
}
</script>

<template>
  <div class="space-y-6">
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
            @click="emit('triggerJob', 'reconcile')"
            :disabled="props.runningJob !== null"
            class="w-full py-2 px-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
          >
            <RefreshCw v-if="props.runningJob === 'reconcile'" class="w-3.5 h-3.5 animate-spin" />
            <Play v-else class="w-3.5 h-3.5" />
            <span>{{ props.runningJob === 'reconcile' ? '実行中...' : '補正を実行' }}</span>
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
            @click="emit('triggerJob', 'quota_alerts')"
            :disabled="props.runningJob !== null"
            class="w-full py-2 px-3 bg-slate-800 hover:bg-amber-600 hover:text-white disabled:opacity-50 text-amber-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border border-amber-800/60 transition-all"
          >
            <RefreshCw v-if="props.runningJob === 'quota_alerts'" class="w-3.5 h-3.5 animate-spin" />
            <Play v-else class="w-3.5 h-3.5" />
            <span>{{ props.runningJob === 'quota_alerts' ? '実行中...' : 'アラート判定を実行' }}</span>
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
            @click="emit('triggerJob', 'monthly_report')"
            :disabled="props.runningJob !== null"
            class="w-full py-2 px-3 bg-slate-800 hover:bg-emerald-600 hover:text-white disabled:opacity-50 text-emerald-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border border-emerald-800/60 transition-all"
          >
            <RefreshCw v-if="props.runningJob === 'monthly_report'" class="w-3.5 h-3.5 animate-spin" />
            <Play v-else class="w-3.5 h-3.5" />
            <span>{{ props.runningJob === 'monthly_report' ? '実行中...' : 'レポート生成を実行' }}</span>
          </button>
        </div>
      </div>
    </div>

    <div class="bg-slate-900/60 rounded-2xl border border-slate-800 shadow-xl overflow-hidden">
      <div class="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <Bell class="w-4 h-4 text-indigo-400" />
          <h2 class="text-sm font-bold text-white">アプリ内通知一覧</h2>
          <span class="text-xs text-slate-400 font-mono">({{ props.notifications.length }} 件)</span>
        </div>
        <div class="flex items-center gap-2 text-xs">
          <span class="text-slate-400">取得上限:</span>
          <select
            id="kura-notification-limit"
            name="notificationLimit"
            v-model.number="notificationLimit"
            @change="emit('refreshNotifications')"
            class="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200 focus:outline-none cursor-pointer"
          >
            <option :value="20">20 件</option>
            <option :value="50">50 件</option>
            <option :value="100">100 件</option>
          </select>
          <button
            @click="emit('refreshNotifications')"
            :disabled="props.isLoadingNotifications"
            class="px-3 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer border border-slate-700"
          >
            <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': props.isLoadingNotifications }" />
            <span>更新</span>
          </button>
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
              <span
                class="px-2 py-0.5 rounded-md text-[10px] font-mono uppercase font-bold border"
                :class="(notification.is_alert || notification.type === 'alert')
                  ? 'bg-rose-950/80 text-rose-300 border-rose-800'
                  : notification.type === 'report'
                    ? 'bg-indigo-950/80 text-indigo-300 border-indigo-800'
                    : 'bg-slate-950 text-slate-300 border-slate-700'"
              >
                {{ notification.type || (notification.is_alert ? 'alert' : 'info') }}
              </span>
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
      <div v-else class="py-10 text-center text-xs text-slate-500">
        保存されている通知はありません。
      </div>
    </div>
  </div>
</template>
