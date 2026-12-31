<script setup lang="ts">
/**
 * 首頁 Banner 管理：嵌入首頁 Page Builder「Banner 管理」模式的三欄工作區。
 * 沿用內容實體 banners 的草稿 / 發佈 / 撤回 / 版本歷史 / 定時發佈流程，
 * 版面與頁面區塊編輯保持一致（左：位置與清單；中：表單與列表；右：概覽）。
 */
import { BANNER_POSITIONS as POSITIONS } from '~~/shared/cms/banners'

withDefaults(defineProps<{ collapsed?: boolean }>(), { collapsed: false })

interface BannerDraft {
  position: string
  title: string
  image: string
  link: { type: string; target: string }
  sort: number
  enabled: boolean
  startAt: string | null
  endAt: string | null
  note?: string
}
interface BannerRow {
  id: string
  status: string
  version: number
  draft: BannerDraft
  publishedAt: string | null
  updatedAt: string
}
interface FieldIssue {
  level: string
  field: string
  message: string
}

const rows = ref<BannerRow[]>([])
const loading = ref(true)
const busy = ref(false)
const errorMessage = ref('')
const fieldIssues = ref<FieldIssue[]>([])
const successMessage = ref('')
const positionFilter = ref('')

/** 「新增 / 編輯」表單由 BannerInspector 提供（與首頁畫布右欄共用同一份實作） */
const formOpen = ref(false)
const editingId = ref<string | null>(null)
const createPosition = ref('home_pc')

const positionLabel = (v: string) => POSITIONS.find(p => p.value === v)?.label || v

const filteredRows = computed(() =>
  positionFilter.value ? rows.value.filter(r => r.draft.position === positionFilter.value) : rows.value
)
const publishedCount = computed(() => rows.value.filter(r => r.status === 'published').length)
const activeCount = computed(() => rows.value.filter(r => isActive(r)).length)
const positionCount = (value: string) => rows.value.filter(r => r.draft.position === value).length

function apiError(err: unknown, fallback: string): string {
  const data = (err as { data?: { error?: { message?: string }; message?: string } })?.data
  return data?.error?.message || data?.message || fallback
}
function extractIssues(err: unknown): FieldIssue[] {
  const data = (err as { data?: { error?: { fields?: FieldIssue[] } } })?.data
  return Array.isArray(data?.error?.fields) ? data!.error!.fields! : []
}
function clearNotices() {
  errorMessage.value = ''
  fieldIssues.value = []
  successMessage.value = ''
}

