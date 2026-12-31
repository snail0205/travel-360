<script setup lang="ts">
/**
 * 通常頁（pages）區塊編輯器（全屏，/admin/content/pages/[id]）—— Gutenberg 式三欄版面：
 * - 頂欄：返回列表 / 區塊面板開關 / 復原重做 / 儲存狀態 / 預覽 / 儲存草稿 / 發佈 / 更多
 * - 左欄：區塊庫（可搜尋插入）與文件大綱
 * - 畫布：標題 → 對外路徑 → 副標 → 區塊（段落 / 標題 / 列表 / 圖片 / 引言 / 按鈕 / 分隔線 / 間距）
 *         每個區塊可上移 / 下移 / 複製 / 刪除，亦可拖曳工具列左側手柄排序
 * - 右欄：發佈狀態（含版本歷史、定時發佈）/ 首屏圖片 / SEO / 進階設定
 *
 * 保存只寫草稿，發佈才前台生效；撤回後前台回退內建文案（自訂頁面按 404）；刪除為硬刪除。
 * 樣式全部在 assets/styles/admin-editor.css（.ed-* 命名空間）。
 */
import {
  PAGE_BLOCK_DEFS,
  blockDef,
  blockLabel,
  createBlock,
  isBlockEmpty,
  type PageBlock,
  type PageBlockType
} from '~~/shared/cms/page-blocks'
import { normalizePageDoc, type BlocksPageDoc } from '~~/shared/cms/pages'
import { legacyPageToBlocks } from '~~/shared/cms/page-migrate'

definePageMeta({ layout: 'editor' })
useHead({ title: '編輯頁面 | 旅遊360 CMS' })

