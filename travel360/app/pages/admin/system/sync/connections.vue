<script setup lang="ts">
/**
 * 系統連接（/admin/system/sync/connections）。
 * 對齊設計稿 PAGE 02：連線配置（可維護同步來源）+ 已接入端點健康狀態。
 * 維護操作需 settings.manage；查看與測試需 sync.view。
 */
import { SYNC_SOURCE_TYPE_LABELS, type SyncSourceDto } from '~~/shared/cms/sync'
import type { SyncCenter } from '~/composables/useSyncCenter'

const route = useRoute()
const sync = inject<SyncCenter>('sync-state')!

interface FieldIssue {
  level: string
  field: string
  message: string
}

const selectedId = ref('')
const saving = ref(false)
const saveError = ref('')
const saveMessage = ref('')
const saveIssues = ref<FieldIssue[]>([])

const form = reactive({
  name: '',
  frequencyMinutes: '' as number | '',
  staleThresholdMinutes: '' as number | '',
  enabled: true,
  // API
  baseUrl: '',
  tokenEnv: '',
  productsPath: '',
  departuresPath: '',
  portalPath: '',
  incrementalField: '',
  pageSize: '' as number | '',
  cursorParam: '',
  pageParam: '',
  pageSizeParam: '',
  // MySQL
  productsView: '',
  departuresView: '',
  portalView: ''
})

const selected = computed<SyncSourceDto | null>(
  () => sync.sources.value.find(s => s.id === selectedId.value) ?? null
)

function typeLabel(type: string): string {
  return SYNC_SOURCE_TYPE_LABELS[type] || type
}

function apiError(err: unknown, fallback: string): string {
  const d = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return d?.error?.message || d?.message || fallback
}

function extractIssues(err: unknown): FieldIssue[] {
  const d = (err as { data?: { error?: { fields?: FieldIssue[] } } })?.data
  return Array.isArray(d?.error?.fields) ? d!.error!.fields! : []
}

function cfgText(config: Record<string, unknown>, key: string): string {
  const value = config[key]
  return typeof value === 'string' ? value : ''
}

function syncFormFromSource() {
  const s = selected.value
  if (!s) return
  const cfg = s.config ?? {}
  form.name = s.name
  form.frequencyMinutes = s.frequencyMinutes ?? ''
  form.staleThresholdMinutes = s.staleThresholdMinutes ?? ''
  form.enabled = s.enabled
  form.baseUrl = cfgText(cfg, 'baseUrl')
  form.tokenEnv = cfgText(cfg, 'tokenEnv')
  form.productsPath = cfgText(cfg, 'productsPath')
  form.departuresPath = cfgText(cfg, 'departuresPath')
  form.portalPath = cfgText(cfg, 'portalPath')
  form.incrementalField = cfgText(cfg, 'incrementalField')
  form.pageSize = typeof cfg.pageSize === 'number' ? cfg.pageSize : ''
  form.cursorParam = cfgText(cfg, 'cursorParam')
  form.pageParam = cfgText(cfg, 'pageParam')
  form.pageSizeParam = cfgText(cfg, 'pageSizeParam')
  form.productsView = cfgText(cfg, 'productsView')
  form.departuresView = cfgText(cfg, 'departuresView')
  form.portalView = cfgText(cfg, 'portalView')
  saveError.value = ''
  saveMessage.value = ''
  saveIssues.value = []
}

watch(
  () => sync.sources.value,
  (list) => {
    if (!list.length) return
    if (!selectedId.value || !list.some(s => s.id === selectedId.value)) {
      const fromQuery = typeof route.query.sourceId === 'string' ? route.query.sourceId : ''
      selectedId.value =
        list.find(s => s.id === fromQuery)?.id || sync.activeSource.value?.id || list[0]!.id
    }
  },
  { immediate: true }
)

watch(selectedId, () => {
  syncFormFromSource()
})

