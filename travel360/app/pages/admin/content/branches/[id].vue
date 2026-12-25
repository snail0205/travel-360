<script setup lang="ts">
/**
 * 分行編輯器（/admin/content/branches/[id]）。
 * - 基本資料：名稱、地址、電話（顯示文案 + 撥號數字）、傳真、地區、旗艦門店、啟用、排序
 * - 門面圖片：路徑可直接填，或從素材庫選擇；另填替代文字（alt）
 * - 地圖連結（P1，可留空）
 * 保存只寫草稿，發佈才前台生效；撤回後前台回退內建分行；刪除為硬刪除。
 */
import { createBranchDoc, type BranchDoc } from '~~/shared/cms/branches'

definePageMeta({ layout: 'admin' })
useHead({ title: '編輯分行 | 旅遊360 CMS' })

interface EntityRow {
  id: string
  code: string | null
  draft: unknown
  published: unknown
  version: number
  status: string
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

const route = useRoute()
const id = String(route.params.id)

const doc = ref<BranchDoc>(createBranchDoc())
const code = ref('')
const version = ref(0)
const status = ref('draft')
const publishedAt = ref<string | null>(null)
const updatedAt = ref<string | null>(null)
const snapshot = ref('')
const loading = ref(true)
const notFound = ref(false)
const busy = ref(false)
const errorMessage = ref('')
const fieldIssues = ref<FieldIssue[]>([])
const successMessage = ref('')

const dirty = computed(() => JSON.stringify(doc.value) !== snapshot.value)
const isPublished = computed(() => status.value === 'published')

// ---------------------------------------------------------------------------
// 正規化：用骨架補齊草稿，相容舊資料（早期 seed 沒有 fax/area/mapUrl 等欄位）
// ---------------------------------------------------------------------------

function normalizeBranch(raw: unknown, fallbackCode: string): BranchDoc {
  const base = createBranchDoc(fallbackCode)
  const source = (raw ?? {}) as Partial<BranchDoc>
  return {
    ...base,
    code: typeof source.code === 'string' && source.code ? source.code : fallbackCode,
    name: typeof source.name === 'string' ? source.name : base.name,
    image: typeof source.image === 'string' ? source.image : base.image,
    imageAlt: typeof source.imageAlt === 'string' ? source.imageAlt : base.imageAlt,
    address: typeof source.address === 'string' ? source.address : base.address,
    phone: typeof source.phone === 'string' ? source.phone : base.phone,
    phoneDigits: typeof source.phoneDigits === 'string' ? source.phoneDigits : base.phoneDigits,
    fax: typeof source.fax === 'string' ? source.fax : base.fax,
    area: typeof source.area === 'string' ? source.area : base.area,
    flagship: source.flagship === true,
    enabled: source.enabled !== false,
    sort: typeof source.sort === 'number' && Number.isFinite(source.sort) ? source.sort : base.sort,
    mapUrl: typeof source.mapUrl === 'string' ? source.mapUrl : base.mapUrl
  }
}

// ---------------------------------------------------------------------------
// 載入 / 保存 / 發佈 / 撤回 / 刪除
// ---------------------------------------------------------------------------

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

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ data: EntityRow }>(`/api/admin/entities/branches/${id}`)
    const row = res.data
    const fallbackCode = row.code || ''
    doc.value = normalizeBranch(row.draft, fallbackCode)
    code.value = fallbackCode
    version.value = row.version
    status.value = row.status
    publishedAt.value = row.publishedAt
    updatedAt.value = row.updatedAt
    snapshot.value = JSON.stringify(doc.value)
  } catch (err) {
    const data = (err as { data?: { error?: { code?: string } } })?.data
    if (data?.error?.code === 'NOT_FOUND') notFound.value = true
    else errorMessage.value = apiError(err, '載入分行失敗')
  } finally {
    loading.value = false
  }
}

async function saveDraft(showMessage = true): Promise<boolean> {
  busy.value = true
  clearNotices()
  try {
    const res = await $fetch<{ data: { version: number; updatedAt: string } }>(
      `/api/admin/entities/branches/${id}`,
      { method: 'PATCH', body: { version: version.value, draft: doc.value } }
    )
    version.value = res.data.version
    updatedAt.value = res.data.updatedAt
    snapshot.value = JSON.stringify(doc.value)
    if (showMessage) successMessage.value = `草稿已儲存（版本 ${version.value}）`
    return true
  } catch (err) {
    errorMessage.value = apiError(err, '儲存草稿失敗')
    fieldIssues.value = extractIssues(err)
    return false
  } finally {
    busy.value = false
  }
}