interface EntityRow {
  id: string
  code: string | null
  slug: string | null
  publishedSlug: string | null
  template: string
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

interface InserterItem {
  type: string
  label: string
  icon: string
  brand?: boolean
}
interface InserterGroup {
  label: string
  items: InserterItem[]
}
interface OutlineItem {
  id: string
  label: string
  level: 2 | 3
}

const route = useRoute()
const id = String(route.params.id)

const doc = ref<BlocksPageDoc>(normalizePageDoc(null))
const publishedSlug = ref<string | null>(null)
const version = ref(0)
const status = ref('draft')
const publishedAt = ref<string | null>(null)
const updatedAt = ref<string | null>(null)
const snapshot = ref('')
const loading = ref(true)
const notFound = ref(false)
const busy = ref(false)
const saving = ref(false)
const saveError = ref(false)
const errorMessage = ref('')
const fieldIssues = ref<FieldIssue[]>([])
const successMessage = ref('')

const dirty = computed(() => JSON.stringify(doc.value) !== snapshot.value)
const isPublished = computed(() => status.value === 'published')
const frontPath = computed(() => (publishedSlug.value ? `/${publishedSlug.value}` : null))
const previewPath = computed(() => (doc.value.slug ? `/${doc.value.slug}?preview=1` : null))

/** 復原 / 重做歷史棧（載入、儲存後以當前內容為起點重置） */
const { canUndo, canRedo, undo, redo, reset: resetHistory } = useDocHistory(doc)

/** 目前作用中的區塊 id（空字串表示沒有） */
const activeId = ref('')
const activeOutlineId = ref('')
const leftCollapsed = ref(false)
/** 插入器選單開啟位置（插入到 blocks 的哪個索引；null 表示關閉） */
const inserterIndex = ref<number | null>(null)

const SPACER_OPTIONS = [
  { value: 'sm', label: '小' },
  { value: 'md', label: '中' },
  { value: 'lg', label: '大' }
] as const

const inserterGroups: InserterGroup[] = [
  {
    label: '基本區塊',
    items: PAGE_BLOCK_DEFS.map(def => ({ type: def.type, label: def.label, icon: def.icon }))
  }
]

const outline = computed<OutlineItem[]>(() =>
  doc.value.blocks.flatMap(block =>
    block.type === 'heading'
      ? [{ id: `ed-block-${block.id}`, label: block.text, level: block.level }]
      : []
  )
)

function scrollToId(targetId: string) {
  activeOutlineId.value = targetId
  void nextTick(() => {
    document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}

function onActivate(block: PageBlock) {
  activeId.value = block.id
  if (block.type === 'heading') activeOutlineId.value = `ed-block-${block.id}`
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
  saveError.value = false
}

async function load(silent = false) {
  if (!silent) loading.value = true
  try {
    const res = await $fetch<{ data: EntityRow }>(`/api/admin/entities/pages/${id}`)
    const row = res.data
    // 舊版結構化草稿（about / legal / …）在載入時轉成區塊文檔；已是區塊者直接正規化
    const converted = legacyPageToBlocks(row.draft)
    doc.value = normalizePageDoc(converted, row.code || '', row.slug || row.publishedSlug || '')
    publishedSlug.value = row.publishedSlug
    version.value = row.version
    status.value = row.status
    publishedAt.value = row.publishedAt
    updatedAt.value = row.updatedAt
    snapshot.value = JSON.stringify(doc.value)
    activeId.value = ''
    activeOutlineId.value = ''
    inserterIndex.value = null
    resetHistory()
  } catch (err) {
    const data = (err as { data?: { error?: { code?: string } } })?.data
    if (data?.error?.code === 'NOT_FOUND') notFound.value = true
    else errorMessage.value = apiError(err, '載入頁面失敗')
  } finally {
    if (!silent) loading.value = false
  }
}

/** 送出前清理各型別的空字串 / 空項目 */
function cleanBlock(block: PageBlock): PageBlock {
  switch (block.type) {
    case 'heading':
      return { ...block, text: block.text.trim() }
    case 'paragraph':
      return { ...block, html: block.html.trim() }
    case 'quote':
      return { ...block, html: block.html.trim(), cite: block.cite.trim() }
    case 'list':
      return { ...block, items: block.items.map(item => item.trim()).filter(Boolean) }
    case 'image':
      return { ...block, url: block.url.trim(), alt: block.alt.trim(), caption: block.caption.trim() }
    case 'buttons':
      return {
        ...block,
        items: block.items
          .map(item => ({ ...item, label: item.label.trim(), to: item.to.trim() }))
          .filter(item => item.label || item.to)
      }
    default:
      return block
  }
}

/** 送出前清理：去除空區塊（避免未填寫的佔位塊寫進庫裡導致發佈校驗失敗） */
function prepareDoc(): BlocksPageDoc {
  return {
    ...doc.value,
    code: doc.value.code.trim(),
    slug: doc.value.slug.trim(),
    title: doc.value.title.trim(),
    subtitle: doc.value.subtitle.trim(),
    heroImage: doc.value.heroImage.trim(),
    heroImageAlt: doc.value.heroImageAlt.trim(),
    seo: { title: doc.value.seo.title.trim(), description: doc.value.seo.description.trim() },
    blocks: doc.value.blocks.map(cleanBlock).filter(block => !isBlockEmpty(block))
  }
}

async function saveDraft(showMessage = true): Promise<boolean> {
  busy.value = true
  saving.value = true
  clearNotices()
  try {
    const payload = prepareDoc()
    const res = await $fetch<{ data: { version: number; updatedAt: string } }>(
      `/api/admin/entities/pages/${id}`,
      { method: 'PATCH', body: { version: version.value, draft: payload } }
    )
    doc.value = payload
    version.value = res.data.version
    updatedAt.value = res.data.updatedAt
    snapshot.value = JSON.stringify(doc.value)
    resetHistory()
    if (showMessage) successMessage.value = `草稿已儲存（版本 ${version.value}）`
    return true
  } catch (err) {
    errorMessage.value = apiError(err, '儲存草稿失敗')
    fieldIssues.value = extractIssues(err)
    saveError.value = true
    return false
  } finally {
    saving.value = false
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
      data: {
        unchanged: boolean
        invalidatedTags: string[]
        warnings: FieldIssue[]
        redirect: { from: string; to: string } | null
      }
    }>(`/api/admin/entities/pages/${id}/publish`, { method: 'POST' })
    if (res.data.unchanged) {
      successMessage.value = '草稿與已發佈內容一致，無需重複發佈'
    } else {
      let msg = '已發佈'
      if (res.data.redirect) msg += `；已自動生成 301：${res.data.redirect.from} → ${res.data.redirect.to}`
      successMessage.value = msg
      if (res.data.warnings?.length) fieldIssues.value = res.data.warnings
    }
    await load(true)
  } catch (err) {
    errorMessage.value = apiError(err, '發佈失敗')
    fieldIssues.value = extractIssues(err)
  } finally {
    busy.value = false
  }
}

async function retract() {
  if (!window.confirm('撤回後前台將回退內建文案（自訂頁面會按 404 處理），確定撤回？')) return
  busy.value = true
  clearNotices()
  try {
    await $fetch(`/api/admin/entities/pages/${id}/retract`, { method: 'POST' })
    successMessage.value = '已撤回（前台不再套用已發佈版本）'
    await load(true)
  } catch (err) {
    errorMessage.value = apiError(err, '撤回失敗')
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (!window.confirm('確定刪除此頁面？此操作不可還原。')) return
  busy.value = true
  clearNotices()
  try {
    await $fetch(`/api/admin/entities/pages/${id}`, { method: 'DELETE' })
    await navigateTo('/admin/content/pages')
  } catch (err) {
    errorMessage.value = apiError(err, '刪除失敗')
    busy.value = false
  }
}

// ---------------------------------------------------------------------------
// 畫布：區塊插入 / 排序 / 複製 / 刪除
// ---------------------------------------------------------------------------

function onUndo() {
  undo()
  activeId.value = ''
}
function onRedo() {
  redo()
  activeId.value = ''
}

function toggleInserter(index: number) {
  inserterIndex.value = inserterIndex.value === index ? null : index
}

function insertBlock(index: number, type: PageBlockType) {
  const block = createBlock(type)
  doc.value.blocks.splice(index, 0, block)
  activeId.value = block.id
  inserterIndex.value = null
  scrollToId(`ed-block-${block.id}`)
}

/** 左側區塊庫插入：落在作用中區塊之後，沒有作用中區塊時追加到最後 */
function insert(type: string) {
  const def = PAGE_BLOCK_DEFS.find(item => item.type === type)
  if (!def) return
  const activeIndex = doc.value.blocks.findIndex(block => block.id === activeId.value)
  insertBlock(activeIndex >= 0 ? activeIndex + 1 : doc.value.blocks.length, def.type)
}

function moveBlock(index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= doc.value.blocks.length) return
  const [block] = doc.value.blocks.splice(index, 1)
  doc.value.blocks.splice(target, 0, block!)
}

function duplicateBlock(index: number) {
  const source = doc.value.blocks[index]
  if (!source) return
  const clone = { ...(JSON.parse(JSON.stringify(source)) as PageBlock), id: createBlock('separator').id }
  doc.value.blocks.splice(index + 1, 0, clone)
  activeId.value = clone.id
}

function removeBlock(index: number) {
  const [block] = doc.value.blocks.splice(index, 1)
  if (block && activeId.value === block.id) activeId.value = ''
}

// 拖曳排序（工具列手柄）
const draggingIndex = ref(-1)
const dropIndex = ref(-1)

function onDragStart(index: number, event: DragEvent) {
  draggingIndex.value = index
  dropIndex.value = index
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
    const el = (event.currentTarget as HTMLElement | null)?.closest('.ed-block')
    if (el) event.dataTransfer.setDragImage(el, 24, 24)
  }
}

function onDragOver(index: number, event: DragEvent) {
  if (draggingIndex.value < 0) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  dropIndex.value = index
}

function onDrop(index: number, event: DragEvent) {
  event.preventDefault()
  const from = draggingIndex.value
  if (from < 0 || from === index) {
    draggingIndex.value = -1
    dropIndex.value = -1
    return
  }
  const [block] = doc.value.blocks.splice(from, 1)
  if (block) doc.value.blocks.splice(index, 0, block)
  activeId.value = block?.id ?? ''
  draggingIndex.value = -1
  dropIndex.value = -1
}

function onDragEnd() {
  draggingIndex.value = -1
  dropIndex.value = -1
}

// 區塊內部增刪
function addListItem(block: PageBlock) {
  if (block.type === 'list') block.items.push('')
}
function removeListItem(block: PageBlock, index: number) {
  if (block.type === 'list') block.items.splice(index, 1)
}
function addButtonItem(block: PageBlock) {
  if (block.type === 'buttons') block.items.push({ label: '', to: '', variant: 'primary' })
}
function removeButtonItem(block: PageBlock, index: number) {
  if (block.type === 'buttons') block.items.splice(index, 1)
}

// ---------------------------------------------------------------------------
// 素材庫選擇（共用 EditorMediaPicker）
// ---------------------------------------------------------------------------

const mediaOpen = ref(false)
/** 編輯器內預覽彈窗（渲染當前草稿） */
const previewOpen = ref(false)
/** SEO 搜尋結果預覽的網址列（未填 slug 時顯示佔位） */
const serpUrl = computed(() => `t360.hk/${doc.value.slug || '…'}`)

let mediaApply: ((url: string) => void) | null = null

function openMedia(apply: (url: string) => void) {
  mediaApply = apply
  mediaOpen.value = true
}
function onMediaSelect(url: string) {
  mediaApply?.(url)
  mediaApply = null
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

function closeInserter() {
  inserterIndex.value = null
}

onMounted(() => {
  document.addEventListener('click', closeInserter)
  void load()
})

onBeforeUnmount(() => {
  document.removeEventListener('click', closeInserter)
})
</script>

<template>
  <EditorTopbar
    back-to="/admin/content/pages"
    back-label="返回通常頁列表"
    :status="status"
    :dirty="dirty"
    :busy="busy"
    :saving="saving"
    :save-error="saveError"
    :front-path="frontPath"
    :can-undo="canUndo"
    :can-redo="canRedo"
    :sidebar-collapsed="leftCollapsed"
    @toggle-sidebar="leftCollapsed = !leftCollapsed"
    @undo="onUndo"
    @redo="onRedo"
    @preview="previewOpen = true"
    @save="saveDraft()"
    @publish="publish"
    @retract="retract"
    @delete="remove"
  />

  <div v-if="loading" class="ed-workspace">
    <div class="ed-canvas">
      <div class="ed-paper">
        <p class="ed-empty-hint">載入中…</p>
      </div>
    </div>
  </div>

  <div v-else-if="notFound" class="ed-workspace">
    <div class="ed-canvas">
      <div class="ed-paper">
        <p class="ed-empty-hint">找不到此頁面，可能已被刪除。</p>
      </div>
    </div>
  </div>

  <div v-else class="ed-workspace">
    <EditorLeftSidebar
      :groups="inserterGroups"
      :outline="outline"
      :active-outline-id="activeOutlineId"
      :collapsed="leftCollapsed"
      outline-title="頁面結構"
      @insert="insert"
      @jump="scrollToId"
    />

    <div class="ed-canvas">
      <div class="ed-paper">
        <!-- 標題與對外路徑 -->
        <div class="ed-doc-head">
          <AutoTextarea v-model="doc.title" class="ed-title-input" placeholder="頁面標題" maxlength="80" />
          <div class="ed-slug-row">
            <span>/</span>
            <input
              v-model="doc.slug"
              class="ed-slug"
              type="text"
              maxlength="60"
              placeholder="about-us"
              aria-label="對外路徑 slug"
            />
          </div>
        </div>

        <!-- 副標 -->
        <div class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">副標</h2>
          </div>
          <AutoTextarea
            v-model="doc.subtitle"
            class="ed-para"
            placeholder="顯示在標題下方的一句話說明（選填）"
            maxlength="200"
          />
        </div>

        <!-- 內容區塊 -->
        <div class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">頁面內容</h2>
          </div>

          <template v-for="(block, bi) in doc.blocks" :key="block.id">
            <EditorBlock
              :id="`ed-block-${block.id}`"
              :active="activeId === block.id"
              :class="{
                'is-dragging': draggingIndex === bi,
                'is-drop-target': draggingIndex >= 0 && dropIndex === bi && draggingIndex !== bi
              }"
              @activate="onActivate(block)"
              @dragover="onDragOver(bi, $event)"
              @drop="onDrop(bi, $event)"
            >
              <template #toolbar>
                <div class="ed-block-floating">
                  <span
                    class="ed-drag-handle"
                    role="button"
                    tabindex="0"
                    title="拖曳排序"
                    aria-label="拖曳排序"
                    draggable="true"
                    @dragstart.stop="onDragStart(bi, $event)"
                    @dragend="onDragEnd"
                  >
                    <UIcon name="i-lucide-grip-vertical" />
                  </span>
                  <EditorBlockToolbar
                    :label="blockLabel(block.type)"
                    :icon="blockDef(block.type)?.icon || 'i-lucide-square'"
                    :can-up="bi > 0"
                    :can-down="bi < doc.blocks.length - 1"
                    @move-up="moveBlock(bi, -1)"
                    @move-down="moveBlock(bi, 1)"
                    @duplicate="duplicateBlock(bi)"
                    @delete="removeBlock(bi)"
                  />
                </div>
              </template>

