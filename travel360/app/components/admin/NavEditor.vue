<script setup lang="ts">
/**
 * 導航菜單編輯器（模組 key='nav'）。
 * - 兩級結構：頂層項目可掛子項，行內可上移/下移/刪除
 * - 連結統一為 `{ type, target }` 物件（站內引用保存 id/key，輸出時由倉儲層解析為路徑）
 * - 保存只寫草稿，發佈整份生效，撤回則前台不再套用（沿用模組統一流程）
 */
interface LinkRef {
  type: string
  target: string
}
interface NavChild {
  id: string
  label: string
  enabled: boolean
  link: LinkRef
}
interface NavItem extends NavChild {
  children: NavChild[]
}
interface NavDoc {
  items: NavItem[]
}

interface ModuleRow {
  key: string
  draft: unknown
  published: unknown
  version: number
  publishedAt: string | null
  updatedAt: string
}

interface FieldIssue {
  level: string
  field: string
  message: string
}

const LINK_TYPES = [
  { value: 'custom', label: '自訂路徑', hint: '如 /high-speed-rail' },
  { value: 'page', label: '頁面', hint: '頁面 code，如 about-us' },
  { value: 'category', label: '分類', hint: '分類 key，如 long-haul' },
  { value: 'destination', label: '目的地', hint: '目的地 slug' },
  { value: 'guide', label: '攻略', hint: '攻略 slug' },
  { value: 'tour', label: '旅行團', hint: '團號，如 CR-GLG04' },
  { value: 'anchor', label: '頁內錨點', hint: '如 #tours' },
  { value: 'external', label: '外部連結', hint: 'https://…' }
]