function fmtTime(value: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('zh-HK', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}
/** 是否正在生效（已發佈、啟用且在香港時間生效期內） */
function isActive(row: BannerRow): boolean {
  if (row.status !== 'published' || row.draft.enabled === false) return false
  const now = Date.now()
  const start = row.draft.startAt ? new Date(row.draft.startAt).getTime() : null
  const end = row.draft.endAt ? new Date(row.draft.endAt).getTime() : null
  if (start && now < start) return false
  if (end && now > end) return false
  return true
}
function sortOf(row: BannerRow): number {
  return typeof row.draft.sort === 'number' ? row.draft.sort : 0
}

async function load() {
  loading.value = true
  try {
    const list = await $fetch<{ data: { items: { id: string }[] } }>('/api/admin/entities/banners', {
      query: { pageSize: 100 }
    })
    const details = await Promise.all(
      list.data.items.map(item =>
        $fetch<{ data: BannerRow }>(`/api/admin/entities/banners/${item.id}`).catch(() => null)
      )
    )
    rows.value = details
      .map(d => d?.data)
      .filter((r): r is BannerRow => !!r && !!r.draft)
      .sort((a, b) => {
        const p = positionLabel(a.draft.position).localeCompare(positionLabel(b.draft.position))
        return p !== 0 ? p : sortOf(a) - sortOf(b)
      })
  } catch (err) {
    errorMessage.value = apiError(err, '載入 Banner 失敗')
  } finally {
    loading.value = false
  }
}

function resetForm(position = 'home_pc') {
  createPosition.value = position
}

function scrollToForm() {
  void nextTick(() => {
    document.getElementById('ed-banner-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}
function scrollToRow(id: string) {
  document.getElementById(`ed-banner-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

function openCreate(position?: string) {
  resetForm(position || 'home_pc')
  editingId.value = null
  clearNotices()
  formOpen.value = true
  scrollToForm()
}

function openEdit(row: BannerRow) {
  editingId.value = row.id
  clearNotices()
  formOpen.value = true
  scrollToForm()
}

function closeForm() {
  formOpen.value = false
  editingId.value = null
}

/** BannerInspector 儲存草稿 / 發佈後的收尾：關閉表單並重載列表 */
async function onInspectorSaved() {
  closeForm()
  await load()
}

async function publish(row: BannerRow) {
  busy.value = true
  clearNotices()
  try {
    const res = await $fetch<{ data: { unchanged: boolean; invalidatedTags: string[]; warnings: FieldIssue[] } }>(
      `/api/admin/entities/banners/${row.id}/publish`,
      { method: 'POST' }
    )
    successMessage.value = res.data.unchanged
      ? '草稿與已發佈內容一致，無需重複發佈'
      : '已發佈'
    await load()
  } catch (err) {
    errorMessage.value = apiError(err, '發佈失敗')
    fieldIssues.value = extractIssues(err)
  } finally {
    busy.value = false
  }
}

async function retract(row: BannerRow) {
  if (!window.confirm(`撤回 Banner「${row.draft.title}」？撤回後前台立即不再顯示。`)) return
  busy.value = true
  clearNotices()
  try {
    await $fetch(`/api/admin/entities/banners/${row.id}/retract`, { method: 'POST' })
    successMessage.value = '已撤回'
    await load()
  } catch (err) {
    errorMessage.value = apiError(err, '撤回失敗')
  } finally {
    busy.value = false
  }
}

async function remove(row: BannerRow) {
  if (!window.confirm(`刪除 Banner「${row.draft.title}」？此操作不可恢復。`)) return
  busy.value = true
  clearNotices()
  try {
    await $fetch(`/api/admin/entities/banners/${row.id}`, { method: 'DELETE' })
    successMessage.value = '已刪除'
    await load()
  } catch (err) {
    errorMessage.value = apiError(err, '刪除失敗')
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="ed-workspace">
    <aside class="ed-left" :class="{ 'is-collapsed': collapsed }" aria-label="Banner 位置與清單">
      <div class="ed-tabs">
        <button class="ed-tab is-active" type="button">Banner</button>
      </div>
      <div class="ed-panel">
        <div class="ed-group-title">位置篩選</div>
        <div class="bw-filter">
          <button
            type="button"
            class="bw-filter-btn"
            :class="{ 'is-active': positionFilter === '' }"
            @click="positionFilter = ''"
          >
            <span>全部位置</span>
            <span class="bw-filter-count">{{ rows.length }}</span>
          </button>
          <button
            v-for="p in POSITIONS"
            :key="p.value"
            type="button"
            class="bw-filter-btn"
            :class="{ 'is-active': positionFilter === p.value }"
            @click="positionFilter = p.value"
          >
            <span>{{ p.label }}</span>
            <span class="bw-filter-count">{{ positionCount(p.value) }}</span>
          </button>
        </div>

        <div class="ed-group-title">快速新增</div>
        <div class="ed-block-grid">
          <button
            v-for="p in POSITIONS"
            :key="p.value"
            class="ed-block-item"
            type="button"
            @click="openCreate(p.value)"
          >
            <UIcon name="i-lucide-gallery-horizontal-end" class="ed-block-item-icon is-brand" />
            <span>{{ p.label }}</span>
          </button>
        </div>

        <div class="ed-group-title">Banner 清單</div>
        <nav class="ed-outline" aria-label="Banner 清單">
          <button
            v-for="row in filteredRows"
            :key="row.id"
            class="ed-outline-item"
            type="button"
            @click="scrollToRow(row.id)"
          >
            <span class="ed-outline-tag">
              {{ row.draft.enabled === false ? '停' : row.status === 'published' ? '發' : '草' }}
            </span>
            <span class="ed-outline-label">{{ row.draft.title || '（未命名）' }}</span>
          </button>
        </nav>
        <p v-if="!filteredRows.length" class="ed-empty-hint">沒有符合的 Banner</p>
      </div>
    </aside>

    <div class="ed-canvas">
      <div class="ed-paper is-wide">
        <div class="bw-head">
          <div>
            <h1 class="bw-title">首頁 Banner</h1>
            <p class="bw-sub">管理首頁 PC / 手機輪播的圖片、連結與生效期；儲存草稿後需發佈才會在前台生效。</p>
          </div>
          <button class="ed-btn ed-btn--primary" type="button" :disabled="busy" @click="openCreate()">
            <UIcon name="i-lucide-plus" />
            <span>新增 Banner</span>
          </button>
        </div>

        <div v-if="errorMessage" class="cms-errors">
          {{ errorMessage }}
          <ul v-if="fieldIssues.length">
            <li v-for="(issue, i) in fieldIssues" :key="i">
              <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
            </li>
          </ul>
        </div>
        <div v-if="successMessage" class="cms-alert cms-alert--ok">{{ successMessage }}</div>

        <!-- 編輯表單（共用 BannerInspector） -->
        <div v-if="formOpen" id="ed-banner-form" class="bw-form">
          <div class="bw-form-head">
            <h2 class="bw-form-title">{{ editingId ? '編輯 Banner' : '新增 Banner' }}</h2>
            <button class="ed-btn" type="button" @click="closeForm">取消</button>
          </div>
          <BannerInspector
            :banner-id="editingId"
            :position="createPosition"
            @saved="onInspectorSaved"
            @published="onInspectorSaved"
            @cancel="closeForm"
          />
        </div>

        <!-- 列表 -->
        <div class="bw-list-head">
          <h2 class="bw-form-title">Banner 列表</h2>
          <span v-if="positionFilter" class="bw-list-filter">
            位置：{{ positionLabel(positionFilter) }}
            <button type="button" class="ed-tb-btn" aria-label="清除位置篩選" @click="positionFilter = ''">
              <UIcon name="i-lucide-x" />
            </button>
          </span>
        </div>

        <div v-if="loading" class="ed-empty-hint">載入中…</div>
        <div v-else-if="!filteredRows.length" class="ed-empty-hint">尚未新增任何 Banner</div>
        <div v-else class="bw-table-wrap">
          <table class="cms-table cms-table--rows">
            <thead>
              <tr>
                <th>預覽</th>
                <th>標題 / 位置</th>
                <th>生效期</th>
                <th>狀態</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in filteredRows" :id="`ed-banner-${row.id}`" :key="row.id">
                <td>
                  <img v-if="row.draft.image" class="cms-thumb" :src="row.draft.image" :alt="row.draft.title" />
                  <span v-else class="cms-thumb cms-thumb--empty">—</span>
                </td>
                <td>
                  <span class="cms-cell-title">{{ row.draft.title || '（未命名）' }}</span>
                  <span class="cms-cell-path">
                    {{ positionLabel(row.draft.position) }} · 排序 {{ sortOf(row) }}
                    <template v-if="row.draft.enabled === false"> · 已停用</template>
                  </span>
                </td>
                <td class="bw-time-cell">{{ fmtTime(row.draft.startAt) }} ~ {{ fmtTime(row.draft.endAt) }}</td>
                <td>
                  <span class="cms-badge" :class="row.status === 'published' ? 'cms-badge--published' : 'cms-badge--draft'">
                    {{ row.status === 'published' ? '已發佈' : '草稿' }}
                  </span>
                  <span v-if="isActive(row)" class="cms-badge cms-badge--muted">生效中</span>
                </td>
                <td class="bw-ops-cell">
                  <button class="cms-btn cms-btn--sm" :disabled="busy" @click="openEdit(row)">編輯</button>
                  <button class="cms-btn cms-btn--sm" :disabled="busy" @click="publish(row)">發佈</button>
                  <button v-if="row.status === 'published'" class="cms-btn cms-btn--sm" :disabled="busy" @click="retract(row)">
                    撤回
                  </button>
                  <button class="cms-btn cms-btn--sm cms-btn--danger" :disabled="busy" @click="remove(row)">刪除</button>
                  <VersionHistory :api-base="`/api/admin/entities/banners/${row.id}`" small @rolled-back="load" />
                  <SchedulePublish :api-base="`/api/admin/entities/banners/${row.id}`" small />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <aside class="ed-right" aria-label="Banner 概覽">
      <div class="ed-doc-tabs">
        <button class="ed-doc-tab is-active" type="button">Banner 概覽</button>
      </div>
      <div class="ed-doc-panel">
        <details class="ed-accordion" open>
          <summary>本頁狀態</summary>
          <div class="ed-accordion-body">
            <div class="ed-meta-list">
              <div class="ed-meta-row">
                <span class="ed-meta-key">Banner 總數</span>
                <span class="ed-meta-val">{{ rows.length }}</span>
              </div>
              <div class="ed-meta-row">
                <span class="ed-meta-key">已發佈</span>
                <span class="ed-meta-val">{{ publishedCount }}</span>
              </div>
              <div class="ed-meta-row">
                <span class="ed-meta-key">生效中</span>
                <span class="ed-meta-val">{{ activeCount }}</span>
              </div>
            </div>
          </div>
        </details>

        <details class="ed-accordion" open>
          <summary>位置與建議比例</summary>
          <div class="ed-accordion-body">
            <div v-for="p in POSITIONS" :key="p.value" class="bw-pos">
              <div class="bw-pos-name">{{ p.label }}</div>
              <div class="bw-pos-ratio">{{ p.ratio }}</div>
            </div>
          </div>
        </details>

        <details class="ed-accordion">
          <summary>使用提示</summary>
          <div class="ed-accordion-body">
            <p class="cms-hint">生效期以香港時間判斷；停用或不在生效期內的 Banner 前台不會顯示。</p>
            <p class="cms-hint">每個 Banner 獨立儲存草稿與發佈，撤回後前台立即不可見。</p>
          </div>
        </details>
      </div>
    </aside>
  </div>

</template>

<style scoped>
.bw-filter {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.bw-filter-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 7px 9px;
  font-size: 13px;
  font-family: inherit;
  color: var(--cms-ink-soft);
  background: transparent;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  text-align: left;
  transition: var(--cms-transition);
}
.bw-filter-btn:hover {
  background: var(--cms-line-soft);
}
.bw-filter-btn.is-active {
  color: var(--cms-brand-deep);
  background: var(--cms-brand-soft);
  font-weight: 500;
}
.bw-filter-count {
  flex-shrink: 0;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--cms-muted);
}
.bw-filter-btn.is-active .bw-filter-count {
  color: var(--cms-brand);
}
.bw-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}
.bw-title {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.3;
  color: var(--cms-ink);
}
.bw-sub {
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--cms-muted);
}
.bw-form {
  padding: 16px 18px;
  margin-bottom: 20px;
  background: #fbfcfe;
  border: 1px solid var(--cms-line);
  border-radius: 12px;
}
.bw-form-head,
.bw-list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.bw-form-head {
  margin-bottom: 14px;
}
.bw-list-head {
  margin: 6px 0 12px;
}
.bw-form-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--cms-ink);
}
.bw-sort-col {
  max-width: 170px;
}
.bw-form-foot {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}
.bw-list-filter {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--cms-ink-soft);
}
.bw-table-wrap {
  overflow-x: auto;
}
.bw-time-cell {
  font-size: 12px;
  color: #6b7280;
  white-space: nowrap;
}
.bw-ops-cell {
  white-space: nowrap;
}
.bw-ops-cell .cms-btn {
  margin-right: 4px;
}
.bw-pos + .bw-pos {
  padding-top: 8px;
  border-top: 1px solid var(--cms-line-soft);
}
.bw-pos-name {
  font-size: 12px;
  font-weight: 600;
  color: var(--cms-ink);
}
.bw-pos-ratio {
  margin-top: 2px;
  font-size: 12px;
  color: var(--cms-muted);
  line-height: 1.5;
}
</style>