              <!-- 標題 -->
              <div v-if="block.type === 'heading'" class="ed-heading-edit">
                <div class="ed-level-group" role="group" aria-label="標題層級">
                  <button
                    class="ed-level-btn"
                    :class="{ 'is-active': block.level === 2 }"
                    type="button"
                    @click="block.level = 2"
                  >
                    H2
                  </button>
                  <button
                    class="ed-level-btn"
                    :class="{ 'is-active': block.level === 3 }"
                    type="button"
                    @click="block.level = 3"
                  >
                    H3
                  </button>
                </div>
                <input
                  v-model="block.text"
                  class="ed-para ed-heading-input"
                  :class="[block.level === 2 ? 'is-h2' : 'is-h3']"
                  type="text"
                  maxlength="120"
                  placeholder="章節標題"
                />
              </div>

              <!-- 段落 -->
              <RichTextEditor
                v-else-if="block.type === 'paragraph'"
                v-model="block.html"
                placeholder="輸入段落內容…"
              />

              <!-- 列表 -->
              <template v-else-if="block.type === 'list'">
                <label class="ed-check ed-list-mode">
                  <input v-model="block.ordered" type="checkbox" />
                  <span>有序列表（1. 2. 3.）</span>
                </label>
                <div v-for="(item, ii) in block.items" :key="ii" class="ed-list-row">
                  <input v-model="block.items[ii]" class="ed-para ed-list-input" type="text" placeholder="清單項目" />
                  <button
                    class="ed-tb-btn is-danger"
                    type="button"
                    aria-label="刪除項目"
                    @click="removeListItem(block, ii)"
                  >
                    <UIcon name="i-lucide-x" />
                  </button>
                </div>
                <button class="ed-add-block" type="button" @click="addListItem(block)">
                  <UIcon name="i-lucide-plus" />
                  <span>新增項目</span>
                </button>
              </template>

