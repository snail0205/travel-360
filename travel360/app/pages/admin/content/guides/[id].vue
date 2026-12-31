<script setup lang="ts">
/**
 * 旅遊攻略編輯器（全屏，/admin/content/guides/[id]）—— Gutenberg 式三欄版面：
 * - 頂欄：返回列表 / 區塊面板開關 / 復原重做 / 儲存狀態 / 預覽 / 儲存草稿 / 發佈 / 更多
 * - 左欄：區塊庫（可搜尋插入）與文件大綱
 * - 畫布：標題 → slug → 導語 → 章節（段落 / 要點 / 圖片 / 表格 / 資料來源）
 *          → 常見問題 / 行程規劃 / 旅客評價 / 關聯團號 / 遊玩景點
 * - 右欄：發佈狀態（含版本歷史、定時發佈）/ 摘要與標籤 / 封面 / SEO / 進階設定
 *
 * 保存只寫草稿，發佈才前台生效；撤回後前台回退內建資料；刪除為硬刪除。
 * 樣式全部在 assets/styles/admin-editor.css（.ed-* 命名空間）。
 */
import {
  GUIDE_BLOCK_TYPES,
  createGuideBlock,
  isGuideBlockType,
  normalizeGuideDoc,
  type GuideBlock,
  type GuideBlockType,
  type GuideDoc,
  type GuideSection
} from '~~/shared/cms/guides'

definePageMeta({ layout: 'editor' })
useHead({ title: '編輯攻略 | 旅遊360 CMS' })

