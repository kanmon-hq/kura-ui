<script setup lang="ts">
import { CheckCircle2 } from '@lucide/vue'

interface QuotaForm {
  service_id: string
  tenant_id: string
  cost_limit: number
  billing_type: string
}

const props = defineProps<{
  open: boolean
  mode: 'edit_service' | 'edit_tenant' | 'create'
  services: string[]
  isLoading: boolean
}>()

const form = defineModel<QuotaForm>('form', { required: true })
const newQuotaScope = defineModel<'service' | 'tenant'>('newQuotaScope', { required: true })
const isCustomService = defineModel<boolean>('isCustomService', { required: true })

const emit = defineEmits<{
  close: []
  save: []
}>()
</script>

<template>
  <div v-if="props.open" class="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
    <div class="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
      <div class="flex items-center justify-between border-b border-slate-800 pb-3">
        <div>
          <h3 class="text-base font-bold text-white">
            {{ props.mode === 'edit_service' ? '親枠（サービス全体）上限設定' : props.mode === 'edit_tenant' ? 'テナント個別枠 上限設定' : 'クォータ・上限設定の登録' }}
          </h3>
          <p class="text-xs text-slate-400 mt-0.5">
            {{ props.mode === 'edit_service' ? 'サービス配下全体の共通総上限クレジットを更新します' : props.mode === 'edit_tenant' ? `テナント「${form.tenant_id}」の個別クレジット枠を更新します` : '親枠または個別テナント枠を新たに登録・設定します' }}
          </p>
        </div>
        <button @click="emit('close')" class="text-slate-400 hover:text-white cursor-pointer text-lg">&times;</button>
      </div>

      <div class="space-y-4 text-xs">
        <div v-if="props.mode === 'create'" class="space-y-1.5">
          <label class="block font-semibold text-slate-300">登録種別 (スコープ) <span class="text-rose-400">*</span></label>
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              @click="newQuotaScope = 'service'"
              class="px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer text-center"
              :class="newQuotaScope === 'service'
                ? 'bg-indigo-950 text-indigo-300 border-indigo-600 shadow-md shadow-indigo-950/50'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'"
            >
              親枠 (サービス全体)
            </button>
            <button
              type="button"
              @click="newQuotaScope = 'tenant'"
              class="px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer text-center"
              :class="newQuotaScope === 'tenant'
                ? 'bg-cyan-950 text-cyan-300 border-cyan-600 shadow-md shadow-cyan-950/50'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'"
            >
              個別枠 (テナント)
            </button>
          </div>
          <p class="text-[11px] text-slate-400">
            {{ newQuotaScope === 'service' ? 'サービス配下の全テナントに適用される総上限（親枠）を設定します。' : '特定テナントに適用される個別上限（子枠）を設定します。' }}
          </p>
        </div>

        <div>
          <div class="flex items-center justify-between mb-1">
            <label class="block font-semibold text-slate-300">対象サービス (Service ID) <span class="text-rose-400">*</span></label>
            <button
              v-if="props.mode === 'create'"
              type="button"
              @click="() => {
                isCustomService = !isCustomService
                if (isCustomService) {
                  form.service_id = ''
                } else {
                  form.service_id = props.services[0] || 'itcp-service'
                }
              }"
              class="text-[11px] text-indigo-400 hover:text-indigo-300 font-medium transition-colors cursor-pointer"
            >
              {{ isCustomService ? '← 登録済み一覧から選択' : '＋ 新規サービスIDを入力' }}
            </button>
          </div>

          <div v-if="props.mode !== 'create'" class="px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
            <span class="font-mono text-indigo-300 font-bold text-xs">{{ form.service_id }}</span>
            <span class="text-[10px] text-slate-500 font-medium">※固定（変更不可）</span>
          </div>

          <div v-else-if="!isCustomService">
            <select
              id="kura-quota-service-select"
              name="quotaServiceId"
              v-model="form.service_id"
              @change="() => {
                if (form.service_id === '__new__') {
                  isCustomService = true
                  form.service_id = ''
                }
              }"
              class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-slate-100 font-mono focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option v-for="service in props.services" :key="service" :value="service">
                {{ service }}
              </option>
              <option value="__new__">＋ 新しいサービスIDを直接入力...</option>
            </select>
          </div>

          <div v-else class="space-y-1">
            <input
              id="kura-quota-service-input"
              name="quotaCustomServiceId"
              v-model="form.service_id"
              type="text"
              placeholder="例: notification-service, auth-service, order-api"
              class="w-full bg-slate-950 border border-indigo-500/80 rounded-xl px-3.5 py-2 text-slate-100 font-mono focus:outline-none focus:border-indigo-400 shadow-sm shadow-indigo-500/10"
              autofocus
            />
            <p class="text-[11px] text-indigo-300/80">
              ※ 未登録の新しいサービス識別子を事前登録します。保存後に管理対象サービスへ自動追加されます。
            </p>
          </div>
        </div>

        <div>
          <label class="block font-semibold text-slate-300 mb-1">
            対象テナント (Tenant ID)
            <span v-if="props.mode === 'create' && newQuotaScope === 'tenant'" class="text-rose-400">*</span>
          </label>

          <div v-if="props.mode === 'edit_service'" class="px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-slate-400 text-xs flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-indigo-500"></span>
              <span class="text-indigo-300 font-bold">サービス全体（親枠）</span>
            </div>
            <span class="text-[10px] text-slate-500">テナント指定なし</span>
          </div>

          <div v-else-if="props.mode === 'edit_tenant'" class="px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
            <span class="font-mono text-cyan-300 font-bold text-xs">{{ form.tenant_id }}</span>
            <span class="text-[10px] text-slate-500 font-medium">※固定（変更不可）</span>
          </div>

          <div v-else-if="newQuotaScope === 'service'" class="px-3.5 py-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-slate-400 text-xs flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-indigo-500"></span>
              <span class="text-indigo-300 font-bold">サービス全体（親枠）</span>
            </div>
            <span class="text-[10px] text-slate-500">入力不要（全テナント共通）</span>
          </div>

          <div v-else class="space-y-1">
            <input
              id="kura-quota-tenant-input"
              name="quotaTenantId"
              v-model="form.tenant_id"
              type="text"
              placeholder="例: tenant-a, tenant-finance, tenant-marketing"
              class="w-full bg-slate-950 border border-cyan-700/80 rounded-xl px-3.5 py-2 text-slate-100 font-mono focus:outline-none focus:border-cyan-500"
            />
            <p class="text-[11px] text-cyan-300/80">
              個別上限を設定するテナントの識別子を入力してください。
            </p>
          </div>
        </div>

        <div>
          <label class="block font-semibold text-slate-300 mb-1">月次コスト上限 (USD, 0 = 無制限)</label>
          <input
            id="kura-quota-cost-limit"
            name="quotaCostLimit"
            v-model.number="form.cost_limit"
            type="number"
            step="0.01"
            min="0"
            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-slate-100 font-mono focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label class="block font-semibold text-slate-300 mb-1">課金モード</label>
          <select
            id="kura-quota-billing-type"
            name="quotaBillingType"
            v-model="form.billing_type"
            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-slate-100 focus:outline-none focus:border-indigo-500 cursor-pointer"
          >
            <option value="capped">Capped (上限到達時に 429 遮断)</option>
            <option value="pay_as_you_go">Pay As You Go (従量課金)</option>
          </select>
        </div>
      </div>

      <div class="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
        <button
          @click="emit('close')"
          class="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
        >
          キャンセル
        </button>
        <button
          @click="emit('save')"
          :disabled="props.isLoading"
          class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/30"
        >
          <CheckCircle2 class="w-3.5 h-3.5" />
          <span>設定を保存</span>
        </button>
      </div>
    </div>
  </div>
</template>