              <!-- 引言 -->
              <template v-else-if="block.type === 'quote'">
                <RichTextEditor v-model="block.html" placeholder="引述文字…" />
                <input
                  v-model="block.cite"
                  class="cms-input ed-quote-cite"
                  type="text"
                  maxlength="80"
                  placeholder="出處（選填）"
                />
              </template>

              <!-- 圖片 -->
              <div v-else-if="block.type === 'image'" class="ed-image">
                <img v-if="block.url" :src="block.url" alt="" class="ed-image-preview">
                <button
                  v-else
                  class="ed-image-empty"
                  type="button"
                  @click="openMedia(u => { if (block.type === 'image') block.url = u })"
                >
                  <UIcon name="i-lucide-image-plus" />
                  <span>從素材庫選擇圖片</span>
                </button>
                <div class="ed-repeater-head">
                  <input v-model="block.url" class="cms-input" type="text" placeholder="/images/…" />
                  <button
                    class="cms-btn cms-btn--sm"
                    type="button"
                    @click="openMedia(u => { if (block.type === 'image') block.url = u })"
                  >
                    素材庫
                  </button>
                </div>
                <div class="cms-row">
                  <div class="cms-col cms-field">
                    <span class="cms-label">替代文字（alt）</span>
                    <input v-model="block.alt" class="cms-input" type="text" maxlength="120" />
                  </div>
                  <div class="cms-col cms-field">
                    <span class="cms-label">圖說（caption）</span>
                    <input v-model="block.caption" class="cms-input" type="text" maxlength="120" />
                  </div>
                </div>
              </div>

