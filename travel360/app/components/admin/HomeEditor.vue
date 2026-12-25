<script setup lang="ts">
/**
 * 首頁裝修編輯器（模組 key='home'）。
 * - 區塊清單：可新增 / 刪除 / 複製 / 上移下移 / 拖拽排序（原生 HTML5）
 * - 每個區塊可設定名稱、裝置（PC + 手機 / 僅 PC / 僅手機）與啟用狀態
 * - 區塊配置由 BlockFields.vue 依 type 渲染；引用的目的地 / 攻略 / FAQ 會即時校驗
 * - 保存只寫草稿，發佈整份生效（發佈前查庫校驗引用），撤回則前台不再套用
 */
interface HomeBlock {
  id: string
  type: string
  name: string
  title?: string
  subtitle?: string
  anchor?: string
  enabled: boolean
  device: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  config: Record<string, any>
}
interface HomeDoc {
  blocks: HomeBlock[]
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
interface RefOption {
  id: string
  label: string
}

/** 9 類區塊類型中繼資料（與服務端 HOME_BLOCK_TYPES 一一對應） */
const BLOCK_TYPES = [
  { type: 'banner', label: '輪播 Banner', name: '首頁輪播', device: 'all' },
  { type: 'tour-list', label: '旅行團列表', name: '旅行團推薦', device: 'all' },
  { type: 'destinations', label: '熱門目的地', name: '熱門目的地', device: 'all' },
  { type: 'guides', label: '旅遊攻略', name: '旅遊攻略', device: 'all' },
  { type: 'why-us', label: '為什麼選擇我們', name: '為什麼選擇我們', device: 'all' },
  { type: 'reviews', label: '用戶評價', name: '用戶評價', device: 'all' },
  { type: 'faq', label: '常見問題', name: '常見問題', device: 'all' },
  { type: 'mobile-service-grid', label: '手機服務宮格', name: '手機服務宮格', device: 'h5' },
  { type: 'mobile-promo', label: '手機推廣位', name: '手機推廣位', device: 'h5' }
] as const

const DEVICES = [
  { value: 'all', label: 'PC + 手機' },
  { value: 'pc', label: '僅 PC' },
  { value: 'h5', label: '僅手機' }
]

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function defaultConfig(type: string): Record<string, any> {
  switch (type) {
    case 'tour-list':
      return { mode: 'auto', category: '', tags: [], cities: [], defaultTag: '', limit: 8, moreText: '查看全部', moreLink: { type: 'category', target: '' }, tourIds: [] }
    case 'destinations':
      return { destinationIds: [], limit: 8 }
    case 'guides':
      return { mode: 'latest', limit: 3, guideIds: [] }
    case 'why-us':
      return { image: '', columns: [{ side: 'left', items: [] }, { side: 'right', items: [] }] }
    case 'reviews':
      return { items: [] }
    case 'faq':
      return { groupId: '', limit: 6, moreLink: { type: 'page', target: 'faq' } }
    case 'mobile-service-grid':
      return { items: [] }
    case 'mobile-promo':
      return { items: [] }
    default:
      return {}
  }
}

function newId(type: string): string {
  return `${type}-${Date.now()}-${Math.floor(Math.random() * 1000)}`
}

function makeBlock(type: string, name?: string): HomeBlock {
  const meta = BLOCK_TYPES.find(t => t.type === type)
  return {
    id: newId(type.replace(/-/g, '_')),
    type,
    name: name || meta?.name || type,
    title: '',
    subtitle: '',
    anchor: '',
    enabled: true,
    device: meta?.device || 'all',
    config: defaultConfig(type)
  }
}

/** 首次進入時的預設版面：與現行首頁結構一致，方便對照 */
function defaultDoc(): HomeDoc {
  return {
    blocks: [
      makeBlock('banner', '首頁輪播'),
      { ...makeBlock('tour-list', '廣東短線'), title: '廣東短線', anchor: 'guangdong' },
      { ...makeBlock('tour-list', '中國長線'), title: '中國長線', anchor: 'china' },
      { ...makeBlock('tour-list', '亞洲系列'), title: '亞洲系列', anchor: 'asia' },
      makeBlock('destinations', '熱門目的地'),
      makeBlock('guides', '旅遊攻略'),
      makeBlock('why-us', '為什麼選擇我們'),
      makeBlock('reviews', '用戶評價'),
      makeBlock('faq', '常見問題'),
      makeBlock('mobile-service-grid', '手機服務宮格'),
      makeBlock('mobile-promo', '手機推廣位')
    ]
  }
}

/** 用預設結構補齊草稿，避免舊資料缺欄位導致模板報錯 */
function normalize(raw: unknown): HomeDoc {
  const doc = (raw ?? {}) as Partial<HomeDoc>
  const blocks = Array.isArray(doc.blocks) ? doc.blocks : []
  return {
    blocks: blocks
      .filter(b => b && typeof b === 'object')
      .map((b, i) => {
        const type = String(b.type || '')
        return {
          id: b.id || newId(type || `block${i}`),
          type,
          name: b.name || BLOCK_TYPES.find(t => t.type === type)?.name || type,
          title: b.title || '',
          subtitle: b.subtitle || '',
          anchor: b.anchor || '',
          enabled: b.enabled !== false,
          device: b.device || 'all',
          config: { ...defaultConfig(type), ...(b.config && typeof b.config === 'object' ? b.config : {}) }
        }
      })
  }
}

function typeLabel(type: string): string {
  return BLOCK_TYPES.find(t => t.type === type)?.label || type
}

const form = ref<HomeDoc>({ blocks: [] })
const refs = ref<{ destinations: RefOption[]; guides: RefOption[]; faqGroups: RefOption[] }>({
  destinations: [],
  guides: [],
  faqGroups: []
})
const version = ref(0)
const publishedAt = ref<string | null>(null)
const updatedAt = ref<string | null>(null)
const snapshot = ref(JSON.stringify({ blocks: [] }))
const loading = ref(true)
const busy = ref(false)
const errorMessage = ref('')
const fieldIssues = ref<FieldIssue[]>([])
const warningMessage = ref('')
const successMessage = ref('')
const newBlockType = ref<string>('tour-list')

const dirty = computed(() => JSON.stringify(form.value) !== snapshot.value)
const isPublished = computed(() => !!publishedAt.value)
const enabledBlocks = computed(() => form.value.blocks.filter(b => b.enabled).length)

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
  warningMessage.value = ''
  successMessage.value = ''
}