const authLabel = computed(() => {
  const s = selected.value
  if (!s) return '—'
  if (s.type === 'api') {
    return form.tokenEnv.trim()
      ? `Bearer Token · 環境變數 ${form.tokenEnv.trim()}（不回顯明文）`
      : '未指定憑證環境變數（依接口要求決定是否免鑑權）'
  }
  if (s.type === 'mysql') return 'MySQL 只讀連線 · 環境變數 LEGACY_DB_URL（不回顯明文）'
  return '檔案上傳（無需外部憑證）'
})

async function runTest() {
  if (!selectedId.value) return
  await sync.testConnection(selectedId.value)
}

const testResult = computed(() => {
  const t = sync.lastTest.value
  return t && t.sourceId === selectedId.value ? t : null
})

interface EndpointRow {
  method: string
  path: string
  label: string
  latency: string
  tone: string
  text: string
}

const endpointRows = computed<EndpointRow[]>(() => {
  const s = selected.value
  if (!s) return []
  const t = testResult.value
  if (t && t.endpoints.length) {
    return t.endpoints.map(e => ({
      method: e.method,
      path: e.path,
      label: e.label,
      latency: e.latencyMs !== null ? `${e.latencyMs}ms` : '—',
      tone: e.ok ? 'is-ok' : 'is-error',
      text: e.ok ? (e.httpStatus ? `HTTP ${e.httpStatus}` : e.message) : e.message
    }))
  }
  const cfg = s.config ?? {}
  const rows: EndpointRow[] = []
  if (s.type === 'api') {
    rows.push({
      method: 'GET',
      path: cfgText(cfg, 'productsPath') || '/products',
      label: '旅遊產品主資料',
      latency: '—',
      tone: 'is-idle',
      text: '尚未測試'
    })
    rows.push({
      method: 'GET',
      path: cfgText(cfg, 'departuresPath') || '/departures',
      label: '團期與 HKD 報價',
      latency: '—',
      tone: 'is-idle',
      text: '尚未測試'
    })
    if (cfgText(cfg, 'portalPath')) {
      rows.push({
        method: 'GET',
        path: cfgText(cfg, 'portalPath'),
        label: '門戶詳情',
        latency: '—',
        tone: 'is-idle',
        text: '尚未測試'
      })
    }
  } else if (s.type === 'mysql') {
    const defs: { view: string; label: string }[] = [
      { view: cfgText(cfg, 'productsView'), label: '旅遊產品主資料' },
      { view: cfgText(cfg, 'departuresView'), label: '團期與 HKD 報價' },
      { view: cfgText(cfg, 'portalView'), label: '門戶詳情' }
    ]
    for (const def of defs) {
      if (!def.view) continue
      rows.push({ method: 'SQL', path: def.view, label: def.label, latency: '—', tone: 'is-idle', text: '尚未測試' })
    }
    if (!rows.length) {
      rows.push({ method: 'SQL', path: 'SELECT 1', label: '只讀連線', latency: '—', tone: 'is-idle', text: '尚未測試' })
    }
  }
  return rows
})