              <!-- 按鈕組 -->
              <template v-else-if="block.type === 'buttons'">
                <div v-for="(item, ii) in block.items" :key="ii" class="ed-btn-row">
                  <input v-model="item.label" class="cms-input" type="text" maxlength="40" placeholder="按鈕文字">
                  <input v-model="item.to" class="cms-input" type="text" maxlength="200" placeholder="/about-us 或 https://…">
                  <div class="ed-level-group" role="group" aria-label="按鈕樣式">
                    <button
                      class="ed-level-btn"
                      :class="{ 'is-active': item.variant === 'primary' }"
                      type="button"
                      @click="item.variant = 'primary'"
                    >
                      主要
                    </button>
                    <button
                      class="ed-level-btn"
                      :class="{ 'is-active': item.variant === 'secondary' }"
                      type="button"
                      @click="item.variant = 'secondary'"
                    >
                      次要
                    </button>
                  </div>
                  <button
                    class="ed-tb-btn is-danger"
                    type="button"
                    aria-label="刪除按鈕"
                    @click="removeButtonItem(block, ii)"
                  >
                    <UIcon name="i-lucide-x" />
                  </button>
                </div>
                <button class="ed-add-block" type="button" @click="addButtonItem(block)">
                  <UIcon name="i-lucide-plus" />
                  <span>新增按鈕</span>
                </button>
              </template>