async function publish() {
  if (dirty.value) {
    const saved = await saveDraft(false)
    if (!saved) return
  }
  busy.value = true
  clearNotices()
  try {
    const res = await $fetch<{
      data: { unchanged: boolean; invalidatedTags: string[]; warnings: FieldIssue[] }
    }>(`/api/admin/entities/branches/${id}/publish`, { method: 'POST' })
    if (res.data.unchanged) {
      successMessage.value = '草稿與已發佈內容一致，無需重複發佈'
    } else {
      successMessage.value = `已發佈（失效緩存標籤：${res.data.invalidatedTags.join('、')}）`
      if (res.data.warnings?.length) fieldIssues.value = res.data.warnings
    }
    await load()
  } catch (err) {
    errorMessage.value = apiError(err, '發佈失敗')
    fieldIssues.value = extractIssues(err)
  } finally {
    busy.value = false
  }
}

async function retract() {
  if (!window.confirm('撤回後前台將改用內建分行資料，確定撤回？')) return
  busy.value = true
  clearNotices()
  try {
    await $fetch(`/api/admin/entities/branches/${id}/retract`, { method: 'POST' })
    successMessage.value = '已撤回（前台不再套用已發佈版本）'
    await load()
  } catch (err) {
    errorMessage.value = apiError(err, '撤回失敗')
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (!window.confirm('確定刪除此分行？此操作不可還原。')) return
  busy.value = true
  clearNotices()
  try {
    await $fetch(`/api/admin/entities/branches/${id}`, { method: 'DELETE' })
    await navigateTo('/admin/content/branches')
  } catch (err) {
    errorMessage.value = apiError(err, '刪除失敗')
    busy.value = false
  }
}

// ---------------------------------------------------------------------------
// 素材庫選擇
// ---------------------------------------------------------------------------

const mediaOpen = ref(false)
const mediaList = ref<MediaItem[]>([])
const mediaQ = ref('')

async function loadMedia() {
  const res = await $fetch<{ data: { items: MediaItem[] } }>('/api/admin/media', {
    query: { q: mediaQ.value || undefined, pageSize: 48 }
  })
  mediaList.value = res.data.items
}
function openMedia() {
  mediaOpen.value = true
  void loadMedia()
}
function pickMedia(item: MediaItem) {
  doc.value.image = item.url
  if (!doc.value.imageAlt && item.alt) doc.value.imageAlt = item.alt
  mediaOpen.value = false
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

onMounted(load)
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <div>
        <h1 class="cms-page-title">{{ loading ? '載入中…' : (doc.name || '分行') }}</h1>
        <p class="cms-page-sub">
          代碼 <code>{{ code || '—' }}</code>　·　前台路徑 /branches
        </p>
      </div>
      <div class="status">
        <NuxtLink class="cms-btn cms-btn--sm" to="/admin/content/branches">返回列表</NuxtLink>
        <a v-if="isPublished" class="cms-btn cms-btn--sm" href="/branches" target="_blank" rel="noopener">查看前台</a>
        <a class="cms-btn cms-btn--sm" href="/branches?preview=1" target="_blank" rel="noopener">預覽草稿</a>
      </div>
    </div>

    <div v-if="loading" class="cms-card cms-empty">載入中…</div>
    <div v-else-if="notFound" class="cms-card cms-empty">找不到此分行，可能已被刪除。</div>

    <template v-else>
      <div v-if="errorMessage" class="cms-errors">
        {{ errorMessage }}
        <ul v-if="fieldIssues.length">
          <li v-for="(issue, i) in fieldIssues" :key="i">
            <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
          </li>
        </ul>
      </div>
      <div v-if="successMessage" class="cms-alert cms-alert--ok">{{ successMessage }}</div>

      <div class="cms-card">
        <div class="action-bar">
          <span class="cms-badge" :class="isPublished ? 'cms-badge--published' : 'cms-badge--draft'">
            {{ isPublished ? '已發佈' : '草稿' }}
          </span>
          <span class="cms-badge cms-badge--muted">v{{ version }}</span>
          <button class="cms-btn cms-btn--primary" :disabled="busy || !dirty" @click="saveDraft()">
            {{ busy ? '處理中…' : '儲存草稿' }}
          </button>
          <button class="cms-btn" :disabled="busy" @click="publish">發佈</button>
          <button class="cms-btn" :disabled="busy || !isPublished" @click="retract">撤回</button>
          <button class="cms-btn cms-btn--danger" :disabled="busy" @click="remove">刪除</button>
          <span v-if="dirty" class="dirty">有未儲存的修改</span>
          <span class="meta">上次發佈：{{ fmtTime(publishedAt) }}　·　最近儲存：{{ fmtTime(updatedAt) }}</span>
        </div>
      </div>

      <div class="cms-card">
        <h2 class="cms-card-title">基本資料</h2>
        <div class="cms-row">
          <label class="cms-col cms-field">
            <span class="cms-label">分行名稱</span>
            <input v-model="doc.name" class="cms-input" type="text" maxlength="60" placeholder="如 旺角分行" />
          </label>
          <label class="cms-col cms-field">
            <span class="cms-label">地區</span>
            <input v-model="doc.area" class="cms-input" type="text" maxlength="20" placeholder="如 九龍 / 港島 / 新界" />
            <span class="cms-hint">後台分組與排錯用，可留空</span>
          </label>
          <label class="cms-col cms-field small">
            <span class="cms-label">排序（小在前）</span>
            <input v-model.number="doc.sort" class="cms-input" type="number" />
          </label>
        </div>
        <div class="cms-field">
          <span class="cms-label">地址</span>
          <input v-model="doc.address" class="cms-input" type="text" maxlength="160" placeholder="如 旺角 招商永隆銀行中心 3樓313室" />
        </div>
        <div class="cms-row">
          <label class="cms-col cms-field">
            <span class="cms-label">電話（顯示文案）</span>
            <input v-model="doc.phone" class="cms-input" type="text" maxlength="30" placeholder="如 2332 6933" />
          </label>
          <label class="cms-col cms-field">
            <span class="cms-label">撥號數字（可留空，自動由電話推導）</span>
            <input v-model="doc.phoneDigits" class="cms-input" type="text" maxlength="20" placeholder="如 23326933" />
            <span class="cms-hint">服務端會去除非數字並校驗 8 位香港號碼，用於生成 tel: 連結</span>
          </label>
          <label class="cms-col cms-field small">
            <span class="cms-label">傳真</span>
            <input v-model="doc.fax" class="cms-input" type="text" maxlength="30" placeholder="可留空" />
          </label>
        </div>
        <div class="cms-row">
          <label class="cms-col cms-field">
            <span class="cms-label">地圖連結（可留空）</span>
            <input v-model="doc.mapUrl" class="cms-input" type="url" maxlength="400" placeholder="https://…" />
          </label>
          <div class="cms-col end checks">
            <label class="cms-checkbox">
              <input v-model="doc.flagship" type="checkbox" />
              <span>旗艦門店</span>
            </label>
            <label class="cms-checkbox">
              <input v-model="doc.enabled" type="checkbox" />
              <span>前台啟用</span>
            </label>
          </div>
        </div>
      </div>

      <div class="cms-card">
        <h2 class="cms-card-title">門面圖片</h2>
        <div class="cms-field">
          <span class="cms-label">圖片路徑</span>
          <div class="img-row">
            <input v-model="doc.image" class="cms-input" type="text" placeholder="/images/MK.png" />
            <button class="cms-btn cms-btn--sm" @click="openMedia">從素材庫選擇</button>
          </div>
          <div v-if="doc.image" class="img-preview"><img :src="doc.image" alt="預覽" /></div>
        </div>
        <div class="cms-field">
          <span class="cms-label">圖片替代文字（alt）</span>
          <input v-model="doc.imageAlt" class="cms-input" type="text" maxlength="120" placeholder="如 旺角分行門市" />
        </div>
      </div>
    </template>

    <!-- 素材庫彈窗 -->
    <div v-if="mediaOpen" class="media-modal" @click.self="mediaOpen = false">
      <div class="media-box">
        <div class="media-head">
          <h3>選擇素材</h3>
          <button class="cms-btn cms-btn--sm" @click="mediaOpen = false">關閉</button>
        </div>
        <div class="cms-toolbar">
          <input v-model="mediaQ" class="cms-input" type="text" placeholder="搜尋素材" @keydown.enter="loadMedia" />
          <button class="cms-btn cms-btn--sm" @click="loadMedia">搜尋</button>
        </div>
        <div v-if="!mediaList.length" class="cms-empty">沒有符合的素材</div>
        <div v-else class="media-grid">
          <button v-for="item in mediaList" :key="item.id" class="media-cell" @click="pickMedia(item)">
            <img :src="item.url" :alt="item.alt || item.originalName || ''" />
            <span class="media-name">{{ item.originalName || item.url }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  flex-wrap: wrap;
}

.action-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.dirty {
  color: #b45309;
  font-size: 12px;
}

.meta {
  font-size: 12px;
  color: #6b7280;
  margin-left: 8px;
}

.cms-col.small {
  flex: 0 0 160px;
  min-width: 140px;
}

.cms-col.end {
  flex: 0 0 auto;
  min-width: 200px;
  display: flex;
  align-items: center;
  gap: 14px;
  padding-top: 20px;
}

.img-row {
  display: flex;
  gap: 8px;
  align-items: center;
}

.img-preview {
  margin-top: 8px;
}

.img-preview img {
  max-width: 260px;
  border-radius: 6px;
  border: 1px solid #e5e7eb;
}

code {
  padding: 2px 6px;
  font-size: 12px;
  background: #f3f4f6;
  border-radius: 4px;
}

.media-modal {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 60;
}

.media-box {
  width: min(880px, 92vw);
  max-height: 82vh;
  overflow: auto;
  background: #fff;
  border-radius: 10px;
  padding: 16px;
}

.media-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.media-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 10px;
  margin-top: 10px;
}

.media-cell {
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 6px;
  background: #fff;
  cursor: pointer;
  text-align: center;
}

.media-cell:hover {
  border-color: #2563eb;
}

.media-cell img {
  width: 100%;
  height: 90px;
  object-fit: cover;
  border-radius: 4px;
}

.media-name {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  color: #6b7280;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