interface EntityRow {
  id: string
  slug: string | null
  publishedSlug: string | null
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

const doc = ref<GuideDoc>(normalizeGuideDoc(null, ''))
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
const frontPath = computed(() => (publishedSlug.value ? `/guide/${publishedSlug.value}` : null))
const previewPath = computed(() => (doc.value.slug ? `/guide/${doc.value.slug}?preview=1` : null))

/** 復原 / 重做歷史棧（載入、儲存後以當前內容為起點重置） */
const { canUndo, canRedo, undo, redo, reset: resetHistory } = useDocHistory(doc)

/** 目前作用中的區塊：'lead-0' / 'block-{章節}-{區塊}'，空字串表示沒有 */
const activeKey = ref('')
/** 目前作用中的章節索引（左側插入區塊時落到這一章） */
const activeSection = ref(0)
const activeOutlineId = ref('')
const leftCollapsed = ref(false)

const BLOCK_ICONS: Record<GuideBlockType, string> = {
  p: 'i-lucide-pilcrow',
  ul: 'i-lucide-list',
  img: 'i-lucide-image',
  table: 'i-lucide-table',
  source: 'i-lucide-quote'
}

const blockTypeLabel = (type: string): string =>
  GUIDE_BLOCK_TYPES.find(t => t.value === type)?.label ?? type

const inserterGroups: InserterGroup[] = [
  {
    label: '編輯與媒體',
    items: [
      { type: 'lead', label: '導語段落', icon: 'i-lucide-align-left' },
      { type: 'p', label: '段落', icon: 'i-lucide-pilcrow' },
      { type: 'ul', label: '要點列表', icon: 'i-lucide-list' },
      { type: 'img', label: '圖片', icon: 'i-lucide-image' },
      { type: 'table', label: '表格', icon: 'i-lucide-table' },
      { type: 'source', label: '資料來源', icon: 'i-lucide-quote' }
    ]
  },
  {
    label: '旅遊與 T360 模組',
    items: [
      { type: 'section', label: '章節', icon: 'i-lucide-heading-2', brand: true },
      { type: 'faq', label: '常見問題', icon: 'i-lucide-circle-help', brand: true },
      { type: 'itinerary', label: '行程規劃', icon: 'i-lucide-calendar-days', brand: true },
      { type: 'reviews', label: '旅客評價', icon: 'i-lucide-star', brand: true },
      { type: 'related-tour', label: '關聯團號', icon: 'i-lucide-ticket', brand: true },
      { type: 'spot', label: '遊玩景點', icon: 'i-lucide-map-pin', brand: true }
    ]
  }
]

const outline = computed<OutlineItem[]>(() => {
  const items: OutlineItem[] = []
  doc.value.sections.forEach((section, si) => {
    items.push({ id: `ed-section-${si}`, label: section.heading, level: 2 })
  })
  if (doc.value.faqs.length) items.push({ id: 'ed-module-faqs', label: '常見問題', level: 3 })
  if (doc.value.itinerary.length) items.push({ id: 'ed-module-itinerary', label: '行程規劃', level: 3 })
  if (doc.value.reviews.length) items.push({ id: 'ed-module-reviews', label: '旅客評價', level: 3 })
  if (doc.value.relatedTourIds.length) items.push({ id: 'ed-module-tours', label: '關聯團號', level: 3 })
  if (doc.value.spots.length) items.push({ id: 'ed-module-spots', label: '遊玩景點', level: 3 })
  return items
})

function scrollToId(targetId: string) {
  activeOutlineId.value = targetId
  void nextTick(() => {
    document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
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
    const res = await $fetch<{ data: EntityRow }>(`/api/admin/entities/guides/${id}`)
    const row = res.data
    doc.value = normalizeGuideDoc(row.draft, row.slug || row.publishedSlug || '')
    publishedSlug.value = row.publishedSlug
    version.value = row.version
    status.value = row.status
    publishedAt.value = row.publishedAt
    updatedAt.value = row.updatedAt
    snapshot.value = JSON.stringify(doc.value)
    activeKey.value = ''
    activeSection.value = 0
    resetHistory()
  } catch (err) {
    const data = (err as { data?: { error?: { code?: string } } })?.data
    if (data?.error?.code === 'NOT_FOUND') notFound.value = true
    else errorMessage.value = apiError(err, '載入攻略失敗')
  } finally {
    if (!silent) loading.value = false
  }
}

/** 空白區塊判定（送出前剔除，避免後台空白列寫進庫裡） */
function isEmptyBlock(block: GuideBlock): boolean {
  switch (block.type) {
    case 'p':
      return !block.text.trim()
    case 'ul':
      return !block.items.some(i => i.trim())
    case 'img':
      return !block.url.trim()
    case 'table':
      return !block.headers.some(h => h.trim()) && !block.rows.some(r => r.some(c => c.trim()))
    case 'source':
      return !block.text.trim()
  }
}

/** 送出前清理空項 */
function prepareDoc(): GuideDoc {
  const clean = (list: string[]) => list.map(v => v.trim()).filter(Boolean)
  const sections: GuideSection[] = doc.value.sections
    .map(section => ({
      heading: section.heading.trim(),
      blocks: section.blocks.filter(b => !isEmptyBlock(b))
    }))
    .filter(section => section.heading || section.blocks.length)

  return {
    ...doc.value,
    slug: doc.value.slug.trim(),
    title: doc.value.title.trim(),
    imageUrl: doc.value.imageUrl.trim(),
    summary: doc.value.summary.trim(),
    tags: clean(doc.value.tags),
    lead: doc.value.lead.map(v => v.trim()).filter(Boolean),
    sections,
    faqs: doc.value.faqs.filter(f => f.q.trim() || f.a.trim()),
    relatedTourIds: clean(doc.value.relatedTourIds),
    spots: clean(doc.value.spots),
    itinerary: doc.value.itinerary
      .filter(item => item.text.trim())
      .map(item => ({ day: item.day, text: item.text.trim() })),
    reviews: doc.value.reviews.filter(r => r.name.trim() || r.text.trim())
  }
}

async function saveDraft(showMessage = true): Promise<boolean> {
  busy.value = true
  saving.value = true
  clearNotices()
  try {
    const payload = prepareDoc()
    const res = await $fetch<{ data: { version: number; updatedAt: string } }>(
      `/api/admin/entities/guides/${id}`,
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
    }>(`/api/admin/entities/guides/${id}/publish`, { method: 'POST' })
    if (res.data.unchanged) {
      successMessage.value = '草稿與已發佈內容一致，無需重複發佈'
    } else {
      let msg = `已發佈（失效緩存標籤：${res.data.invalidatedTags.join('、')}）`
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
  if (!window.confirm('撤回後前台將改用內建攻略資料，確定撤回？')) return
  busy.value = true
  clearNotices()
  try {
    await $fetch(`/api/admin/entities/guides/${id}/retract`, { method: 'POST' })
    successMessage.value = '已撤回（前台不再套用已發佈版本）'
    await load(true)
  } catch (err) {
    errorMessage.value = apiError(err, '撤回失敗')
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (!window.confirm('確定刪除此攻略？此操作不可還原。')) return
  busy.value = true
  clearNotices()
  try {
    await $fetch(`/api/admin/entities/guides/${id}`, { method: 'DELETE' })
    await navigateTo('/admin/content/guides')
  } catch (err) {
    errorMessage.value = apiError(err, '刪除失敗')
    busy.value = false
  }
}

// ---------------------------------------------------------------------------
// 畫布：章節 / 區塊 / 導語 / 插入器
// ---------------------------------------------------------------------------

function onUndo() {
  undo()
  activeKey.value = ''
}
function onRedo() {
  redo()
  activeKey.value = ''
}

function appendSection() {
  doc.value.sections.push({ heading: '', blocks: [] })
  const si = doc.value.sections.length - 1
  activeSection.value = si
  scrollToId(`ed-section-${si}`)
}

function moveSection(si: number, delta: number) {
  const j = si + delta
  if (j < 0 || j >= doc.value.sections.length) return
  const [section] = doc.value.sections.splice(si, 1)
  doc.value.sections.splice(j, 0, section!)
  activeKey.value = ''
  activeOutlineId.value = `ed-section-${j}`
}

function removeSection(si: number) {
  doc.value.sections.splice(si, 1)
  activeKey.value = ''
  activeOutlineId.value = ''
}

function onSectionFocus(si: number) {
  activeSection.value = si
  activeOutlineId.value = `ed-section-${si}`
}

function onBlockActivate(si: number, bi: number) {
  activeSection.value = si
  activeKey.value = `block-${si}-${bi}`
}

/** 在指定章節末尾追加一個段落區塊並聚焦 */
function appendBlock(si: number) {
  const section = doc.value.sections[si]
  if (!section) return
  section.blocks.push(createGuideBlock('p'))
  const bi = section.blocks.length - 1
  activeSection.value = si
  activeKey.value = `block-${si}-${bi}`
  scrollToId(`ed-block-${si}-${bi}`)
}

function moveBlock(si: number, bi: number, delta: number) {
  const section = doc.value.sections[si]
  if (!section) return
  const j = bi + delta
  if (j < 0 || j >= section.blocks.length) return
  const [block] = section.blocks.splice(bi, 1)
  section.blocks.splice(j, 0, block!)
  activeKey.value = `block-${si}-${j}`
}

function duplicateBlock(si: number, bi: number) {
  const section = doc.value.sections[si]
  if (!section) return
  const clone = JSON.parse(JSON.stringify(section.blocks[bi])) as GuideBlock
  section.blocks.splice(bi + 1, 0, clone)
  activeKey.value = `block-${si}-${bi + 1}`
}

function removeBlock(si: number, bi: number) {
  const section = doc.value.sections[si]
  if (!section) return
  section.blocks.splice(bi, 1)
  if (activeKey.value === `block-${si}-${bi}`) activeKey.value = ''
}

function addListItem(block: GuideBlock) {
  if (block.type === 'ul') block.items.push('')
}
function removeListItem(block: GuideBlock, i: number) {
  if (block.type === 'ul') block.items.splice(i, 1)
}

function addTableRow(block: GuideBlock) {
  if (block.type !== 'table') return
  block.rows.push(block.headers.map(() => ''))
}
function removeTableRow(block: GuideBlock, ri: number) {
  if (block.type !== 'table') return
  block.rows.splice(ri, 1)
}
function addTableColumn(block: GuideBlock) {
  if (block.type !== 'table') return
  block.headers.push('')
  block.rows.forEach(row => row.push(''))
}
function removeTableColumn(block: GuideBlock, ci: number) {
  if (block.type !== 'table' || block.headers.length <= 1) return
  block.headers.splice(ci, 1)
  block.rows.forEach(row => row.splice(ci, 1))
}

function addLead() {
  doc.value.lead.push('')
  const i = doc.value.lead.length - 1
  activeKey.value = `lead-${i}`
  scrollToId(`ed-lead-${i}`)
}
function moveLead(i: number, delta: number) {
  const j = i + delta
  if (j < 0 || j >= doc.value.lead.length) return
  const [p] = doc.value.lead.splice(i, 1)
  doc.value.lead.splice(j, 0, p!)
  activeKey.value = `lead-${j}`
}
function removeLead(i: number) {
  doc.value.lead.splice(i, 1)
  if (activeKey.value === `lead-${i}`) activeKey.value = ''
}

function addItinerary() {
  const next = doc.value.itinerary.length ? doc.value.itinerary[doc.value.itinerary.length - 1]!.day + 1 : 1
  doc.value.itinerary.push({ day: next, text: '' })
}
function addReview() {
  doc.value.reviews.push({ name: '', rating: 5, date: new Date().toISOString().slice(0, 10), text: '' })
}

/**
 * 左側區塊庫點擊：
 * - 區塊類（導語段落 / 段落 / 要點列表 / 圖片 / 表格 / 資料來源）：插入到作用中章節
 * - 模組類（章節 / 常見問題 / 行程規劃 / 旅客評價 / 關聯團號 / 遊玩景點）：只捲動到該模組的 H2 標題，
 *   不新增資料（新增內容走各模組底部的「新增…」按鈕，避免使用者被帶到空白新列）
 */
function insert(type: string) {
  switch (type) {
    case 'lead':
      addLead()
      return
    case 'section':
      // 跳到正文章節的第一個 H2；尚無章節時才建立一個
      if (doc.value.sections.length) scrollToId('ed-section-0')
      else appendSection()
      return
    case 'faq':
      scrollToId('ed-module-faqs')
      return
    case 'itinerary':
      scrollToId('ed-module-itinerary')
      return
    case 'reviews':
      scrollToId('ed-module-reviews')
      return
    case 'related-tour':
      scrollToId('ed-module-tours')
      return
    case 'spot':
      scrollToId('ed-module-spots')
      return
  }
  if (!isGuideBlockType(type)) return
  if (!doc.value.sections.length) doc.value.sections.push({ heading: '', blocks: [] })
  const si = Math.min(activeSection.value, doc.value.sections.length - 1)
  const section = doc.value.sections[si]
  if (!section) return
  section.blocks.push(createGuideBlock(type))
  const bi = section.blocks.length - 1
  activeSection.value = si
  activeKey.value = `block-${si}-${bi}`
  scrollToId(`ed-block-${si}-${bi}`)
}

// ---------------------------------------------------------------------------
// 素材庫選擇（共用 EditorMediaPicker）
// ---------------------------------------------------------------------------

const mediaOpen = ref(false)
/** 編輯器內預覽彈窗（渲染當前草稿） */
const previewOpen = ref(false)
/** 標籤新增輸入框：按 Enter／按鈕才落成 chip，避免塞進空白標籤 */
const tagInput = ref('')
/** SEO 搜尋結果預覽的網址列（未填 slug 時顯示佔位） */
const serpUrl = computed(() => `t360.hk/guide/${doc.value.slug || '…'}`)

function addTag() {
  const value = tagInput.value.trim()
  tagInput.value = ''
  if (!value || doc.value.tags.includes(value)) return
  doc.value.tags.push(value)
}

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

onMounted(() => {
  void load()
})
</script>

<template>
  <EditorTopbar
    back-to="/admin/content/guides"
    back-label="返回攻略列表"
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
        <p class="ed-empty-hint">找不到此攻略，可能已被刪除。</p>
      </div>
    </div>
  </div>

  <div v-else class="ed-workspace">
    <EditorLeftSidebar
      :groups="inserterGroups"
      :outline="outline"
      :active-outline-id="activeOutlineId"
      :collapsed="leftCollapsed"
      @insert="insert"
      @jump="scrollToId"
    />

    <div class="ed-canvas">
      <div class="ed-paper">
        <!-- 標題與 slug -->
        <div class="ed-doc-head">
          <AutoTextarea v-model="doc.title" class="ed-title-input" placeholder="攻略標題" maxlength="60" />
          <div class="ed-slug-row">
            <span>/guide/</span>
            <input
              v-model="doc.slug"
              class="ed-slug"
              type="text"
              maxlength="60"
              placeholder="slug"
              aria-label="對外 slug"
            />
          </div>
        </div>

        <!-- 導語 -->
        <div class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">導語</h2>
          </div>
          <EditorBlock
            v-for="(p, i) in doc.lead"
            :id="`ed-lead-${i}`"
            :key="i"
            :active="activeKey === `lead-${i}`"
            @activate="activeKey = `lead-${i}`"
          >
            <template #toolbar>
              <EditorBlockToolbar
                label="導語段落"
                icon="i-lucide-align-left"
                :can-up="i > 0"
                :can-down="i < doc.lead.length - 1"
                :can-duplicate="false"
                @move-up="moveLead(i, -1)"
                @move-down="moveLead(i, 1)"
                @delete="removeLead(i)"
              />
            </template>
            <AutoTextarea v-model="doc.lead[i]" class="ed-para" placeholder="用一兩段文字帶出這篇攻略的重點…" />
          </EditorBlock>
          <button class="ed-add-block" type="button" @click="addLead">
            <UIcon name="i-lucide-plus" />
            <span>新增導語段落</span>
          </button>
        </div>

        <!-- 正文章節 -->
        <section
          v-for="(section, si) in doc.sections"
          :id="`ed-section-${si}`"
          :key="si"
          class="ed-section"
        >
          <div class="ed-sec-head">
            <AutoTextarea
              v-model="section.heading"
              class="ed-section-heading"
              placeholder="章節標題"
              maxlength="80"
              @focus="onSectionFocus(si)"
            />
            <div class="ed-sec-tools">
              <button
                class="ed-tb-btn"
                type="button"
                aria-label="上移章節"
                :disabled="si === 0"
                @click="moveSection(si, -1)"
              >
                <UIcon name="i-lucide-arrow-up" />
              </button>
              <button
                class="ed-tb-btn"
                type="button"
                aria-label="下移章節"
                :disabled="si === doc.sections.length - 1"
                @click="moveSection(si, 1)"
              >
                <UIcon name="i-lucide-arrow-down" />
              </button>
              <button class="ed-tb-btn is-danger" type="button" aria-label="刪除章節" @click="removeSection(si)">
                <UIcon name="i-lucide-trash-2" />
              </button>
            </div>
          </div>

          <EditorBlock
            v-for="(block, bi) in section.blocks"
            :id="`ed-block-${si}-${bi}`"
            :key="bi"
            :active="activeKey === `block-${si}-${bi}`"
            @activate="onBlockActivate(si, bi)"
          >
            <template #toolbar>
              <EditorBlockToolbar
                :label="blockTypeLabel(block.type)"
                :icon="BLOCK_ICONS[block.type]"
                :can-up="bi > 0"
                :can-down="bi < section.blocks.length - 1"
                @move-up="moveBlock(si, bi, -1)"
                @move-down="moveBlock(si, bi, 1)"
                @duplicate="duplicateBlock(si, bi)"
                @delete="removeBlock(si, bi)"
              />
            </template>

            <!-- 段落 -->
            <AutoTextarea
              v-if="block.type === 'p'"
              v-model="block.text"
              class="ed-para"
              placeholder="撰寫段落內容…"
            />

            <!-- 要點列表 -->
            <template v-else-if="block.type === 'ul'">
              <div v-for="(line, ii) in block.items" :key="ii" class="ed-list-row">
                <input v-model="block.items[ii]" class="ed-para ed-list-input" type="text" placeholder="要點" />
                <button class="ed-tb-btn is-danger" type="button" aria-label="刪除要點" @click="removeListItem(block, ii)">
                  <UIcon name="i-lucide-x" />
                </button>
              </div>
              <button class="ed-add-block" type="button" @click="addListItem(block)">
                <UIcon name="i-lucide-plus" />
                <span>新增要點</span>
              </button>
            </template>

            <!-- 圖片 -->
            <div v-else-if="block.type === 'img'" class="ed-image">
              <img v-if="block.url" :src="block.url" alt="" class="ed-image-preview" />
              <button
                v-else
                class="ed-image-empty"
                type="button"
                @click="openMedia(u => { if (block.type === 'img') block.url = u })"
              >
                <UIcon name="i-lucide-image-plus" />
                <span>從素材庫選擇圖片</span>
              </button>
              <div class="ed-repeater-head">
                <input v-model="block.url" class="cms-input" type="text" placeholder="/images/guides/…" />
                <button
                  class="cms-btn cms-btn--sm"
                  type="button"
                  @click="openMedia(u => { if (block.type === 'img') block.url = u })"
                >
                  素材庫
                </button>
              </div>
              <AutoTextarea v-model="block.caption" class="ed-image-caption" placeholder="圖片說明（選填）" maxlength="120" />
            </div>

            <!-- 表格 -->
            <template v-else-if="block.type === 'table'">
              <div class="ed-table-wrap">
                <table class="ed-table">
                  <thead>
                    <tr>
                      <th v-for="(h, ci) in block.headers" :key="ci">
                        <input v-model="block.headers[ci]" type="text" placeholder="欄標題" />
                        <button
                          class="ed-tb-btn is-danger"
                          type="button"
                          aria-label="刪除欄"
                          :disabled="block.headers.length <= 1"
                          @click="removeTableColumn(block, ci)"
                        >
                          <UIcon name="i-lucide-x" />
                        </button>
                      </th>
                      <th>
                        <button class="ed-tb-btn" type="button" aria-label="新增欄" @click="addTableColumn(block)">
                          <UIcon name="i-lucide-plus" />
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(row, ri) in block.rows" :key="ri">
                      <td v-for="(cell, ci) in row" :key="ci">
                        <input v-model="row[ci]" type="text" />
                      </td>
                      <td>
                        <button class="ed-tb-btn is-danger" type="button" aria-label="刪除列" @click="removeTableRow(block, ri)">
                          <UIcon name="i-lucide-x" />
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <button class="ed-add-block" type="button" @click="addTableRow(block)">
                <UIcon name="i-lucide-plus" />
                <span>新增列</span>
              </button>
            </template>

            <!-- 資料來源 -->
            <div v-else-if="block.type === 'source'" class="ed-source">
              <AutoTextarea v-model="block.text" class="ed-para" placeholder="資料來源，如 韓國觀光公社" />
            </div>
          </EditorBlock>

          <button class="ed-add-block" type="button" @click="appendBlock(si)">
            <UIcon name="i-lucide-plus" />
            <span>新增段落</span>
          </button>
        </section>

        <p v-if="!doc.sections.length" class="ed-empty-hint">尚無章節，發佈前需至少一個章節。</p>
        <button class="ed-add-block" type="button" @click="appendSection">
          <UIcon name="i-lucide-plus" />
          <span>新增章節</span>
        </button>

        <!-- 常見問題 -->
        <section id="ed-module-faqs" class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">常見問題</h2>
          </div>
          <div v-if="doc.faqs.length" class="ed-repeater">
            <div v-for="(item, i) in doc.faqs" :key="i" class="ed-repeater-item">
              <div class="ed-repeater-head">
                <span class="ed-repeater-title">問答 {{ i + 1 }}</span>
                <button class="ed-tb-btn is-danger" type="button" aria-label="刪除問答" @click="doc.faqs.splice(i, 1)">
                  <UIcon name="i-lucide-trash-2" />
                </button>
              </div>
              <div class="cms-field">
                <span class="cms-label">問題</span>
                <input v-model="item.q" class="cms-input" type="text" maxlength="200" placeholder="旅客常見的疑問" />
              </div>
              <div class="cms-field">
                <span class="cms-label">答案</span>
                <textarea v-model="item.a" class="cms-textarea" maxlength="600" />
              </div>
            </div>
          </div>
          <button class="ed-add-block" type="button" @click="doc.faqs.push({ q: '', a: '' })">
            <UIcon name="i-lucide-plus" />
            <span>新增問答</span>
          </button>
        </section>

        <!-- 行程規劃 -->
        <section id="ed-module-itinerary" class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">行程規劃</h2>
          </div>
          <div v-if="doc.itinerary.length" class="ed-repeater">
            <div v-for="(item, i) in doc.itinerary" :key="i" class="ed-repeater-item">
              <div class="ed-repeater-head">
                <span class="ed-repeater-title">行程 {{ i + 1 }}</span>
                <button class="ed-tb-btn is-danger" type="button" aria-label="刪除行程" @click="doc.itinerary.splice(i, 1)">
                  <UIcon name="i-lucide-trash-2" />
                </button>
              </div>
              <div class="cms-row">
                <div class="cms-col cms-col--sm cms-field">
                  <span class="cms-label">Day</span>
                  <input v-model.number="item.day" class="cms-input" type="number" min="1" />
                </div>
                <div class="cms-col cms-field">
                  <span class="cms-label">行程內容</span>
                  <textarea v-model="item.text" class="cms-textarea" />
                </div>
              </div>
            </div>
          </div>
          <button class="ed-add-block" type="button" @click="addItinerary">
            <UIcon name="i-lucide-plus" />
            <span>新增 Day</span>
          </button>
        </section>

        <!-- 旅客評價 -->
        <section id="ed-module-reviews" class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">旅客評價</h2>
          </div>
          <p v-if="!doc.reviews.length" class="cms-hint">沒有授權評價時請保持為空，前台不渲染整個評價區塊。</p>
          <div v-if="doc.reviews.length" class="ed-repeater">
            <div v-for="(item, i) in doc.reviews" :key="i" class="ed-repeater-item">
              <div class="ed-repeater-head">
                <span class="ed-repeater-title">{{ item.name || `評價 ${i + 1}` }}</span>
                <button class="ed-tb-btn is-danger" type="button" aria-label="刪除評價" @click="doc.reviews.splice(i, 1)">
                  <UIcon name="i-lucide-trash-2" />
                </button>
              </div>
              <div class="cms-row">
                <div class="cms-col cms-field">
                  <span class="cms-label">評價人</span>
                  <input v-model="item.name" class="cms-input" type="text" maxlength="40" placeholder="如 陳小姐" />
                </div>
                <div class="cms-col cms-col--sm cms-field">
                  <span class="cms-label">星等</span>
                  <input v-model.number="item.rating" class="cms-input" type="number" min="1" max="5" />
                </div>
                <div class="cms-col cms-col--sm cms-field">
                  <span class="cms-label">日期</span>
                  <input v-model="item.date" class="cms-input" type="date" />
                </div>
                <div class="cms-col cms-field">
                  <span class="cms-label">參加行程（可選）</span>
                  <input v-model="item.tour" class="cms-input" type="text" maxlength="60" />
                </div>
              </div>
              <div class="cms-field">
                <span class="cms-label">評價內容</span>
                <textarea v-model="item.text" class="cms-textarea" maxlength="600" />
              </div>
            </div>
          </div>
          <button class="ed-add-block" type="button" @click="addReview">
            <UIcon name="i-lucide-plus" />
            <span>新增評價</span>
          </button>
        </section>

        <!-- 關聯團號 -->
        <section id="ed-module-tours" class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">關聯團號</h2>
          </div>
          <div v-for="(code, i) in doc.relatedTourIds" :key="i" class="ed-repeater-head">
            <input v-model="doc.relatedTourIds[i]" class="cms-input" type="text" placeholder="如 CHY140" />
            <button
              class="ed-tb-btn is-danger"
              type="button"
              aria-label="刪除團號"
              @click="doc.relatedTourIds.splice(i, 1)"
            >
              <UIcon name="i-lucide-trash-2" />
            </button>
          </div>
          <button class="ed-add-block" type="button" @click="doc.relatedTourIds.push('')">
            <UIcon name="i-lucide-plus" />
            <span>新增團號</span>
          </button>
          <p class="cms-hint">不可用（不存在／未上架／已下架）的團號發佈時僅警告，前台會略過該行程。</p>
        </section>

        <!-- 遊玩景點 -->
        <section id="ed-module-spots" class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">遊玩景點</h2>
          </div>
          <div v-for="(spot, i) in doc.spots" :key="i" class="ed-repeater-head">
            <input v-model="doc.spots[i]" class="cms-input" type="text" placeholder="景點名稱" />
            <button class="ed-tb-btn is-danger" type="button" aria-label="刪除景點" @click="doc.spots.splice(i, 1)">
              <UIcon name="i-lucide-trash-2" />
            </button>
          </div>
          <button class="ed-add-block" type="button" @click="doc.spots.push('')">
            <UIcon name="i-lucide-plus" />
            <span>新增景點</span>
          </button>
        </section>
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
              <VersionHistory :api-base="`/api/admin/entities/guides/${id}`" :dirty="dirty" small @rolled-back="load(true)" />
              <SchedulePublish
                :api-base="`/api/admin/entities/guides/${id}`"
                :dirty="dirty"
                small
                :before-schedule="() => saveDraft(false)"
              />
            </div>
          </div>
        </details>

        <details class="ed-accordion" open>
          <summary>摘要與標籤</summary>
          <div class="ed-accordion-body">
            <div>
              <span class="cms-label">摘要（列表卡片副標）</span>
              <AutoTextarea v-model="doc.summary" class="cms-textarea" maxlength="160" placeholder="一兩句話概括本篇攻略" />
              <span class="ed-count">{{ doc.summary.length }} / 160</span>
            </div>
            <div>
              <span class="cms-label">標籤</span>
              <div v-if="doc.tags.length" class="ed-tag-flow">
                <span v-for="(tag, i) in doc.tags" :key="`${tag}-${i}`" class="ed-tag-chip">
                  {{ tag }}
                  <button type="button" :aria-label="`刪除標籤 ${tag}`" @click="doc.tags.splice(i, 1)">
                    <UIcon name="i-lucide-x" />
                  </button>
                </span>
              </div>
              <p v-else class="ed-tag-empty">尚未加入標籤</p>
              <div class="ed-tag-new">
                <input
                  v-model="tagInput"
                  class="cms-input"
                  type="text"
                  maxlength="20"
                  placeholder="輸入後按 Enter 新增，如 賞楓"
                  @keydown.enter.prevent="addTag"
                />
                <button class="cms-btn cms-btn--sm" type="button" @click="addTag">新增</button>
              </div>
            </div>
          </div>
        </details>

        <details class="ed-accordion" open>
          <summary>封面圖片</summary>
          <div class="ed-accordion-body">
            <div v-if="doc.imageUrl" class="ed-cover" @click="openMedia(u => { doc.imageUrl = u })">
              <img :src="doc.imageUrl" alt="封面預覽" class="ed-cover-img" />
              <span class="ed-cover-edit">
                <UIcon name="i-lucide-image-plus" />
                <span>更換圖片</span>
              </span>
            </div>
            <button v-else class="ed-cover-empty" type="button" @click="openMedia(u => { doc.imageUrl = u })">
              <UIcon name="i-lucide-image" />
              <span>從素材庫選擇封面</span>
            </button>
            <div class="ed-cover-path">
              <input v-model="doc.imageUrl" class="cms-input" type="text" placeholder="/images/guides/…" />
            </div>
          </div>
        </details>

        <details class="ed-accordion">
          <summary>SEO 設定</summary>
          <div class="ed-accordion-body">
            <div>
              <span class="cms-label">SEO 標題（留空用攻略標題）</span>
              <input v-model="doc.seo.title" class="cms-input" type="text" maxlength="70" />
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
                  {{ doc.seo.description || doc.summary || '（未填摘要，搜尋結果將顯示前台自動截取的內容）' }}
                </span>
              </div>
            </div>
          </div>
        </details>

        <details class="ed-accordion">
          <summary>進階設定</summary>
          <div class="ed-accordion-body">
            <div>
              <span class="cms-label">發佈日期</span>
              <input v-model="doc.publishedDate" class="cms-input" type="date" />
            </div>
            <div>
              <span class="cms-label">排序（越小越前）</span>
              <input v-model.number="doc.sort" class="cms-input" type="number" />
            </div>
            <label class="ed-check">
              <input v-model="doc.featured" type="checkbox" />
              <span>首頁精選</span>
            </label>
            <p class="cms-hint">變更 slug 並發佈後，系統會自動生成 301 轉址。</p>
          </div>
        </details>
      </div>
    </aside>
  </div>

  <EditorMediaPicker v-model:open="mediaOpen" @select="onMediaSelect" />

  <!-- 編輯器內預覽（渲染當前草稿，所見即所存） -->
  <EditorPreviewModal v-model:open="previewOpen" title="攻略預覽 — T360.hk" :href="previewPath">
    <article>
      <img v-if="doc.imageUrl" :src="doc.imageUrl" alt="" class="ed-preview-cover" />
      <h2 class="ed-preview-title-main">{{ doc.title || '（未填標題）' }}</h2>
      <p v-if="doc.summary" class="ed-preview-lead">{{ doc.summary }}</p>
      <div v-if="doc.tags.some(t => t.trim())" class="ed-preview-tags">
        <span v-for="(tag, i) in doc.tags.filter(t => t.trim())" :key="i" class="ed-preview-tag">{{ tag }}</span>
      </div>
      <p class="ed-preview-meta">發佈日期：{{ doc.publishedDate || '—' }}</p>

      <template v-for="(p, i) in doc.lead" :key="`lead-${i}`">
        <p v-if="p.trim()" class="ed-preview-text">{{ p }}</p>
      </template>

      <template v-for="(section, si) in doc.sections" :key="`sec-${si}`">
        <h3 class="ed-preview-heading">{{ section.heading || '（未命名章節）' }}</h3>
        <template v-for="(block, bi) in section.blocks" :key="`blk-${si}-${bi}`">
          <p v-if="block.type === 'p'" class="ed-preview-text">{{ block.text }}</p>
          <ul v-else-if="block.type === 'ul'" class="ed-preview-list">
            <li v-for="(item, ii) in block.items.filter(t => t.trim())" :key="ii">{{ item }}</li>
          </ul>
          <figure v-else-if="block.type === 'img' && block.url" class="ed-preview-image">
            <img :src="block.url" :alt="block.caption" />
            <figcaption v-if="block.caption">{{ block.caption }}</figcaption>
          </figure>
          <div v-else-if="block.type === 'table'" class="ed-table-wrap">
            <table class="ed-preview-table">
              <thead>
                <tr>
                  <th v-for="(h, ci) in block.headers" :key="ci">{{ h }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, ri) in block.rows" :key="ri">
                  <td v-for="(cell, ci) in row" :key="ci">{{ cell }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else-if="block.type === 'source'" class="ed-preview-source">{{ block.text }}</div>
        </template>
      </template>

      <template v-if="doc.faqs.length">
        <h3 class="ed-preview-heading">常見問題</h3>
        <div v-for="(item, i) in doc.faqs" :key="`faq-${i}`" class="ed-preview-card">
          <p class="ed-preview-card-title">{{ item.q }}</p>
          <p class="ed-preview-text">{{ item.a }}</p>
        </div>
      </template>

      <template v-if="doc.itinerary.length">
        <h3 class="ed-preview-heading">行程規劃</h3>
        <div v-for="(item, i) in doc.itinerary" :key="`day-${i}`" class="ed-preview-card">
          <p class="ed-preview-card-title">Day {{ item.day }}</p>
          <p class="ed-preview-text">{{ item.text }}</p>
        </div>
      </template>

      <template v-if="doc.reviews.length">
        <h3 class="ed-preview-heading">旅客評價</h3>
        <div v-for="(item, i) in doc.reviews" :key="`review-${i}`" class="ed-preview-card">
          <p class="ed-preview-card-title">{{ item.name || '旅客' }} · {{ item.rating }} 星</p>
          <p class="ed-preview-text">{{ item.text }}</p>
        </div>
      </template>

      <template v-if="doc.spots.some(s => s.trim())">
        <h3 class="ed-preview-heading">遊玩景點</h3>
        <ul class="ed-preview-list">
          <li v-for="(spot, i) in doc.spots.filter(s => s.trim())" :key="`spot-${i}`">{{ spot }}</li>
        </ul>
      </template>
    </article>
  </EditorPreviewModal>
</template>