              <!-- 分隔線 -->
              <div v-else-if="block.type === 'separator'" class="ed-separator-preview">
                <span>分隔線</span>
              </div>

              <!-- 間距 -->
              <div v-else-if="block.type === 'spacer'" class="ed-spacer-edit">
                <div class="ed-level-group" role="group" aria-label="間距大小">
                  <button
                    v-for="opt in SPACER_OPTIONS"
                    :key="opt.value"
                    class="ed-level-btn"
                    :class="{ 'is-active': block.size === opt.value }"
                    type="button"
                    @click="block.size = opt.value"
                  >
                    {{ opt.label }}
                  </button>
                </div>
                <div class="ed-spacer-preview" :class="`is-${block.size}`">&nbsp;</div>
              </div>
            </EditorBlock>

            <!-- 區塊之間的「＋」插入器（最後一個區塊由下方統一入口處理） -->
            <div v-if="bi + 1 < doc.blocks.length" class="ed-insert-slot">
              <button
                class="ed-insert-btn"
                type="button"
                aria-label="在此插入區塊"
                title="插入區塊"
                @click.stop="toggleInserter(bi + 1)"
              >
                <UIcon name="i-lucide-plus" />
              </button>
              <div v-if="inserterIndex === bi + 1" class="ed-insert-menu" role="menu" @click.stop>
                <button
                  v-for="def in PAGE_BLOCK_DEFS"
                  :key="def.type"
                  class="ed-insert-item"
                  type="button"
                  role="menuitem"
                  @click="insertBlock(bi + 1, def.type)"
                >
                  <UIcon :name="def.icon" />
                  <span>{{ def.label }}</span>
                </button>
              </div>
            </div>
          </template>

          <p v-if="!doc.blocks.length" class="ed-empty-hint">尚無內容區塊，點下方「新增區塊」開始排版。</p>

