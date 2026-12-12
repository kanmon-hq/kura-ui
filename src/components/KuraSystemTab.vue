<script setup lang="ts">
import { Layers, Server, Zap } from '@lucide/vue'
</script>

<template>
  <div class="space-y-6">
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
</template>
