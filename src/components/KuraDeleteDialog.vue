<script setup lang="ts">
import { RefreshCw, Trash2 } from '@lucide/vue'
import type { TenantLlmUsage } from '../types'

defineProps<{
  target: TenantLlmUsage | null
  isDeleting: boolean
}>()

const emit = defineEmits<{
  close: []
  confirm: []
}>()
</script>

<template>
  <div v-if="target" class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
    <div class="bg-slate-900 border border-rose-900/80 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
      <div class="flex items-center justify-between border-b border-slate-800 pb-3">
        <div class="flex items-center gap-2.5">
          <div class="p-2 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/30">
            <Trash2 class="w-5 h-5" />
          </div>
          <div>
            <h3 class="text-base font-bold text-white">
              {{ target.is_service_level ? 'サービス全データの物理削除' : 'テナントデータの物理削除' }}
            </h3>
            <p class="text-[11px] text-rose-300">この操作は取り消せません</p>
          </div>
        </div>
        <button @click="emit('close')" class="text-slate-400 hover:text-white cursor-pointer text-lg">&times;</button>
      </div>

      <div class="space-y-3 text-xs">
        <div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-slate-400">対象サービス:</span>
            <span class="font-mono font-bold text-indigo-300">{{ target.service_id }}</span>
          </div>
          <div v-if="!target.is_service_level" class="flex items-center justify-between">
            <span class="text-slate-400">対象テナント:</span>
            <span class="font-mono font-bold text-cyan-300">{{ target.tenant_id }}</span>
          </div>
        </div>

        <p class="text-[11px] text-rose-200/90 leading-relaxed bg-rose-950/40 border border-rose-900/60 rounded-xl p-3">
          {{
            target.is_service_level
              ? 'サービス親枠設定、カタログ、配下の全テナント設定および全利用実績・カウンターを完全に物理削除します。'
              : '該当テナントの個別設定、カタログ、月次利用実績・カウンターを完全に物理削除します。'
          }}
        </p>
      </div>

      <div class="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
        <button
          @click="emit('close')"
          :disabled="isDeleting"
          class="px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
        >
          キャンセル
        </button>
        <button
          @click="emit('confirm')"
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
</template>