async function loadRefs() {
  const query = { status: 'published', pageSize: 100 }
  const [d, g, f] = await Promise.all([
    $fetch<{ data: { items: { id: string; title: string }[] } }>('/api/admin/entities/destinations', { query }).catch(() => null),
    $fetch<{ data: { items: { id: string; title: string }[] } }>('/api/admin/entities/guides', { query }).catch(() => null),
    $fetch<{ data: { items: { id: string; title: string }[] } }>('/api/admin/entities/faq-groups', { query }).catch(() => null)
  ])
  refs.value.destinations = (d?.data.items ?? []).map(i => ({ id: i.id, label: i.title || i.id }))
  refs.value.guides = (g?.data.items ?? []).map(i => ({ id: i.id, label: i.title || i.id }))
  refs.value.faqGroups = (f?.data.items ?? []).map(i => ({ id: i.id, label: i.title || i.id }))
}

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ data: ModuleRow | null }>('/api/admin/modules/home')
    const row = res.data
    const normalized = row ? normalize(row.draft) : defaultDoc()
    form.value = normalized
    version.value = row?.version ?? 0
    publishedAt.value = row?.publishedAt ?? null
    updatedAt.value = row?.updatedAt ?? null
    snapshot.value = JSON.stringify(normalized)
  } catch (err) {
    errorMessage.value = apiError(err, '載入首頁裝修失敗')
  } finally {
    loading.value = false
  }
}

