<script setup lang="ts">
/**
 * FAQ 分組編輯器（/admin/content/faq-groups/[id]）。
 * - 基本資訊：分組標題、顯示位置（scope）、整組啟用、排序
 * - 題目清單：問題 + 逐行答案（每行一段，行首「•」前台渲染為圓點清單）+ 單題啟用 + 上下移 / 刪除
 * 保存只寫草稿，發佈才前台生效；撤回後前台回退內建問答；刪除為硬刪除。
 */
import { FAQ_SCOPES, createFaqGroupDoc, isFaqScope, type FaqGroupDoc, type FaqItemDoc, type FaqScope } from '~~/shared/cms/faqs'

definePageMeta({ layout: 'admin' })
useHead({ title: '編輯 FAQ 分組 | 旅遊360 CMS' })

interface EntityRow {
  id: string
  code: string | null
  /** 索引列：顯示位置（舊資料的文檔內可能沒有 scope，以此列為準） */
  scope: string | null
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

const route = useRoute()
const id = String(route.params.id)

const doc = ref<FaqGroupDoc>(createFaqGroupDoc('', 'all'))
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
const previewPath = computed(() => FAQ_SCOPES.find(s => s.value === doc.value.scope)?.previewPath || '/faq')

// ---------------------------------------------------------------------------
// 正規化：用骨架補齊草稿，相容舊資料（seed 早期版本沒有 code/scope/enabled）
// ---------------------------------------------------------------------------

function normalizeFaqDoc(raw: unknown, fallbackCode: string, fallbackScope: FaqScope): FaqGroupDoc {
  const base = createFaqGroupDoc(fallbackCode, fallbackScope)
  const source = (raw ?? {}) as Partial<FaqGroupDoc> & { items?: unknown }
  const rawItems = Array.isArray(source.items) ? source.items : []
  const items: FaqItemDoc[] = rawItems.map((rawItem, index) => {
    const item = (rawItem ?? {}) as unknown as Record<string, unknown>
    const answer = Array.isArray(item.a)
      ? item.a.filter((v): v is string => typeof v === 'string')
      : typeof item.a === 'string'
        ? item.a.split('\n')
        : ['']
    return {
      q: typeof item.q === 'string' ? item.q : '',
      a: answer.length ? answer : [''],
      sort: typeof item.sort === 'number' && Number.isFinite(item.sort) ? item.sort : index,
      enabled: item.enabled !== false
    }
  })
  return {
    ...base,
    code: typeof source.code === 'string' && source.code ? source.code : fallbackCode,
    category: typeof source.category === 'string' ? source.category : '',
    scope: typeof source.scope === 'string' && isFaqScope(source.scope) ? source.scope : fallbackScope,
    sort: typeof source.sort === 'number' && Number.isFinite(source.sort) ? source.sort : 0,
    enabled: source.enabled !== false,
    items: items.length ? items : base.items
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
    const res = await $fetch<{ data: EntityRow }>(`/api/admin/entities/faq-groups/${id}`)
    const row = res.data
    const fallbackCode = row.code || ''
    const fallbackScope: FaqScope = typeof row.scope === 'string' && isFaqScope(row.scope) ? row.scope : 'all'
    doc.value = normalizeFaqDoc(row.draft, fallbackCode, fallbackScope)
    code.value = fallbackCode
    version.value = row.version
    status.value = row.status
    publishedAt.value = row.publishedAt
    updatedAt.value = row.updatedAt
    snapshot.value = JSON.stringify(doc.value)
  } catch (err) {
    const data = (err as { data?: { error?: { code?: string } } })?.data
    if (data?.error?.code === 'NOT_FOUND') notFound.value = true
    else errorMessage.value = apiError(err, '載入 FAQ 分組失敗')
  } finally {
    loading.value = false
  }
}

/** 送出前重排題目 sort 為 0..n，避免後台調整順序後排序值散亂 */
function prepareDoc(): FaqGroupDoc {
  const items = doc.value.items.map((item, index) => ({
    q: item.q,
    a: item.a.map(line => line.trim()).filter(Boolean),
    sort: index,
    enabled: item.enabled
  }))
  return { ...doc.value, items }
}

async function saveDraft(showMessage = true): Promise<boolean> {
  busy.value = true
  clearNotices()
  try {
    const payload = prepareDoc()
    const res = await $fetch<{ data: { version: number; updatedAt: string } }>(
      `/api/admin/entities/faq-groups/${id}`,
      { method: 'PATCH', body: { version: version.value, draft: payload } }
    )
    doc.value = payload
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
    }>(`/api/admin/entities/faq-groups/${id}/publish`, { method: 'POST' })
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
  if (!window.confirm('撤回後前台將改用內建問答，確定撤回？')) return
  busy.value = true
  clearNotices()
  try {
    await $fetch(`/api/admin/entities/faq-groups/${id}/retract`, { method: 'POST' })
    successMessage.value = '已撤回（前台不再套用已發佈版本）'
    await load()
  } catch (err) {
    errorMessage.value = apiError(err, '撤回失敗')
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (!window.confirm('確定刪除此 FAQ 分組？此操作不可還原。')) return
  busy.value = true
  clearNotices()
  try {
    await $fetch(`/api/admin/entities/faq-groups/${id}`, { method: 'DELETE' })
    await navigateTo('/admin/content/faq-groups')
  } catch (err) {
    errorMessage.value = apiError(err, '刪除失敗')
    busy.value = false
  }
}

// ---------------------------------------------------------------------------
// 題目清單操作
// ---------------------------------------------------------------------------

/** 答案編輯：textarea 一行一段，寫回 string[] */
function setAnswer(item: FaqItemDoc, event: Event) {
  const value = (event.target as HTMLTextAreaElement).value
  item.a = value.split('\n')
}

function addItem() {
  doc.value.items.push({ q: '', a: [''], sort: doc.value.items.length, enabled: true })
}

function moveItem(index: number, delta: number) {
  const list = doc.value.items
  const target = index + delta
  if (target < 0 || target >= list.length) return
  const [item] = list.splice(index, 1)
  list.splice(target, 0, item!)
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
        <h1 class="cms-page-title">{{ loading ? '載入中…' : (doc.category || 'FAQ 分組') }}</h1>
        <p class="cms-page-sub">{{ FAQ_SCOPES.find(s => s.value === doc.scope)?.label }}</p>
      </div>
      <div class="status">
        <NuxtLink class="cms-btn cms-btn--sm" to="/admin/content/faq-groups">返回列表</NuxtLink>
        <a v-if="isPublished" class="cms-btn cms-btn--sm" :href="previewPath" target="_blank" rel="noopener">查看前台</a>
        <a class="cms-btn cms-btn--sm" :href="`${previewPath}?preview=1`" target="_blank" rel="noopener">預覽草稿</a>
      </div>
    </div>

    <div v-if="loading" class="cms-card cms-empty">載入中…</div>
    <div v-else-if="notFound" class="cms-card cms-empty">找不到此 FAQ 分組，可能已被刪除。</div>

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
          <button class="cms-btn cms-btn--primary" :disabled="busy || !dirty" @click="saveDraft()">
            {{ busy ? '處理中…' : '儲存草稿' }}
          </button>
          <button class="cms-btn" :disabled="busy" @click="publish">發佈</button>
          <button class="cms-btn" :disabled="busy || !isPublished" @click="retract">撤回</button>
          <button class="cms-btn cms-btn--danger" :disabled="busy" @click="remove">刪除</button>
          <VersionHistory :api-base="`/api/admin/entities/faq-groups/${id}`" :dirty="dirty" @rolled-back="load" />
          <SchedulePublish :api-base="`/api/admin/entities/faq-groups/${id}`" :dirty="dirty" :before-schedule="() => saveDraft(false)" />
          <span v-if="dirty" class="dirty">有未儲存的修改</span>
          <span class="meta">上次發佈：{{ fmtTime(publishedAt) }}　·　最近儲存：{{ fmtTime(updatedAt) }}</span>
        </div>
      </div>

      <div class="cms-card">
        <h2 class="cms-card-title">基本資訊</h2>
        <div class="cms-row">
          <label class="cms-col cms-field">
            <span class="cms-label">分組標題</span>
            <input v-model="doc.category" class="cms-input" type="text" maxlength="80" placeholder="如 一、報名及預訂；平鋪頁可留空" />
          </label>
          <label class="cms-col cms-field">
            <span class="cms-label">顯示位置</span>
            <select v-model="doc.scope" class="cms-select">
              <option v-for="s in FAQ_SCOPES" :key="s.value" :value="s.value">{{ s.label }}</option>
            </select>
            <span class="cms-hint">{{ FAQ_SCOPES.find(s => s.value === doc.scope)?.hint }}</span>
          </label>
          <label class="cms-col cms-field small">
            <span class="cms-label">排序（小在前）</span>
            <input v-model.number="doc.sort" class="cms-input" type="number" />
          </label>
          <label class="cms-col end cms-checkbox">
            <input v-model="doc.enabled" type="checkbox" />
            <span>整組啟用（取消勾選則所有引用位置都不顯示）</span>
          </label>
        </div>
      </div>

      <div class="cms-card">
        <h2 class="cms-card-title">題目清單（共 {{ doc.items.length }} 題）</h2>
        <div v-for="(item, i) in doc.items" :key="i" class="row-card" :class="{ 'row-card--disabled': !item.enabled }">
          <div class="cms-row">
            <label class="cms-col cms-field">
              <span class="cms-label">問題 Q{{ i + 1 }}</span>
              <input v-model="item.q" class="cms-input" type="text" maxlength="200" placeholder="輸入問題" />
            </label>
            <div class="cms-col end">
              <label class="cms-checkbox">
                <input v-model="item.enabled" type="checkbox" />
                <span>啟用</span>
              </label>
              <button class="cms-btn cms-btn--sm" :disabled="i === 0" @click="moveItem(i, -1)">上移</button>
              <button class="cms-btn cms-btn--sm" :disabled="i === doc.items.length - 1" @click="moveItem(i, 1)">下移</button>
              <button class="cms-btn cms-btn--sm cms-btn--danger" @click="doc.items.splice(i, 1)">刪除</button>
            </div>
          </div>
          <div class="cms-field">
            <span class="cms-label">答案（一行一段；行首加「• 」會在前台渲染為圓點清單）</span>
            <textarea
              class="cms-textarea"
              rows="5"
              :value="item.a.join('\n')"
              @input="setAnswer(item, $event)"
            />
          </div>
        </div>
        <button class="cms-btn cms-btn--sm" @click="addItem">＋ 新增題目</button>
      </div>
    </template>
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
  flex: 0 0 140px;
  min-width: 120px;
}

.cms-col.end {
  flex: 0 0 auto;
  min-width: 220px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding-top: 20px;
}

.row-card {
  border: 1px solid #f3f4f6;
  border-radius: 6px;
  padding: 12px 12px 4px;
  margin-bottom: 12px;
  background: #fafafa;
}

.row-card--disabled {
  opacity: 0.6;
}

code {
  padding: 2px 6px;
  font-size: 12px;
  background: #f3f4f6;
  border-radius: 4px;
}
</style>
