<script setup lang="ts">
/**
 * 同步設置（/admin/system/sync/settings）。
 * 對齊設計稿 PAGE 08：以「設置列表」呈現同步相關的系統設定（衝突原則 / 價格口徑 / 告警 / 保護閾值 / 可見性規則）。
 * 可寫設定需 settings.manage；其餘角色僅可檢視。
 */
import type { SyncSettingsDto } from '~~/shared/cms/sync'
import type { SyncCenter } from '~/composables/useSyncCenter'

const sync = inject<SyncCenter>('sync-state')!

interface FieldIssue {
  field?: string
  message: string
}

const saved = ref<SyncSettingsDto | null>(null)
const loading = ref(true)
const saving = ref(false)
const loadError = ref('')
const saveError = ref('')
const saveMessage = ref('')
const saveIssues = ref<FieldIssue[]>([])

const form = reactive({
  alertUrl: '',
  priceDisplayMode: 'pending_confirm' as 'pending_confirm' | 'confirmed_only',
  maxDropPercent: 30,
  minAbsolute: 20,
  requireCategory: true,
  requirePortalComplete: false
})

function apiError(err: unknown, fallback: string): string {
  const d = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return d?.error?.message || d?.message || fallback
}
function extractIssues(err: unknown): FieldIssue[] {
  const d = (err as { data?: { error?: { fields?: FieldIssue[] } } })?.data
  return Array.isArray(d?.error?.fields) ? d!.error!.fields! : []
}

function applySettings(data: SyncSettingsDto) {
  saved.value = data
  form.alertUrl = data.alertUrl
  form.priceDisplayMode = data.priceDisplayMode
  form.maxDropPercent = Math.round(data.guardrails.maxDropRatio * 100)
  form.minAbsolute = data.guardrails.minAbsolute
  form.requireCategory = data.visibilityRules.requireCategory
  form.requirePortalComplete = data.visibilityRules.requirePortalComplete
}

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ data: SyncSettingsDto }>('/api/admin/settings')
    applySettings(res.data)
    loadError.value = ''
  } catch (err) {
    loadError.value = apiError(err, '載入同步設置失敗')
  } finally {
    loading.value = false
  }
}

async function save() {
  if (!sync.canManage.value) return
  saving.value = true
  saveError.value = ''
  saveMessage.value = ''
  saveIssues.value = []
  try {
    const res = await $fetch<{ data: SyncSettingsDto }>('/api/admin/settings', {
      method: 'PATCH',
      body: {
        alertUrl: form.alertUrl.trim(),
        priceDisplayMode: form.priceDisplayMode,
        guardrails: {
          maxDropRatio: Math.min(1, Math.max(0, form.maxDropPercent / 100)),
          minAbsolute: Math.max(0, Math.round(form.minAbsolute))
        },
        visibilityRules: {
          requireCategory: form.requireCategory,
          requirePortalComplete: form.requirePortalComplete
        }
      }
    })
    applySettings(res.data)
    saveMessage.value = '同步設置已儲存'
    sync.showToast('同步設置已儲存')
  } catch (err) {
    saveError.value = apiError(err, '儲存同步設置失敗')
    saveIssues.value = extractIssues(err)
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="sync-page">
    <div class="sync-page-head">
      <div>
        <h1 class="sync-page-title">同步設置</h1>
        <p class="sync-page-desc">配置資料衝突原則、下架保護、價格口徑、可見性規則與告警通知。</p>
      </div>
      <button
        v-if="sync.canManage.value"
        class="sync-btn sync-btn--primary"
        type="button"
        :disabled="saving || loading"
        @click="save"
      >
        {{ saving ? '儲存中…' : '儲存設置' }}
      </button>
    </div>

    <div v-if="!sync.canManage.value" class="sync-alert sync-alert--info">
      目前帳號僅可檢視；修改同步設置需要「最高管理員」權限。
    </div>
    <div v-if="loadError" class="sync-alert sync-alert--error">{{ loadError }}</div>
    <div v-if="saveError" class="sync-alert sync-alert--error">
      {{ saveError }}
      <ul v-if="saveIssues.length">
        <li v-for="(issue, i) in saveIssues" :key="i">
          <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
        </li>
      </ul>
    </div>
    <div v-if="saveMessage" class="sync-alert sync-alert--ok">{{ saveMessage }}</div>

    <section v-if="!loading || saved" class="sync-card">
      <div class="sync-setting-list">
        <div class="sync-setting-row">
          <div class="sync-setting-main">
            <div class="sync-setting-title">資料衝突處理原則</div>
            <div class="sync-setting-desc">
              核心業務欄位（產品 / 團期 / 報價）一律以「後台收客及管理系統（BPM）」為權威來源覆蓋，CMS 不反向寫入。
            </div>
          </div>
          <div class="sync-setting-control">
            <span class="sync-locked">
              <UIcon name="i-lucide-lock" />
              來源優先（鎖定）
            </span>
          </div>
        </div>

        <div class="sync-setting-row">
          <div class="sync-setting-main">
            <div class="sync-setting-title">價格展示口徑</div>
            <div class="sync-setting-desc">
              決定前台在同步後如何展示團費：待確認期間先顯示待確認，或僅顯示已確認價格。
            </div>
          </div>
          <div class="sync-setting-control">
            <select v-model="form.priceDisplayMode" class="sync-select" :disabled="!sync.canManage.value">
              <option value="pending_confirm">待確認期間顯示「待確認」</option>
              <option value="confirmed_only">僅顯示已確認價格</option>
            </select>
          </div>
        </div>

        <div class="sync-setting-row">
          <div class="sync-setting-main">
            <div class="sync-setting-title">同步異常告警地址</div>
            <div class="sync-setting-desc">
              當同步失敗、被下架保護拒絕或出現校驗錯誤時，向此 Webhook 推送告警。留空則不推送。
            </div>
          </div>
          <div class="sync-setting-control sync-setting-control--wide">
            <input
              v-model="form.alertUrl"
              class="sync-input sync-mono"
              type="url"
              placeholder="https://hooks.example.com/sync-alert"
              :readonly="!sync.canManage.value"
            />
          </div>
        </div>

        <div class="sync-setting-row">
          <div class="sync-setting-main">
            <div class="sync-setting-title">下架保護閾值</div>
            <div class="sync-setting-desc">
              來源條數驟降超過比例，或低於絕對下限時，整次同步將被拒絕，避免誤操作清空線上資料。
            </div>
          </div>
          <div class="sync-setting-control">
            <label class="sync-field">
              <span class="sync-field-hint">驟降比例（%）</span>
              <input v-model.number="form.maxDropPercent" class="sync-input" type="number" min="0" max="100" :readonly="!sync.canManage.value" />
            </label>
            <label class="sync-field">
              <span class="sync-field-hint">絕對下限（筆）</span>
              <input v-model.number="form.minAbsolute" class="sync-input" type="number" min="0" :readonly="!sync.canManage.value" />
            </label>
          </div>
        </div>

        <div class="sync-setting-row">
          <div class="sync-setting-main">
            <div class="sync-setting-title">前台可見性規則</div>
            <div class="sync-setting-desc">滿足條件後，同步入庫的產品才會在網站前台展示。</div>
          </div>
          <div class="sync-setting-control">
            <label class="sync-check">
              <input v-model="form.requireCategory" type="checkbox" :disabled="!sync.canManage.value" />
              <span>必須已映射到網站分類</span>
            </label>
            <label class="sync-check">
              <input v-model="form.requirePortalComplete" type="checkbox" :disabled="!sync.canManage.value" />
              <span>必須有完整門戶詳情</span>
            </label>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