function addBlock() {
  form.value.blocks.push(makeBlock(newBlockType.value))
}
function duplicateBlock(index: number) {
  const src = form.value.blocks[index]
  if (!src) return
  const copy = JSON.parse(JSON.stringify(src)) as HomeBlock
  copy.id = newId(copy.type.replace(/-/g, '_'))
  copy.name = `${copy.name}（副本）`
  form.value.blocks.splice(index + 1, 0, copy)
}
function move(index: number, dir: -1 | 1) {
  const target = index + dir
  if (target < 0 || target >= form.value.blocks.length) return
  const [row] = form.value.blocks.splice(index, 1)
  form.value.blocks.splice(target, 0, row!)
}
function removeBlock(index: number) {
  const block = form.value.blocks[index]
  if (!block) return
  if (!window.confirm(`刪除區塊「${block.name}」？`)) return
  form.value.blocks.splice(index, 1)
}

// ---------------------------------------------------------------------------
// 拖拽排序（原生 HTML5，僅拖拽手柄可發起，避免影響輸入框選字）
// ---------------------------------------------------------------------------
const dragIndex = ref<number | null>(null)
const dragOverIndex = ref<number | null>(null)

function onDragStart(index: number, e: DragEvent) {
  dragIndex.value = index
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
}
function onDragOver(index: number) {
  dragOverIndex.value = index
}
function onDrop(index: number) {
  const from = dragIndex.value
  resetDrag()
  if (from === null || from === index) return
  const [row] = form.value.blocks.splice(from, 1)
  form.value.blocks.splice(index, 0, row!)
}
function resetDrag() {
  dragIndex.value = null
  dragOverIndex.value = null
}