function newLink(type = 'custom', target = ''): LinkRef {
  return { type, target }
}
function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`
}
function emptyDoc(): NavDoc {
  return { items: [] }
}

/** 用預設結構補齊草稿，避免舊資料缺欄位導致模板報錯 */
function normalize(raw: unknown): NavDoc {
  const doc = (raw ?? {}) as Partial<NavDoc>
  const items = Array.isArray(doc.items) ? doc.items : []
  return {
    items: items.map((item, i) => ({
      id: item?.id || newId('nav'),
      label: item?.label || '',
      enabled: item?.enabled !== false,
      link: {
        type: item?.link?.type || 'custom',
        target: item?.link?.target || ''
      },
      children: Array.isArray(item?.children)
        ? item.children.map(child => ({
            id: child?.id || newId('sub'),
            label: child?.label || '',
            enabled: child?.enabled !== false,
            link: { type: child?.link?.type || 'custom', target: child?.link?.target || '' }
          }))
        : []
    }))
  }
}

function hintFor(type: string): string {
  return LINK_TYPES.find(t => t.value === type)?.hint || ''
}

const form = ref<NavDoc>(emptyDoc())
const version = ref(0)
const publishedAt = ref<string | null>(null)
const updatedAt = ref<string | null>(null)
const snapshot = ref(JSON.stringify(emptyDoc()))
const loading = ref(true)
const busy = ref(false)
const errorMessage = ref('')
const fieldIssues = ref<FieldIssue[]>([])
const successMessage = ref('')

const dirty = computed(() => JSON.stringify(form.value) !== snapshot.value)
const isPublished = computed(() => !!publishedAt.value)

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
    const res = await $fetch<{ data: ModuleRow | null }>('/api/admin/modules/nav')
    const row = res.data
    if (row) {
      const normalized = normalize(row.draft)
      form.value = normalized
      version.value = row.version
      publishedAt.value = row.publishedAt
      updatedAt.value = row.updatedAt
      snapshot.value = JSON.stringify(normalized)
    } else {
      const base = emptyDoc()
      form.value = base
      version.value = 0
      publishedAt.value = null
      snapshot.value = JSON.stringify(base)
    }
  } catch (err) {
    errorMessage.value = apiError(err, '載入導航菜單失敗')
  } finally {
    loading.value = false
  }
}

function addItem() {
  form.value.items.push({
    id: newId('nav'),
    label: '',
    enabled: true,
    link: newLink(),
    children: []
  })
}
function addChild(item: NavItem) {
  item.children.push({ id: newId('sub'), label: '', enabled: true, link: newLink() })
}
function move<T>(list: T[], index: number, dir: -1 | 1) {
  const target = index + dir
  if (target < 0 || target >= list.length) return
  const [row] = list.splice(index, 1)
  list.splice(target, 0, row!)
}
function removeItem(index: number) {
  form.value.items.splice(index, 1)
}

async function saveDraft(showMessage = true): Promise<boolean> {
  busy.value = true
  clearNotices()
  try {
    const res = await $fetch<{ data: { version: number; updatedAt: string } }>('/api/admin/modules/nav', {
      method: 'PATCH',
      body: { version: version.value, draft: form.value }
    })
    version.value = res.data.version
    updatedAt.value = res.data.updatedAt
    snapshot.value = JSON.stringify(form.value)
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
  if (version.value === 0 || dirty.value) {
    const saved = await saveDraft(false)
    if (!saved) return
  }
  busy.value = true
  clearNotices()
  try {
    const res = await $fetch<{
      data: { unchanged: boolean; invalidatedTags: string[]; warnings: FieldIssue[] }
    }>('/api/admin/modules/nav/publish', { method: 'POST' })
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
  if (!window.confirm('撤回後前台將不再套用這份導航菜單，確定撤回？')) return
  busy.value = true
  clearNotices()
  try {
    await $fetch('/api/admin/modules/nav/retract', { method: 'POST' })
    successMessage.value = '已撤回（前台不再套用已發佈版本）'
    await load()
  } catch (err) {
    errorMessage.value = apiError(err, '撤回失敗')
  } finally {
    busy.value = false
  }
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
  <div class="module-editor">
    <div class="bar">
      <div class="status">
        <span class="cms-badge" :class="isPublished ? 'cms-badge--published' : 'cms-badge--draft'">
          {{ isPublished ? '已發佈' : '未發佈' }}
        </span>
        <span v-if="dirty" class="dirty">有未儲存的修改</span>
        <span class="meta">上次發佈：{{ fmtTime(publishedAt) }}　·　最近儲存：{{ fmtTime(updatedAt) }}</span>
      </div>
      <div class="ops">
        <button class="cms-btn cms-btn--primary" :disabled="busy || !dirty" @click="saveDraft()">
          {{ busy ? '處理中…' : '儲存草稿' }}
        </button>
        <button class="cms-btn" :disabled="busy || (isPublished && !dirty)" @click="publish">發佈</button>
        <button class="cms-btn cms-btn--danger" :disabled="busy || !isPublished" @click="retract">撤回</button>
        <VersionHistory api-base="/api/admin/modules/nav" :dirty="dirty" @rolled-back="load" />
        <SchedulePublish api-base="/api/admin/modules/nav" :dirty="dirty" :before-schedule="() => saveDraft(false)" />
      </div>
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
    <div v-if="loading" class="cms-card cms-empty">載入中…</div>

    <template v-else>
      <div v-if="!form.items.length" class="cms-card cms-empty">尚未新增任何導航項</div>

      <div v-for="(item, index) in form.items" :key="item.id" class="node">
        <div class="node-head">
          <span class="cms-badge cms-badge--muted">{{ index + 1 }}</span>
          <input v-model="item.label" class="cms-input node-label" type="text" maxlength="40" placeholder="選單標題（如 廣東短線）" />
          <select v-model="item.link.type" class="cms-select node-type">
            <option v-for="t in LINK_TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
          </select>
          <input
            v-model="item.link.target"
            class="cms-input node-target"
            type="text"
            maxlength="255"
            :placeholder="hintFor(item.link.type)"
          />
          <label class="cms-checkbox">
            <input v-model="item.enabled" type="checkbox" />
            顯示
          </label>
          <div class="node-ops">
            <button class="cms-icon-btn" type="button" title="上移" aria-label="上移" :disabled="index === 0" @click="move(form.items, index, -1)">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15" /></svg>
            </button>
            <button class="cms-icon-btn" type="button" title="下移" aria-label="下移" :disabled="index === form.items.length - 1" @click="move(form.items, index, 1)">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
            </button>
            <button class="cms-icon-btn cms-icon-btn--danger" type="button" title="刪除" aria-label="刪除" @click="removeItem(index)">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" /></svg>
            </button>
          </div>
        </div>

        <div class="children">
          <div v-for="(child, ci) in item.children" :key="child.id" class="child-row">
            <span class="sub-mark" />
            <input v-model="child.label" class="cms-input node-label" type="text" maxlength="40" placeholder="子項標題" />
            <select v-model="child.link.type" class="cms-select node-type">
              <option v-for="t in LINK_TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
            </select>
            <input
              v-model="child.link.target"
              class="cms-input node-target"
              type="text"
              maxlength="255"
              :placeholder="hintFor(child.link.type)"
            />
            <label class="cms-checkbox">
              <input v-model="child.enabled" type="checkbox" />
              顯示
            </label>
            <div class="node-ops">
              <button class="cms-icon-btn" type="button" title="上移" aria-label="上移" :disabled="ci === 0" @click="move(item.children, ci, -1)">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15" /></svg>
              </button>
              <button class="cms-icon-btn" type="button" title="下移" aria-label="下移" :disabled="ci === item.children.length - 1" @click="move(item.children, ci, 1)">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </button>
              <button class="cms-icon-btn cms-icon-btn--danger" type="button" title="刪除" aria-label="刪除" @click="item.children.splice(ci, 1)">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" /></svg>
              </button>
            </div>
          </div>
          <button class="cms-btn cms-btn--sm" @click="addChild(item)">＋ 新增子項</button>
        </div>
      </div>

      <button class="cms-btn" @click="addItem">＋ 新增導航項</button>
      <div class="cms-hint">
        連結「類型」選 page / destination / guide / tour 時，目標填對應的 code 或 slug（不是路徑）；
        未發布或已封存的引用在輸出時不會顯示。
      </div>
    </template>
  </div>
</template>

<style scoped>
.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.dirty {
  color: #b45309;
  font-size: 12px;
}

.meta {
  font-size: 12px;
  color: #6b7280;
}

.ops {
  display: flex;
  gap: 8px;
}

.node {
  border: 1px solid var(--cms-line);
  border-radius: var(--cms-radius);
  padding: 14px 16px;
  margin-bottom: 14px;
  background: #fff;
}

.node-head,
.child-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.node-label {
  width: 180px;
}

.node-type {
  width: 130px;
}

.node-target {
  flex: 1;
  min-width: 200px;
}

.node-ops {
  display: flex;
  gap: 6px;
  margin-left: auto;
}

.children {
  margin-top: 10px;
  padding-left: 22px;
  border-left: 2px dashed var(--cms-line);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sub-mark {
  width: 8px;
  height: 1px;
  background: #d1d5db;
}

.cms-hint {
  margin-top: 12px;
}
</style>
