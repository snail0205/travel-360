<script setup lang="ts">
/**
 * 數據同步（/admin/system/sync/data-sync）。
 * 對齊設計稿 PAGE 03：手動觸發同步 + 已同步產品列表（業務欄位只讀、網站展示狀態可讀）
 * + CSV 兜底導入（來源無法直連時，用模板檔上傳 → 預覽 → 確認導入）。
 */
import {
  SYNC_SOURCE_TYPE_LABELS,
  type SyncCsvPreviewDto,
  type SyncCsvTemplateDto,
  type SyncProductListDto,
  type SyncProductRowDto
} from '~~/shared/cms/sync'
import type { SyncCenter } from '~/composables/useSyncCenter'

const sync = inject<SyncCenter>('sync-state')!

interface FieldIssue {
  level?: string
  field?: string
  message: string
}

function apiError(err: unknown, fallback: string): string {
  const d = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return d?.error?.message || d?.message || fallback
}
function extractIssues(err: unknown): FieldIssue[] {
  const d = (err as { data?: { error?: { fields?: FieldIssue[] } } })?.data
  return Array.isArray(d?.error?.fields) ? d!.error!.fields! : []
}

// ---------------------------------------------------------------------------
// 已同步產品列表
// ---------------------------------------------------------------------------
const PAGE_SIZE = 15
const list = ref<SyncProductListDto | null>(null)
const loading = ref(false)
const loadError = ref('')
const q = ref('')
const page = ref(1)
let searchTimer: ReturnType<typeof setTimeout> | undefined

const totalPages = computed(() => Math.max(1, Math.ceil((list.value?.total ?? 0) / PAGE_SIZE)))

async function loadProducts() {
  loading.value = true
  try {
    const res = await $fetch<{ data: SyncProductListDto }>('/api/admin/sync/products', {
      query: { q: q.value.trim() || undefined, page: page.value, pageSize: PAGE_SIZE }
    })
    list.value = res.data
    loadError.value = ''
  } catch (err) {
    loadError.value = apiError(err, '載入產品列表失敗')
  } finally {
    loading.value = false
  }
}

watch(q, () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    page.value = 1
    void loadProducts()
  }, 300)
})
watch(page, () => {
  void loadProducts()
})
watch(
  () => sync.revision.value,
  () => {
    void loadProducts()
  }
)

onMounted(() => {
  void loadProducts()
})
onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
})

// ---------------------------------------------------------------------------
// 手動觸發
// ---------------------------------------------------------------------------
const triggerSourceId = ref('')
watch(
  () => sync.sources.value,
  (sources) => {
    const enabled = sources.filter(s => s.enabled && s.type !== 'csv')
    if (!triggerSourceId.value || !enabled.some(s => s.id === triggerSourceId.value)) {
      triggerSourceId.value = enabled[0]?.id ?? ''
    }
  },
  { immediate: true }
)

const triggerOptions = computed(() => sync.sources.value.filter(s => s.enabled && s.type !== 'csv'))

async function runSync() {
  const outcome = await sync.triggerSync(triggerSourceId.value || null)
  if (outcome) {
    page.value = 1
    await loadProducts()
  }
}

function displayStatus(row: SyncProductRowDto): { text: string; cls: string } {
  if (row.removed) return { text: '已下架', cls: 'is-error' }
  if (!row.isVisible) return { text: '未上架', cls: 'is-idle' }
  return { text: '官網展示中', cls: 'is-ok' }
}

function relatedText(row: SyncProductRowDto): string {
  if (row.hasMarketing && row.categoryName) return `已綁定 SEO / 攻略 · 分類：${row.categoryName}`
  if (row.hasMarketing) return '已綁定 SEO / 攻略'
  if (row.categoryName) return `分類：${row.categoryName}`
  return '未關聯'
}

// ---------------------------------------------------------------------------
// CSV 兜底導入
// ---------------------------------------------------------------------------
const csvOpen = ref(false)
const productsCsv = ref('')
const departuresCsv = ref('')
const portalCsv = ref('')
const previewing = ref(false)
const committing = ref(false)
const csvError = ref('')
const csvIssues = ref<FieldIssue[]>([])
const preview = ref<SyncCsvPreviewDto | null>(null)
const template = ref<SyncCsvTemplateDto | null>(null)
const templateLoading = ref(false)

