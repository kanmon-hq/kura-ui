<script setup lang="ts">
import { computed } from 'vue'
import { KanmonKeyValue, KanmonProgress, formatUsd } from '@kanmon-hq/kanmon-ui'
import type { KanmonKeyValueItem } from '@kanmon-hq/kanmon-ui'
import type { ModelUsage, TenantLlmUsage } from '../types'

const props = defineProps<{
  usage: TenantLlmUsage
}>()

const modelBreakdown = computed(() => {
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

const tokenItems = computed<KanmonKeyValueItem[]>(() => {
  const total = props.usage.total_tokens
  const pct = (v: number) => (total > 0 ? ` (${Math.round((v / total) * 100)}%)` : '')
  return [
    { label: 'Prompt', value: `${props.usage.prompt_tokens.toLocaleString()}${pct(props.usage.prompt_tokens)}`, tone: 'indigo' },
    { label: 'Completion', value: `${props.usage.completion_tokens.toLocaleString()}${pct(props.usage.completion_tokens)}`, tone: 'cyan' }
  ]
})

const quotaItems = computed<KanmonKeyValueItem[]>(() => [
  { label: '設定上限', value: props.usage.service_cost_limit_usd > 0 ? formatUsd(props.usage.service_cost_limit_usd, 2) : '無制限 (従量課金)' },
  { label: '当月利用済コスト', value: formatUsd(props.usage.service_total_cost_usd), tone: 'emerald' },
  {
    label: '残り利用可能枠',
    value: props.usage.service_cost_limit_usd > 0
      ? formatUsd(Math.max(0, props.usage.service_cost_limit_usd - props.usage.service_total_cost_usd))
      : '無制限',
    tone: 'indigo'
  }
])

const contextItems = computed<KanmonKeyValueItem[]>(() => [
  { label: 'サービス', value: props.usage.service_id || '-', tone: 'indigo' },
  { label: 'テナントID', value: props.usage.tenant_id || '(サービス全体枠のためなし)' },
  { label: '集計対象月', value: props.usage.month || '当月', tone: 'neutral' }
])
</script>

<template>
  <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
    <KanmonKeyValue
      title="トークン種別内訳"
      :subtitle="`${usage.total_tokens.toLocaleString()} tokens`"
      :items="tokenItems"
    >
      <KanmonProgress
        :max="usage.total_tokens"
        :segments="[
          { value: usage.prompt_tokens, accent: 'indigo' },
          { value: usage.completion_tokens, accent: 'cyan' }
        ]"
      />
    </KanmonKeyValue>

    <KanmonKeyValue title="クォータ残枠サマリ" :items="quotaItems" />
    <KanmonKeyValue title="コンテキスト情報" :items="contextItems" />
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
            <span class="text-emerald-400 font-bold">{{ formatUsd(model.costUsd) }}</span>
          </div>
        </div>
        <KanmonProgress :value="model.tokens" :max="usage.total_tokens || model.tokens" accent="indigo" />
      </div>
    </div>
    <p v-else class="text-[11px] text-slate-500">
      モデル別の詳細内訳はまだ記録されていません。
    </p>
  </div>
</template>
