<script setup lang="ts">
import { computed } from 'vue'
import { AlertTriangle, CheckCircle2, RefreshCw, Settings } from '@lucide/vue'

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
  <div v-if="open" class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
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
        <button @click="emit('close')" class="text-slate-400 hover:text-white cursor-pointer text-lg">&times;</button>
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

      <div class="flex items-center justify-between pt-2 border-t border-slate-800">
        <div class="flex items-center gap-2">
          <button
            @click="emit('test')"
            :disabled="isTesting"
            class="px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-indigo-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': isTesting }" />
            <span>接続テスト</span>
          </button>
          <button
            @click="emit('reset')"
            class="px-3 py-2 text-slate-400 hover:text-slate-200 text-xs font-medium cursor-pointer"
          >
            初期値に戻す
          </button>
        </div>
        <div class="flex items-center gap-2">
          <button
            @click="emit('close')"
            class="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
          >
            キャンセル
          </button>
          <button
            @click="emit('save')"
            class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-indigo-600/30 cursor-pointer transition-all"
          >
            保存して接続
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