const csvSourceId = computed(() => sync.sources.value.find(s => s.type === 'csv')?.id ?? '')

async function loadTemplate() {
  if (template.value || templateLoading.value) return
  templateLoading.value = true
  try {
    const res = await $fetch<{ data: SyncCsvTemplateDto }>('/api/admin/sync/csv/template')
    template.value = res.data
  } catch (err) {
    csvError.value = apiError(err, '載入 CSV 模板失敗')
  } finally {
    templateLoading.value = false
  }
}

function onToggleCsv(event: Event) {
  const open = (event.target as HTMLDetailsElement).open
  csvOpen.value = open
  if (open) void loadTemplate()
}

async function onPickFile(kind: 'products' | 'departures' | 'portal', event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const text = await file.text()
  if (kind === 'products') productsCsv.value = text
  else if (kind === 'departures') departuresCsv.value = text
  else portalCsv.value = text
  preview.value = null
}

async function previewCsv() {
  if (!productsCsv.value.trim() || !departuresCsv.value.trim()) {
    csvError.value = '請先上傳 products.csv 與 departures.csv'
    return
  }
  previewing.value = true
  csvError.value = ''
  csvIssues.value = []
  try {
    const res = await $fetch<{ data: SyncCsvPreviewDto }>('/api/admin/sync/csv/preview', {
      method: 'POST',
      body: {
        products: productsCsv.value,
        departures: departuresCsv.value,
        portal: portalCsv.value || undefined,
        sourceId: csvSourceId.value || undefined
      }
    })
    preview.value = res.data
  } catch (err) {
    csvError.value = apiError(err, 'CSV 預覽失敗')
    csvIssues.value = extractIssues(err)
  } finally {
    previewing.value = false
  }
}

async function commitCsv() {
  if (!preview.value) return
  committing.value = true
  csvError.value = ''
  try {
    const res = await $fetch<{
      data: { status: string; inserted: number; updated: number; removed: number; message: string | null }
    }>('/api/admin/sync/csv/commit', {
      method: 'POST',
      body: { importId: preview.value.importId }
    })
    const d = res.data
    sync.showToast(
      d.status === 'success'
        ? `CSV 導入完成：新增 ${d.inserted}、更新 ${d.updated}、下架 ${d.removed}`
        : `CSV 導入結束（${d.message || d.status}）`
    )
    preview.value = null
    productsCsv.value = ''
    departuresCsv.value = ''
    portalCsv.value = ''
    page.value = 1
    await loadProducts()
    sync.bumpRevision()
  } catch (err) {
    csvError.value = apiError(err, 'CSV 導入失敗')
  } finally {
    committing.value = false
  }
}
</script>