async function saveDraft(showMessage = true): Promise<boolean> {
  busy.value = true
  clearNotices()
  try {
    const res = await $fetch<{ data: { version: number; updatedAt: string } }>('/api/admin/modules/home', {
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
    }>('/api/admin/modules/home/publish', { method: 'POST' })
    if (res.data.unchanged) {
      successMessage.value = '草稿與已發佈內容一致，無需重複發佈'
    } else {
      successMessage.value = `已發佈（失效緩存標籤：${res.data.invalidatedTags.join('、')}）`
      if (res.data.warnings?.length) warningMessage.value = res.data.warnings.map(w => w.message).join('；')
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
  if (!window.confirm('撤回後前台將不再套用這份首頁版面，確定撤回？')) return
  busy.value = true
  clearNotices()
  try {
    await $fetch('/api/admin/modules/home/retract', { method: 'POST' })
    successMessage.value = '已撤回（前台不再套用已發佈版本）'
    await load()
  } catch (err) {
    errorMessage.value = apiError(err, '撤回失敗')
  } finally {
    busy.value = false
  }
}

function preview() {
  window.open('/', '_blank', 'noopener')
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

onMounted(async () => {
  await Promise.all([load(), loadRefs()])
})
</script>

<template>
  <div class="module-editor">
    <div class="bar">
      <div class="status">
        <span class="cms-badge" :class="isPublished ? 'cms-badge--published' : 'cms-badge--draft'">
          {{ isPublished ? '已發佈' : '未發佈' }}
        </span>
        <span class="cms-badge cms-badge--muted">v{{ version }}</span>
        <span class="cms-badge cms-badge--muted">{{ enabledBlocks }} / {{ form.blocks.length }} 個區塊啟用</span>
        <span v-if="dirty" class="dirty">有未儲存的修改</span>
        <span class="meta">上次發佈：{{ fmtTime(publishedAt) }}　·　最近儲存：{{ fmtTime(updatedAt) }}</span>
      </div>
      <div class="ops">
        <button class="cms-btn cms-btn--sm" :disabled="busy" @click="preview">預覽前台</button>
        <button class="cms-btn cms-btn--primary" :disabled="busy || !dirty" @click="saveDraft()">
          {{ busy ? '處理中…' : '儲存草稿' }}
        </button>
        <button class="cms-btn" :disabled="busy || (isPublished && !dirty)" @click="publish">發佈</button>
        <button class="cms-btn cms-btn--danger" :disabled="busy || !isPublished" @click="retract">撤回</button>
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
    <div v-if="warningMessage" class="cms-alert cms-alert--info">提示：{{ warningMessage }}</div>
    <div v-if="successMessage" class="cms-alert cms-alert--ok">{{ successMessage }}</div>
    <div v-if="loading" class="cms-card cms-empty">載入中…</div>

    <template v-else>
      <div v-if="!form.blocks.length" class="cms-card cms-empty">尚未新增任何首頁區塊</div>

      <article
        v-for="(block, index) in form.blocks"
        :key="block.id"
        class="blk"
        :class="{ 'is-off': !block.enabled, 'is-over': dragOverIndex === index }"
        @dragover.prevent="onDragOver(index)"
        @drop.prevent="onDrop(index)"
      >
        <header class="blk-head">
          <span class="grip" title="拖拽排序" draggable="true" @dragstart="onDragStart(index, $event)" @dragend="resetDrag">⠿</span>
          <span class="cms-badge cms-badge--muted">{{ index + 1 }}</span>
          <input v-model="block.name" class="cms-input blk-name" type="text" maxlength="40" placeholder="區塊名稱（僅後台辨識）" />
          <span class="blk-type">{{ typeLabel(block.type) }}</span>
          <select v-model="block.device" class="cms-select blk-device">
            <option v-for="d in DEVICES" :key="d.value" :value="d.value">{{ d.label }}</option>
          </select>
          <label class="cms-checkbox">
            <input v-model="block.enabled" type="checkbox" />
            顯示
          </label>
          <div class="blk-ops">
            <button class="cms-btn cms-btn--sm" :disabled="index === 0" @click="move(index, -1)">上移</button>
            <button class="cms-btn cms-btn--sm" :disabled="index === form.blocks.length - 1" @click="move(index, 1)">下移</button>
            <button class="cms-btn cms-btn--sm" @click="duplicateBlock(index)">複製</button>
            <button class="cms-btn cms-btn--sm cms-btn--danger" @click="removeBlock(index)">刪除</button>
          </div>
        </header>

        <BlockFields :block="block" :refs="refs" />
      </article>

      <div class="add-bar">
        <select v-model="newBlockType" class="cms-select add-type">
          <option v-for="t in BLOCK_TYPES" :key="t.type" :value="t.type">{{ t.label }}</option>
        </select>
        <button class="cms-btn" @click="addBlock">＋ 新增區塊</button>
      </div>
      <div class="cms-hint">
        拖動左側手柄可調整順序；「僅手機」的區塊只在手機端渲染。發佈時會校驗引用的目的地 / 攻略 / FAQ 分組是否已發佈，
        手動指定的團號是否存在且已上架。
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
  flex-wrap: wrap;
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
  flex-wrap: wrap;
}
.blk {
  border: 1px solid #eceef1;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 12px;
  background: #fff;
}
.blk.is-off {
  opacity: 0.62;
  background: #fafafa;
}
.blk.is-over {
  border-color: #16a34a;
  box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.12);
}
.blk-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.grip {
  cursor: grab;
  padding: 0 4px;
  font-size: 16px;
  color: #9ca3af;
  user-select: none;
}
.blk-name {
  width: 180px;
}
.blk-type {
  font-size: 12px;
  color: #16a34a;
  background: #ecfdf3;
  padding: 2px 8px;
  border-radius: 999px;
}
.blk-device {
  width: 120px;
}
.blk-ops {
  display: flex;
  gap: 6px;
  margin-left: auto;
}
.add-bar {
  display: flex;
  gap: 8px;
  align-items: center;
}
.add-type {
  width: 180px;
}
</style>