async function saveConfig() {
  const s = selected.value
  if (!s || !sync.canManage.value) return
  saving.value = true
  saveError.value = ''
  saveMessage.value = ''
  saveIssues.value = []
  try {
    const body: Record<string, unknown> = {
      name: form.name.trim(),
      frequencyMinutes: form.frequencyMinutes === '' ? null : Number(form.frequencyMinutes),
      staleThresholdMinutes: form.staleThresholdMinutes === '' ? null : Number(form.staleThresholdMinutes),
      enabled: form.enabled
    }
    const setOrDelete = (config: Record<string, unknown>, key: string, value: string) => {
      const text = value.trim()
      if (text) config[key] = text
      else delete config[key]
    }
    if (s.type === 'api') {
      const config: Record<string, unknown> = { ...(s.config ?? {}) }
      setOrDelete(config, 'baseUrl', form.baseUrl)
      setOrDelete(config, 'tokenEnv', form.tokenEnv)
      setOrDelete(config, 'productsPath', form.productsPath)
      setOrDelete(config, 'departuresPath', form.departuresPath)
      setOrDelete(config, 'portalPath', form.portalPath)
      setOrDelete(config, 'incrementalField', form.incrementalField)
      setOrDelete(config, 'cursorParam', form.cursorParam)
      setOrDelete(config, 'pageParam', form.pageParam)
      setOrDelete(config, 'pageSizeParam', form.pageSizeParam)
      if (form.pageSize === '' || !Number.isFinite(Number(form.pageSize))) {
        delete config.pageSize
      } else {
        config.pageSize = Number(form.pageSize)
      }
      body.config = config
    } else if (s.type === 'mysql') {
      const config: Record<string, unknown> = { ...(s.config ?? {}) }
      setOrDelete(config, 'productsView', form.productsView)
      setOrDelete(config, 'departuresView', form.departuresView)
      setOrDelete(config, 'portalView', form.portalView)
      body.config = config
    }
    await $fetch(`/api/admin/sync/sources/${s.id}`, { method: 'PATCH', body })
    saveMessage.value = '連接配置已儲存'
    sync.showToast('連接配置已儲存')
    await sync.loadBase()
    syncFormFromSource()
    sync.bumpRevision()
  } catch (err) {
    saveError.value = apiError(err, '儲存連接配置失敗')
    saveIssues.value = extractIssues(err)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="sync-page">
    <div class="sync-page-head">
      <div>
        <h1 class="sync-page-title">系統連接</h1>
        <p class="sync-page-desc">管理 T360 CMS 與後台收客及管理系統的連線配置與端點健康狀態。</p>
      </div>
      <div class="sync-toolbar">
        <select v-model="selectedId" class="sync-select" aria-label="選擇同步來源">
          <option v-for="s in sync.sources.value" :key="s.id" :value="s.id">
            {{ s.name }}（{{ typeLabel(s.type) }}）
          </option>
        </select>
        <button
          class="sync-btn sync-btn--primary"
          type="button"
          :disabled="sync.testing.value || !selected"
          @click="runTest"
        >
          {{ sync.testing.value ? '測試中…' : selected?.type === 'api' ? '測試 API 連接' : '測試連接' }}
        </button>
      </div>
    </div>

    <div v-if="saveError" class="sync-alert sync-alert--error">
      {{ saveError }}
      <ul v-if="saveIssues.length">
        <li v-for="(issue, i) in saveIssues" :key="i">
          <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
        </li>
      </ul>
    </div>
    <div v-if="saveMessage" class="sync-alert sync-alert--ok">{{ saveMessage }}</div>

    <div v-if="!sync.sources.value.length" class="sync-empty">尚未配置任何同步來源。</div>

    <template v-else-if="selected">
      <div v-if="!sync.canManage.value" class="sync-alert sync-alert--info">
        目前帳號僅可檢視；修改來源配置需要「最高管理員」權限。
      </div>

      <!-- 連線配置 -->
      <section class="sync-card">
        <div class="sync-card-head">
          <h2>連線配置</h2>
          <span class="sync-pill sync-pill--muted">{{ typeLabel(selected.type) }}</span>
        </div>

        <div class="sync-form-grid">
          <label class="sync-field">
            <span class="sync-field-label">系統名稱</span>
            <input v-model="form.name" class="sync-input" type="text" maxlength="128" :readonly="!sync.canManage.value" />
            <span class="sync-field-hint">僅後台顯示用，不影響同步邏輯。</span>
          </label>
          <label class="sync-field">
            <span class="sync-field-label">鑑權方式</span>
            <input :value="authLabel" class="sync-input" type="text" readonly />
            <span class="sync-field-hint">憑證只存在環境變數，後台不保存亦不回顯明文。</span>
          </label>
        </div>

        <!-- API 來源配置 -->
        <template v-if="selected.type === 'api'">
          <div class="sync-form-grid" style="margin-top: 14px">
            <label class="sync-field">
              <span class="sync-field-label">API Base URL</span>
              <input
                v-model="form.baseUrl"
                class="sync-input sync-mono"
                type="text"
                placeholder="https://bpm-api.example.com/v2/"
                :readonly="!sync.canManage.value"
              />
              <span class="sync-field-hint">必填，http/https 開頭；不含端點路徑。</span>
            </label>
            <label class="sync-field">
              <span class="sync-field-label">憑證環境變數（tokenEnv）</span>
              <input
                v-model="form.tokenEnv"
                class="sync-input sync-mono"
                type="text"
                placeholder="LEGACY_API_TOKEN"
                :readonly="!sync.canManage.value"
              />
              <span class="sync-field-hint">只填環境變數名，不在此處放明文 token。</span>
            </label>
          </div>
          <div class="sync-form-grid sync-form-grid--3" style="margin-top: 14px">
            <label class="sync-field">
              <span class="sync-field-label">產品接口路徑</span>
              <input v-model="form.productsPath" class="sync-input sync-mono" type="text" placeholder="/products" :readonly="!sync.canManage.value" />
            </label>
            <label class="sync-field">
              <span class="sync-field-label">團期接口路徑</span>
              <input v-model="form.departuresPath" class="sync-input sync-mono" type="text" placeholder="/departures" :readonly="!sync.canManage.value" />
            </label>
            <label class="sync-field">
              <span class="sync-field-label">門戶詳情路徑（可選）</span>
              <input v-model="form.portalPath" class="sync-input sync-mono" type="text" placeholder="/portal" :readonly="!sync.canManage.value" />
            </label>
          </div>
          <div class="sync-form-grid sync-form-grid--3" style="margin-top: 14px">
            <label class="sync-field">
              <span class="sync-field-label">增量查詢參數（incrementalField）</span>
              <input v-model="form.incrementalField" class="sync-input sync-mono" type="text" placeholder="updatedSince" :readonly="!sync.canManage.value" />
              <span class="sync-field-hint">留空每次全量拉取；填寫後按更新時間增量拉取。</span>
            </label>
            <label class="sync-field">
              <span class="sync-field-label">每頁筆數（pageSize）</span>
              <input v-model="form.pageSize" class="sync-input" type="number" min="1" max="5000" placeholder="500" :readonly="!sync.canManage.value" />
            </label>
            <label class="sync-field">
              <span class="sync-field-label">游標分頁參數（cursorParam）</span>
              <input v-model="form.cursorParam" class="sync-input sync-mono" type="text" placeholder="cursor" :readonly="!sync.canManage.value" />
            </label>
            <label class="sync-field">
              <span class="sync-field-label">頁碼分頁參數（pageParam）</span>
              <input v-model="form.pageParam" class="sync-input sync-mono" type="text" placeholder="page" :readonly="!sync.canManage.value" />
            </label>
            <label class="sync-field">
              <span class="sync-field-label">頁碼大小參數（pageSizeParam）</span>
              <input v-model="form.pageSizeParam" class="sync-input sync-mono" type="text" placeholder="pageSize" :readonly="!sync.canManage.value" />
            </label>
          </div>
        </template>

        <!-- MySQL 來源配置 -->
        <template v-else-if="selected.type === 'mysql'">
          <div class="sync-form-grid sync-form-grid--3" style="margin-top: 14px">
            <label class="sync-field">
              <span class="sync-field-label">產品視圖（productsView）</span>
              <input v-model="form.productsView" class="sync-input sync-mono" type="text" placeholder="v_products" :readonly="!sync.canManage.value" />
            </label>
            <label class="sync-field">
              <span class="sync-field-label">團期視圖（departuresView）</span>
              <input v-model="form.departuresView" class="sync-input sync-mono" type="text" placeholder="v_departures" :readonly="!sync.canManage.value" />
            </label>
            <label class="sync-field">
              <span class="sync-field-label">門戶視圖（portalView，可選）</span>
              <input v-model="form.portalView" class="sync-input sync-mono" type="text" placeholder="v_portal" :readonly="!sync.canManage.value" />
            </label>
          </div>
          <p class="sync-hint" style="margin-top: 10px">
            老系統只讀連線由環境變數 LEGACY_DB_URL 提供；視圖名只能為字母、數字、_、$（可帶 schema 前綴）。
          </p>
        </template>

        <!-- CSV 來源 -->
        <p v-else class="sync-hint" style="margin-top: 14px">
          CSV 來源透過後台檔案上傳導入（見「數據同步」的 CSV 兜底導入），無需設定外部連線。
        </p>

        <div class="sync-form-grid sync-form-grid--3" style="margin-top: 14px">
          <label class="sync-field">
            <span class="sync-field-label">同步頻率（分鐘，留空為不定時）</span>
            <input
              v-model="form.frequencyMinutes"
              class="sync-input"
              type="number"
              min="1"
              placeholder="如 60"
              :readonly="!sync.canManage.value"
            />
          </label>
          <label class="sync-field">
            <span class="sync-field-label">資料過期閾值（分鐘，留空預設 24 小時）</span>
            <input
              v-model="form.staleThresholdMinutes"
              class="sync-input"
              type="number"
              min="1"
              placeholder="如 120"
              :readonly="!sync.canManage.value"
            />
          </label>
          <div class="sync-field">
            <span class="sync-field-label">啟用狀態</span>
            <label class="sync-check" style="height: 38px">
              <input v-model="form.enabled" type="checkbox" :disabled="!sync.canManage.value" />
              <span>啟用此來源（納入總覽與定時同步）</span>
            </label>
          </div>
        </div>

        <div v-if="sync.canManage.value" class="sync-toolbar" style="margin-top: 16px">
          <button class="sync-btn sync-btn--primary" type="button" :disabled="saving" @click="saveConfig">
            {{ saving ? '儲存中…' : '儲存配置' }}
          </button>
          <button class="sync-btn" type="button" :disabled="saving" @click="syncFormFromSource">重設</button>
        </div>
      </section>

      <!-- 端點健康狀態 -->
      <section class="sync-card">
        <div class="sync-card-head">
          <h2>{{ selected.type === 'api' ? '已接入 API 端點健康狀態' : '只讀視圖健康狀態' }}</h2>
          <span
            v-if="testResult"
            class="sync-pill"
            :class="testResult.ok ? 'sync-pill--ok' : 'sync-pill--error'"
          >
            <span class="sync-pill-dot" />
            {{ testResult.message }} · {{ formatSyncTime(testResult.checkedAt) }}
          </span>
        </div>

        <div v-if="selected.type === 'csv'" class="sync-empty">
          CSV 來源以檔案上傳為準，無需端點健康檢查。
        </div>
        <div v-else-if="!endpointRows.length" class="sync-empty">尚未配置可檢查的端點。</div>
        <div v-else class="sync-table-wrap">
          <table class="sync-table">
            <thead>
              <tr>
                <th>端點路徑</th>
                <th>對應業務數據</th>
                <th>最近響應延遲</th>
                <th class="sync-right">狀態</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, i) in endpointRows" :key="`${row.path}-${i}`">
                <td class="sync-mono">
                  <span class="sync-muted">{{ row.method }}</span> {{ row.path }}
                </td>
                <td class="sync-muted">{{ row.label }}</td>
                <td class="sync-mono">{{ row.latency }}</td>
                <td class="sync-right">
                  <span class="sync-status" :class="row.tone" :title="row.text">{{ row.text }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>