          <!-- 底部插入器：追加到最後（也承接最後一個區塊的「＋」） -->
          <div class="ed-insert-slot ed-insert-slot--end">
            <button
              class="ed-add-block"
              type="button"
              @click.stop="toggleInserter(doc.blocks.length)"
            >
              <UIcon name="i-lucide-plus" />
              <span>新增區塊</span>
            </button>
            <div v-if="inserterIndex === doc.blocks.length" class="ed-insert-menu ed-insert-menu--end" role="menu" @click.stop>
              <button
                v-for="def in PAGE_BLOCK_DEFS"
                :key="def.type"
                class="ed-insert-item"
                type="button"
                role="menuitem"
                @click="insertBlock(doc.blocks.length, def.type)"
              >
                <UIcon :name="def.icon" />
                <span>{{ def.label }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 右欄：文件設定 -->
    <aside class="ed-right" aria-label="文件設定">
      <div class="ed-doc-tabs">
        <button class="ed-doc-tab is-active" type="button">文件設定</button>
      </div>

      <div class="ed-doc-panel">
        <div v-if="errorMessage || fieldIssues.length" class="cms-errors">
          <span v-if="errorMessage">{{ errorMessage }}</span>
          <ul v-if="fieldIssues.length">
            <li v-for="(issue, i) in fieldIssues" :key="i">
              <template v-if="issue.field">{{ issue.field }}：</template>{{ issue.message }}
            </li>
          </ul>
        </div>
        <div v-if="successMessage" class="cms-alert cms-alert--ok">{{ successMessage }}</div>

        <details class="ed-accordion" open>
          <summary>發佈狀態</summary>
          <div class="ed-accordion-body">
            <p class="ed-status-head">
              <span class="ed-status-dot" :class="isPublished ? 'is-published' : 'is-draft'" />
              {{ isPublished ? '已發佈' : '草稿' }}
            </p>
            <div class="ed-meta-list">
              <div class="ed-meta-row">
                <span class="ed-meta-key">上次發佈</span>
                <span class="ed-meta-val">{{ fmtTime(publishedAt) }}</span>
              </div>
              <div class="ed-meta-row">
                <span class="ed-meta-key">最近儲存</span>
                <span class="ed-meta-val">{{ fmtTime(updatedAt) }}</span>
              </div>
            </div>
            <div class="ed-status-actions">
              <VersionHistory :api-base="`/api/admin/entities/pages/${id}`" :dirty="dirty" small @rolled-back="load(true)" />
              <SchedulePublish
                :api-base="`/api/admin/entities/pages/${id}`"
                :dirty="dirty"
                small
                :before-schedule="() => saveDraft(false)"
              />
            </div>
          </div>
        </details>

        <details class="ed-accordion" open>
          <summary>首屏背景圖</summary>
          <div class="ed-accordion-body">
            <div v-if="doc.heroImage" class="ed-cover" @click="openMedia(u => { doc.heroImage = u })">
              <img :src="doc.heroImage" alt="首屏背景預覽" class="ed-cover-img">
              <span class="ed-cover-edit">
                <UIcon name="i-lucide-image-plus" />
                <span>更換圖片</span>
              </span>
            </div>
            <button v-else class="ed-cover-empty" type="button" @click="openMedia(u => { doc.heroImage = u })">
              <UIcon name="i-lucide-image" />
              <span>從素材庫選擇背景圖</span>
            </button>
            <div class="ed-cover-path">
              <input v-model="doc.heroImage" class="cms-input" type="text" placeholder="/images/…（留空為純色底）">
            </div>
            <div>
              <span class="cms-label">背景圖替代文字（alt）</span>
              <input v-model="doc.heroImageAlt" class="cms-input" type="text" maxlength="120">
            </div>
          </div>
        </details>

        <details class="ed-accordion">
          <summary>SEO 設定</summary>
          <div class="ed-accordion-body">
            <div>
              <span class="cms-label">SEO 標題（留空用頁面標題）</span>
              <input v-model="doc.seo.title" class="cms-input" type="text" maxlength="70">
              <span class="ed-count">{{ (doc.seo.title ?? '').length }} / 70</span>
            </div>
            <div>
              <span class="cms-label">SEO 摘要（meta description）</span>
              <textarea v-model="doc.seo.description" class="cms-textarea" maxlength="200" />
              <span class="ed-count">{{ (doc.seo.description ?? '').length }} / 200</span>
            </div>
            <div>
              <span class="cms-label">搜尋結果預覽</span>
              <div class="ed-serp">
                <span class="ed-serp-url">{{ serpUrl }}</span>
                <span class="ed-serp-title">{{ doc.seo.title || doc.title || '（未填標題）' }}</span>
                <span class="ed-serp-desc">
                  {{ doc.seo.description || doc.subtitle || '（未填摘要，搜尋結果將顯示前台自動截取的內容）' }}
                </span>
              </div>
            </div>
          </div>
        </details>

        <details class="ed-accordion">
          <summary>進階設定</summary>
          <div class="ed-accordion-body">
            <div>
              <span class="cms-label">頁面代碼（code）</span>
              <input :value="doc.code" class="cms-input" type="text" readonly>
              <span class="cms-hint">全站唯一，前台與接口以此查詢，建立後不可修改。</span>
            </div>
            <p class="cms-hint">變更對外 slug 並發佈後，系統會自動生成 301 轉址。</p>
          </div>
        </details>
      </div>
    </aside>
  </div>

  <EditorMediaPicker v-model:open="mediaOpen" @select="onMediaSelect" />

  <!-- 編輯器內預覽（渲染當前草稿，與前台同一個渲染器） -->
  <EditorPreviewModal v-model:open="previewOpen" title="頁面預覽 — T360.hk" :href="previewPath">
    <PageBlocksView :doc="doc" />
  </EditorPreviewModal>
</template>
