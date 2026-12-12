<script setup lang="ts">
import { computed } from 'vue'
import type { ModelUsage, TenantLlmUsage } from '../types'

const props = defineProps<{
  usage: TenantLlmUsage
}>()

interface ModelBreakdownItem {
  name: string
  tokens: number
  costUsd: number
}

const modelBreakdown = computed<ModelBreakdownItem[]>(() => {
  if (!props.usage.models) return []
  return Object.entries(props.usage.models)
    .map(([name, value]: [string, ModelUsage]) => ({
      name,
      tokens: value?.tokens ?? value?.total_tokens ?? 0,
      costUsd: value?.cost_usd ?? value?.cost ?? 0
    }))
    .filter((item) => item.tokens > 0 || item.costUsd > 0)
    .sort((a, b) => (b.costUsd !== a.costUsd ? b.costUsd - a.costUsd : b.tokens - a.tokens))
})
</script>

<template>
  <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
    <div class="bg-slate-900/80 p-3 rounded-xl border border-slate-800/80 space-y-2">
      <div class="flex items-center justify-between text-slate-400 font-semibold text-[11px]">
        <span>トークン種別内訳</span>
        <span class="font-mono text-white">{{ usage.total_tokens.toLocaleString() }} tokens</span>
      </div>
      <div class="flex justify-between text-[11px]">
        <span class="text-slate-400">Prompt:</span>
        <span class="font-mono text-indigo-300 font-bold">
          {{ usage.prompt_tokens.toLocaleString() }}
          <span v-if="usage.total_tokens > 0">({{ Math.round((usage.prompt_tokens / usage.total_tokens) * 100) }}%)</span>
        </span>
      </div>
      <div class="flex justify-between text-[11px]">
        <span class="text-slate-400">Completion:</span>
        <span class="font-mono text-cyan-300 font-bold">
          {{ usage.completion_tokens.toLocaleString() }}
          <span v-if="usage.total_tokens > 0">({{ Math.round((usage.completion_tokens / usage.total_tokens) * 100) }}%)</span>
        </span>
      </div>
      <div class="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden flex">
        <div
          class="bg-indigo-500 h-full"
          :style="{ width: `${usage.total_tokens > 0 ? (usage.prompt_tokens / usage.total_tokens) * 100 : 0}%` }"
        ></div>
        <div
          class="bg-cyan-500 h-full"
          :style="{ width: `${usage.total_tokens > 0 ? (usage.completion_tokens / usage.total_tokens) * 100 : 0}%` }"
        ></div>
      </div>
    </div>

    <div class="bg-slate-900/80 p-3 rounded-xl border border-slate-800/80 space-y-2">
      <div class="text-slate-400 font-semibold text-[11px]">クォータ残枠サマリ</div>
      <div class="flex justify-between text-[11px]">
        <span class="text-slate-400">設定上限:</span>
        <span class="font-mono text-white font-bold">
          {{ usage.service_cost_limit_usd > 0 ? `$${usage.service_cost_limit_usd.toFixed(2)}` : '無制限 (従量課金)' }}
        </span>
      </div>
      <div class="flex justify-between text-[11px]">
        <span class="text-slate-400">当月利用済コスト:</span>
        <span class="font-mono text-emerald-400 font-bold">${{ usage.service_total_cost_usd.toFixed(4) }}</span>
      </div>
      <div class="flex justify-between text-[11px]">
        <span class="text-slate-400">残り利用可能枠:</span>
        <span class="font-mono text-indigo-300 font-bold">
          {{ usage.service_cost_limit_usd > 0 ? `$${Math.max(0, usage.service_cost_limit_usd - usage.service_total_cost_usd).toFixed(4)}` : '無制限' }}
        </span>
      </div>
    </div>

    <div class="bg-slate-900/80 p-3 rounded-xl border border-slate-800/80 space-y-2">
      <div class="text-slate-400 font-semibold text-[11px]">コンテキスト情報</div>
      <div class="flex justify-between text-[11px]">
        <span class="text-slate-400">サービス:</span>
        <span class="font-mono text-indigo-300">{{ usage.service_id }}</span>
      </div>
      <div class="flex justify-between text-[11px]">
        <span class="text-slate-400">テナントID:</span>
        <span class="font-mono text-slate-300">{{ usage.tenant_id || '(サービス全体枠のためなし)' }}</span>
      </div>
      <div class="flex justify-between text-[11px]">
        <span class="text-slate-400">集計対象月:</span>
        <span class="font-mono text-slate-400">{{ usage.month || '当月' }}</span>
      </div>
    </div>
  </div>

  <div class="mt-4 bg-slate-900/80 p-3.5 rounded-xl border border-slate-800/80 space-y-2.5">
    <div class="flex items-center justify-between text-[11px]">
      <span class="text-slate-300 font-semibold">モデル別消費内訳 (Chat / Messages / Embeddings)</span>
      <span class="text-slate-500 font-mono">{{ modelBreakdown.length }} モデル</span>
    </div>
    <div v-if="modelBreakdown.length > 0" class="space-y-2">
      <div v-for="model in modelBreakdown" :key="model.name" class="space-y-1">
        <div class="flex items-center justify-between text-[11px] gap-3">
          <span class="font-mono text-indigo-300 truncate">{{ model.name }}</span>
          <div class="flex items-center gap-3 shrink-0 font-mono">
            <span class="text-slate-300">{{ model.tokens.toLocaleString() }} tokens</span>
            <span class="text-emerald-400 font-bold">${{ model.costUsd.toFixed(4) }}</span>
          </div>
        </div>
        <div class="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
          <div
            class="bg-indigo-500 h-full"
            :style="{ width: `${usage.total_tokens > 0 ? Math.min(100, (model.tokens / usage.total_tokens) * 100) : 100}%` }"
          ></div>
        </div>
      </div>
    </div>
    <p v-else class="text-[11px] text-slate-500">
      モデル別の詳細内訳はまだ記録されていません。
    </p>
  </div>
</template>