<template>
  <div class="sync-page">
    <div class="sync-page-head">
      <div>
        <h1 class="sync-page-title">數據同步</h1>
        <p class="sync-page-desc">手動觸發增量或全量拉取，並查看已同步產品在 CMS 中的網站展示配置。</p>
      </div>
      <button
        v-if="sync.canTrigger.value"
        class="sync-btn sync-btn--primary"
        type="button"
        :disabled="sync.triggering.value || !triggerOptions.length"
        @click="runSync"
      >
        {{ sync.triggering.value ? '同步中…' : '立即執行同步' }}
      </button>
    </div>

    <div v-if="sync.errorMessage.value" class="sync-alert sync-alert--error">
      {{ sync.errorMessage.value }}
      <ul v-if="sync.fieldIssues.value.length">
        <li v-for="(issue, i) in sync.fieldIssues.value" :key="i">
          <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
        </li>
      </ul>
    </div>
    <div v-else-if="sync.message.value" class="sync-alert sync-alert--ok">{{ sync.message.value }}</div>

    <!-- 同步參數 -->
    <section class="sync-card">
      <div class="sync-form-grid sync-form-grid--3">
        <label class="sync-field">
          <span class="sync-field-label">同步來源</span>
          <select v-model="triggerSourceId" class="sync-select" :disabled="!sync.canTrigger.value || !triggerOptions.length">
            <option v-if="!triggerOptions.length" value="">尚無可觸發的來源</option>
            <option v-for="s in triggerOptions" :key="s.id" :value="s.id">
              {{ s.name }}（{{ SYNC_SOURCE_TYPE_LABELS[s.type] || s.type }}）
            </option>
          </select>
          <span class="sync-field-hint">僅列出已啟用的直連來源（MySQL / API）。</span>
        </label>
        <label class="sync-field">
          <span class="sync-field-label">同步數據類型</span>
          <input class="sync-input" type="text" value="全部已接入類型（旅遊產品 + 團期與報價 + 分類映射）" readonly />
          <span class="sync-field-hint">同步以來源為單位整批拉取，不支援按類型單獨觸發。</span>
        </label>
        <div class="sync-field">
          <span class="sync-field-label">Dry-Run（僅預覽變更不寫入）</span>
          <label class="sync-check" style="height: 38px">
            <input type="checkbox" disabled />
            <span class="sync-muted">即時拉取不支援；請改用下方 CSV 導入預覽</span>
          </label>
        </div>
      </div>
    </section>

    <!-- 已同步產品列表 -->
    <section class="sync-card">
      <div class="sync-card-head">
        <h2>已同步產品列表（業務欄位只讀 · 網站展示可配）</h2>
        <label class="sync-toolbar" style="gap: 8px">
          <input
            v-model="q"
            class="sync-input"
            type="search"
            placeholder="搜尋產品名稱 / 編號…"
            style="min-width: 220px"
          />
        </label>
      </div>

      <div v-if="loadError" class="sync-alert sync-alert--error">{{ loadError }}</div>
      <div v-else-if="loading && !list" class="sync-empty">載入中…</div>
      <div v-else-if="!list || !list.items.length" class="sync-empty">
        {{ q.trim() ? '沒有符合的產品。' : '尚無已同步產品。可點擊「立即執行同步」拉取，或使用下方 CSV 導入。' }}
      </div>
      <template v-else>
        <div class="sync-table-wrap">
          <table class="sync-table">
            <thead>
              <tr>
                <th>BPM 產品編號</th>
                <th>產品名稱（BPM 只讀）</th>
                <th>最低團費（BPM 只讀）</th>
                <th>CMS 網站展示狀態</th>
                <th class="sync-right">CMS 關聯內容</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in list.items" :key="row.tourCode">
                <td class="sync-mono">{{ row.productNo || row.tourCode }}</td>
                <td>
                  {{ row.name }}
                  <span v-if="row.removed" class="sync-pill sync-pill--error" style="margin-left: 6px">已下架</span>
                </td>
                <td class="sync-mono">{{ formatSyncPrice(row.minPriceCents, row.currency) }}</td>
                <td>
                  <span class="sync-status" :class="displayStatus(row).cls">{{ displayStatus(row).text }}</span>
                </td>
                <td class="sync-right sync-muted">{{ relatedText(row) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="sync-pager">
          <span>共 {{ list.total.toLocaleString() }} 個產品 · 第 {{ list.page }} / {{ totalPages }} 頁</span>
          <div class="sync-pager-btns">
            <button class="sync-btn sync-btn--sm" type="button" :disabled="page <= 1" @click="page -= 1">上一頁</button>
            <button class="sync-btn sync-btn--sm" type="button" :disabled="page >= totalPages" @click="page += 1">下一頁</button>
          </div>
        </div>
      </template>
    </section>

    <!-- CSV 兜底導入 -->
    <details v-if="sync.canCsv.value" class="sync-details" @toggle="onToggleCsv">
      <summary>CSV 兜底導入（來源無法直連時使用）</summary>
      <div class="sync-details-body">
        <p class="sync-hint">
          依模板整理 products / departures 兩份 CSV 後上傳，系統會先校驗並預覽「新增 / 更新 / 下架」的影響面，
          確認無誤再寫入。業務欄位仍以檔案內容為權威來源。
        </p>

        <div v-if="csvError" class="sync-alert sync-alert--error">
          {{ csvError }}
          <ul v-if="csvIssues.length">
            <li v-for="(issue, i) in csvIssues" :key="i">
              <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
            </li>
          </ul>
        </div>

        <template v-if="template">
          <details class="sync-details" style="border-radius: 10px">
            <summary>查看 CSV 欄位模板與說明</summary>
            <div class="sync-details-body">
              <ul class="sync-issue-list">
                <li v-for="(line, i) in template.instructions" :key="i">{{ line }}</li>
              </ul>
              <div>
                <div class="sync-section-note">products.csv 表頭</div>
                <code class="sync-code">{{ template.products }}</code>
              </div>
              <div>
                <div class="sync-section-note">departures.csv 表頭</div>
                <code class="sync-code">{{ template.departures }}</code>
              </div>
              <div v-if="template.portal">
                <div class="sync-section-note">portal.csv 表頭（可選）</div>
                <code class="sync-code">{{ template.portal }}</code>
              </div>
            </div>
          </details>
        </template>

        <div class="sync-form-grid sync-form-grid--3">
          <label class="sync-field">
            <span class="sync-field-label">products.csv（必填）</span>
            <input class="sync-input" type="file" accept=".csv,text/csv" @change="onPickFile('products', $event)" />
            <span class="sync-field-hint">{{ productsCsv ? '已載入內容' : '尚未選擇檔案' }}</span>
          </label>
          <label class="sync-field">
            <span class="sync-field-label">departures.csv（必填）</span>
            <input class="sync-input" type="file" accept=".csv,text/csv" @change="onPickFile('departures', $event)" />
            <span class="sync-field-hint">{{ departuresCsv ? '已載入內容' : '尚未選擇檔案' }}</span>
          </label>
          <label class="sync-field">
            <span class="sync-field-label">portal.csv（可選）</span>
            <input class="sync-input" type="file" accept=".csv,text/csv" @change="onPickFile('portal', $event)" />
            <span class="sync-field-hint">{{ portalCsv ? '已載入內容' : '尚未選擇檔案' }}</span>
          </label>
        </div>

        <div class="sync-toolbar">
          <button
            class="sync-btn sync-btn--primary"
            type="button"
            :disabled="previewing || committing"
            @click="previewCsv"
          >
            {{ previewing ? '校驗中…' : '校驗並預覽' }}
          </button>
          <button
            v-if="preview"
            class="sync-btn"
            type="button"
            :disabled="committing"
            @click="commitCsv"
          >
            {{ committing ? '導入中…' : `確認導入（${preview.rowCount} 行）` }}
          </button>
        </div>

        <template v-if="preview">
          <div class="sync-diff-grid">
            <div class="sync-diff-box">
              <div class="sync-diff-box-title">旅遊產品</div>
              <div class="sync-diff-row"><span>新增</span><b>{{ preview.diff.products.insert }}</b></div>
              <div class="sync-diff-row"><span>更新</span><b>{{ preview.diff.products.update }}</b></div>
              <div class="sync-diff-row"><span>下架</span><b>{{ preview.diff.products.remove }}</b></div>
              <div class="sync-diff-row"><span>無變化</span><b>{{ preview.diff.products.unchanged }}</b></div>
            </div>
            <div class="sync-diff-box">
              <div class="sync-diff-box-title">團期</div>
              <div class="sync-diff-row"><span>新增</span><b>{{ preview.diff.departures.insert }}</b></div>
              <div class="sync-diff-row"><span>更新</span><b>{{ preview.diff.departures.update }}</b></div>
              <div class="sync-diff-row"><span>下架</span><b>{{ preview.diff.departures.remove }}</b></div>
              <div class="sync-diff-row"><span>無變化</span><b>{{ preview.diff.departures.unchanged }}</b></div>
            </div>
            <div class="sync-diff-box">
              <div class="sync-diff-box-title">校驗結果</div>
              <div class="sync-diff-row"><span>產品 / 團期 / 門戶</span><b>{{ preview.counts.products }} / {{ preview.counts.departures }} / {{ preview.counts.portals }}</b></div>
              <div class="sync-diff-row"><span>錯誤行</span><b :class="{ 'is-warn': preview.issueSummary.errors > 0 }">{{ preview.issueSummary.errors }}</b></div>
              <div class="sync-diff-row"><span>告警行</span><b :class="{ 'is-warn': preview.issueSummary.warnings > 0 }">{{ preview.issueSummary.warnings }}</b></div>
            </div>
          </div>

          <div v-if="preview.issues.length">
            <div class="sync-section-note">校驗問題（最多顯示 50 條）</div>
            <ul class="sync-issue-list">
              <li
                v-for="(issue, i) in preview.issues.slice(0, 50)"
                :key="i"
                :class="{ 'is-error': issue.level === 'error' }"
              >
                [{{ issue.entity }} 第 {{ issue.rowNo }} 行] <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
              </li>
            </ul>
          </div>
          <div v-else class="sync-hint">校驗通過，未發現問題；可確認導入。</div>
        </template>
      </div>
    </details>
  </div>
</template>
