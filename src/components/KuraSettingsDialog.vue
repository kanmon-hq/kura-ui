<script setup lang="ts">
import { computed } from 'vue'
import { AlertTriangle, CheckCircle2, RefreshCw, Settings } from '@lucide/vue'
import { KanmonButton, KanmonModal } from '@kanmon-hq/kanmon-ui'

const props = defineProps<{
  open: boolean
  settingsForm: { apiBaseUrl: string; adminKey: string }
  currentAdminKey: string
  defaultEnvBaseUrl: string
  isTesting: boolean
  testResult: { success: boolean; message: string; latencyMs?: number } | null
}>()

const emit = defineEmits<{
  'update:settingsForm': [value: { apiBaseUrl: string; adminKey: string }]
  close: []
  test: []
  reset: []
  save: []
}>()

const apiBaseUrl = computed({
  get: () => props.settingsForm.apiBaseUrl,
  set: (apiBaseUrl: string) => emit('update:settingsForm', { ...props.settingsForm, apiBaseUrl })
})

const adminKey = computed({
  get: () => props.settingsForm.adminKey,
  set: (adminKey: string) => emit('update:settingsForm', { ...props.settingsForm, adminKey })
})
</script>

<template>
  <KanmonModal :open="open" size="medium">
    <template #header>
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2.5">
          <div class="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Settings class="w-5 h-5" />
          </div>
          <div>
            <h3 class="text-base font-bold text-white">接続エンドポイント設定</h3>
            <p class="text-[11px] text-slate-400">Nginx / Tollgate リバースプロキシ・Gateway の接続 URL 変更</p>
          </div>
        </div>
        <button @click="emit('close')" class="text-slate-400 hover:text-white cursor-pointer text-lg">&times;</button>
      </div>
    </template>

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
              v-model="apiBaseUrl"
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
              v-model="adminKey"
              type="password"
              placeholder="X-Admin-API-Key (ADMIN_API_KEY)"
              class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-100 font-mono text-xs placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <p class="text-[11px] text-slate-400 mt-1">
            ※ 利用量取得・上限変更に必要な管理者認証キーです。
          </p>
        </div>

        <div
          v-if="testResult"
          class="p-3 rounded-xl border text-xs"
          :class="testResult.success ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300' : 'bg-rose-950/40 border-rose-800 text-rose-300'"
        >
          <div class="flex items-center gap-2">
            <CheckCircle2 v-if="testResult.success" class="w-4 h-4 text-emerald-400 shrink-0" />
            <AlertTriangle v-else class="w-4 h-4 text-rose-400 shrink-0" />
            <span class="font-bold">{{ testResult.success ? '接続テスト成功' : '接続テスト失敗' }}</span>
            <span v-if="testResult.latencyMs !== undefined" class="text-[10px] opacity-75 font-mono">({{ testResult.latencyMs }}ms)</span>
          </div>
          <p class="mt-1 text-[11px] opacity-90 break-all">{{ testResult.message }}</p>
        </div>
      </div>

    <template #footer>
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <KanmonButton
            @click="emit('test')"
            :disabled="isTesting"
            variant="secondary"
            size="small"
          >
            <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': isTesting }" />
            <span>接続テスト</span>
          </KanmonButton>
          <KanmonButton
            @click="emit('reset')"
            variant="quiet"
            size="small"
          >
            初期値に戻す
          </KanmonButton>
        </div>
        <div class="flex items-center gap-2">
          <KanmonButton
            @click="emit('close')"
            variant="secondary"
            size="small"
          >
            キャンセル
          </KanmonButton>
          <KanmonButton
            @click="emit('save')"
            variant="primary"
            size="small"
          >
            保存して接続
          </KanmonButton>
        </div>
      </div>
    </template>
  </KanmonModal>
</template>
