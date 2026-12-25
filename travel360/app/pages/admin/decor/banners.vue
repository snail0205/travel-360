<script setup lang="ts">
/**
 * 首頁 Banner 管理（/admin/decor/banners）。
 * - Banner 是內容實體（domain=banners），位置枚舉：首頁 PC / 首頁手機 / 高鐵頁推廣
 * - 生效期以香港時間判斷；停用或不在生效期內的前台不顯示
 * - 保存草稿 → 發佈整份生效；撤回後前台立即不可見
 */
definePageMeta({ layout: 'admin' })
useHead({ title: '首頁 Banner | 旅遊360 CMS' })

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
interface MediaItem {
  id: string
  url: string
  originalName: string | null
  alt: string | null
}

const POSITIONS = [
  { value: 'home_pc', label: '首頁 PC 輪播', ratio: '建議比例約 3.7:1（如 2220×600）' },
  { value: 'home_mobile', label: '首頁手機輪播', ratio: '建議比例約 16:9（如 1080×608）' },
  { value: 'rail_promo', label: '高鐵頁推廣', ratio: '沿用現有鐵路推廣比例（約 3:1）' }
]
const LINK_TYPES = [
  { value: 'custom', label: '自訂路徑' },
  { value: 'tour', label: '旅行團' },
  { value: 'category', label: '分類' },
  { value: 'destination', label: '目的地' },
  { value: 'guide', label: '攻略' },
  { value: 'page', label: '頁面' },
  { value: 'external', label: '外部連結' }
]

const rows = ref<BannerRow[]>([])
const loading = ref(true)
const busy = ref(false)
const errorMessage = ref('')
const fieldIssues = ref<FieldIssue[]>([])
const successMessage = ref('')

const formOpen = ref(false)
const editingId = ref<string | null>(null)
const editingVersion = ref(0)
const form = reactive({
  position: 'home_pc',
  title: '',
  image: '',
  linkType: 'custom',
  linkTarget: '',
  sort: 0,
  enabled: true,
  startAt: '',
  endAt: '',
  note: ''
})

const mediaOpen = ref(false)
const mediaList = ref<MediaItem[]>([])
const mediaQ = ref('')

const positionLabel = (v: string) => POSITIONS.find(p => p.value === v)?.label || v
const positionRatio = computed(() => POSITIONS.find(p => p.value === form.position)?.ratio || '')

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

function toInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function fromInput(v: string): string | null {
  if (!v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}
function fmtTime(value: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('zh-HK', { timeZone: 'Asia/Hong_Kong', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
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

function resetForm() {
  form.position = 'home_pc'
  form.title = ''
  form.image = ''
  form.linkType = 'custom'
  form.linkTarget = ''
  form.sort = 0
  form.enabled = true
  form.startAt = ''
  form.endAt = ''
  form.note = ''
}

function openCreate() {
  resetForm()
  editingId.value = null
  editingVersion.value = 0
  clearNotices()
  formOpen.value = true
}

function openEdit(row: BannerRow) {
  const d = row.draft
  form.position = d.position || 'home_pc'
  form.title = d.title || ''
  form.image = d.image || ''
  form.linkType = d.link?.type || 'custom'
  form.linkTarget = d.link?.target || ''
  form.sort = typeof d.sort === 'number' ? d.sort : 0
  form.enabled = d.enabled !== false
  form.startAt = toInput(d.startAt)
  form.endAt = toInput(d.endAt)
  form.note = d.note || ''
  editingId.value = row.id
  editingVersion.value = row.version
  clearNotices()
  formOpen.value = true
}

function closeForm() {
  formOpen.value = false
  editingId.value = null
  editingVersion.value = 0
}

function buildDraft(): BannerDraft {
  return {
    position: form.position,
    title: form.title.trim(),
    image: form.image.trim(),
    link: { type: form.linkType, target: form.linkTarget.trim() },
    sort: Number(form.sort) || 0,
    enabled: form.enabled,
    startAt: fromInput(form.startAt),
    endAt: fromInput(form.endAt),
    note: form.note.trim()
  }
}

async function submit() {
  busy.value = true
  clearNotices()
  const draft = buildDraft()
  try {
    if (editingId.value) {
      const res = await $fetch<{ data: { version: number } }>(`/api/admin/entities/banners/${editingId.value}`, {
        method: 'PATCH',
        body: { version: editingVersion.value, draft }
      })
      editingVersion.value = res.data.version
      successMessage.value = `草稿已儲存（版本 ${res.data.version}）`
    } else {
      await $fetch('/api/admin/entities/banners', { method: 'POST', body: { draft } })
      successMessage.value = 'Banner 草稿已建立'
    }
    closeForm()
    await load()
  } catch (err) {
    errorMessage.value = apiError(err, '儲存失敗')
    fieldIssues.value = extractIssues(err)
  } finally {
    busy.value = false
  }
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
      : `已發佈（失效緩存標籤：${res.data.invalidatedTags.join('、')}）`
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

async function openMedia() {
  mediaOpen.value = true
  await loadMedia()
}
async function loadMedia() {
  const res = await $fetch<{ data: { items: MediaItem[] } }>('/api/admin/media', {
    query: { q: mediaQ.value || undefined, pageSize: 48 }
  })
  mediaList.value = res.data.items
}
function pickMedia(item: MediaItem) {
  form.image = item.url
  mediaOpen.value = false
}

onMounted(load)
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <div>
        <h1 class="cms-page-title">首頁 Banner</h1>
        <p class="cms-page-sub">管理首頁 PC / 手機輪播與高鐵頁推廣橫幅；可設定生效期，發佈後才對外顯示。</p>
      </div>
      <button class="cms-btn cms-btn--primary" :disabled="busy" @click="openCreate">＋ 新增 Banner</button>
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

    <!-- 編輯表單 -->
    <div v-if="formOpen" class="cms-card">
      <div class="cms-card-head">
        <h2 class="cms-card-title">{{ editingId ? '編輯 Banner' : '新增 Banner' }}</h2>
        <button class="cms-btn cms-btn--sm" @click="closeForm">取消</button>
      </div>

      <div class="cms-row">
        <label class="cms-col">
          <span class="cms-label">位置</span>
          <select v-model="form.position" class="cms-select">
            <option v-for="p in POSITIONS" :key="p.value" :value="p.value">{{ p.label }}</option>
          </select>
          <span class="cms-hint">{{ positionRatio }}</span>
        </label>
        <label class="cms-col">
          <span class="cms-label">標題</span>
          <input v-model="form.title" class="cms-input" type="text" maxlength="80" placeholder="Banner 標題（後台辨識 / 圖片 alt）" />
        </label>
      </div>

      <div class="cms-field">
        <span class="cms-label">圖片</span>
        <div class="img-row">
          <input v-model="form.image" class="cms-input" type="text" placeholder="/images/carousel-1.webp" />
          <button class="cms-btn cms-btn--sm" @click="openMedia">從素材庫選擇</button>
        </div>
        <div v-if="form.image" class="img-preview">
          <img :src="form.image" alt="預覽" />
        </div>
      </div>

      <div class="cms-row">
        <label class="cms-col">
          <span class="cms-label">連結類型</span>
          <select v-model="form.linkType" class="cms-select">
            <option v-for="t in LINK_TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
          </select>
        </label>
        <label class="cms-col">
          <span class="cms-label">連結目標</span>
          <input v-model="form.linkTarget" class="cms-input" type="text" placeholder="如 CR-GLG04 / guangdong / https://…" />
        </label>
        <label class="cms-col sort-col">
          <span class="cms-label">排序</span>
          <input v-model.number="form.sort" class="cms-input" type="number" min="0" />
        </label>
      </div>

      <div class="cms-row">
        <label class="cms-col">
          <span class="cms-label">開始時間（香港時間）</span>
          <input v-model="form.startAt" class="cms-input" type="datetime-local" />
          <span class="cms-hint">留空表示立即生效</span>
        </label>
        <label class="cms-col">
          <span class="cms-label">結束時間（香港時間）</span>
          <input v-model="form.endAt" class="cms-input" type="datetime-local" />
          <span class="cms-hint">留空表示長期有效</span>
        </label>
        <label class="cms-col sort-col">
          <span class="cms-label">啟用</span>
          <label class="cms-checkbox"><input v-model="form.enabled" type="checkbox" /> 顯示此 Banner</label>
        </label>
      </div>

      <label class="cms-field">
        <span class="cms-label">備註（僅後台）</span>
        <input v-model="form.note" class="cms-input" type="text" maxlength="120" placeholder="可選" />
      </label>

      <button class="cms-btn cms-btn--primary" :disabled="busy" @click="submit">
        {{ busy ? '處理中…' : (editingId ? '儲存草稿' : '建立草稿') }}
      </button>
    </div>

    <!-- 素材挑選 -->
    <div v-if="mediaOpen" class="cms-card media-panel">
      <div class="cms-card-head">
        <h2 class="cms-card-title">選擇素材</h2>
        <button class="cms-btn cms-btn--sm" @click="mediaOpen = false">關閉</button>
      </div>
      <div class="media-search">
        <input v-model="mediaQ" class="cms-input" type="text" placeholder="搜尋檔名 / alt" @keyup.enter="loadMedia" />
        <button class="cms-btn cms-btn--sm" @click="loadMedia">搜尋</button>
      </div>
      <div v-if="!mediaList.length" class="cms-empty">沒有素材，請先到「媒體庫」上傳。</div>
      <div v-else class="media-grid">
        <button v-for="m in mediaList" :key="m.id" class="media-cell" :title="m.alt || m.originalName || ''" @click="pickMedia(m)">
          <img :src="m.url" :alt="m.alt || m.originalName || ''" loading="lazy" />
        </button>
      </div>
    </div>

    <!-- 列表 -->
    <div class="cms-card">
      <h2 class="cms-card-title">Banner 列表</h2>
      <div v-if="loading" class="cms-empty">載入中…</div>
      <div v-else-if="!rows.length" class="cms-empty">尚未新增任何 Banner</div>
      <table v-else class="cms-table cms-table--rows">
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
          <tr v-for="row in rows" :key="row.id">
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
            <td class="time-cell">{{ fmtTime(row.draft.startAt) }} ~ {{ fmtTime(row.draft.endAt) }}</td>
            <td>
              <span class="cms-badge" :class="row.status === 'published' ? 'cms-badge--published' : 'cms-badge--draft'">
                {{ row.status === 'published' ? '已發佈' : '草稿' }}
              </span>
              <span v-if="isActive(row)" class="cms-badge cms-badge--muted">生效中</span>
            </td>
            <td class="ops-cell">
              <button class="cms-btn cms-btn--sm" :disabled="busy" @click="openEdit(row)">編輯</button>
              <button class="cms-btn cms-btn--sm" :disabled="busy" @click="publish(row)">發佈</button>
              <button v-if="row.status === 'published'" class="cms-btn cms-btn--sm" :disabled="busy" @click="retract(row)">撤回</button>
              <button class="cms-btn cms-btn--sm cms-btn--danger" :disabled="busy" @click="remove(row)">刪除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.img-row {
  display: flex;
  gap: 8px;
}
.img-row .cms-input {
  flex: 1;
}
.img-preview {
  margin-top: 8px;
}
.img-preview img {
  max-width: 320px;
  max-height: 120px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
}
.sort-col {
  max-width: 160px;
}
.media-panel {
  margin-bottom: 16px;
}
.media-search {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.media-search .cms-input {
  max-width: 280px;
}
.media-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 10px;
  max-height: 360px;
  overflow-y: auto;
}
.media-cell {
  padding: 0;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  background: #fff;
  cursor: pointer;
  overflow: hidden;
  aspect-ratio: 4 / 3;
}
.media-cell:hover {
  border-color: #16a34a;
}
.media-cell img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.time-cell {
  font-size: 12px;
  color: #6b7280;
  white-space: nowrap;
}
.ops-cell {
  white-space: nowrap;
}
.ops-cell .cms-btn {
  margin-right: 4px;
}
</style>
