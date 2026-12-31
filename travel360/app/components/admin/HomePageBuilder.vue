<script setup lang="ts">
/**
 * 首頁 Page Builder（全屏三欄，/admin/decor/home）。
 * - 頂欄：返回工作台 / 模式切換（頁面區塊 ↔ Banner 管理）/ 復原重做 / 儲存狀態 / 預覽 / 儲存 / 發佈 / 更多
 * - 頁面區塊模式：左欄區塊庫與大綱、中欄真實頁面預覽畫布、右欄依選中類型切換的 Inspector
 * - Banner 管理模式：由 HomeBannerManager 提供，與頁面區塊共用同一份首頁入口
 *
 * 首頁區塊草稿存於 module:home（{ blocks: Section[] }）；保存只寫草稿，發佈才前台生效。
 *
 * 中欄畫布（Gutenberg / Elementor 模式，不是 HTML 畫布）：
 *   - iframe 載入真實首頁 /?preview=1，草稿文檔經 POST /api/admin/preview/resolve 解析後
 *     以 postMessage（cms:render）推入 iframe 渲染，未儲存的修改也會即時反映；
 *   - 點選畫布元素 → iframe 回傳 cms:select，父頁面切換右欄 Inspector；
 *   - 拖曳排序 → iframe 回傳新順序，父頁面改文檔（純排序不請求伺服器）；
 *   - 詳見 shared/cms/editor-canvas.ts 的訊息協議。
 */
import {
  SECTION_DEVICES,
  SECTION_TYPES,
  defaultSectionConfig,
  makeSection,
  newSectionId,
  normalizeSections,
  sectionTypeLabel,
  type ResolvedSection,
  type ResolvedShortTour,
  type Section
} from '~~/shared/cms/sections'
import { CANVAS_MESSAGE, type EditorSelection } from '~~/shared/cms/editor-canvas'

interface SectionDoc {
  blocks: Section[]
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
interface PreviewWarning {
  level: string
  sectionId?: string
  message: string
}
interface RefOption {
  id: string
  label: string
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

const SECTION_ICONS: Record<string, string> = {
  banner: 'i-lucide-gallery-horizontal-end',
  'tour-list': 'i-lucide-route',
  destinations: 'i-lucide-map-pin',
  guides: 'i-lucide-book-open',
  'why-us': 'i-lucide-sparkles',
  reviews: 'i-lucide-star',
  faq: 'i-lucide-circle-help',
  'mobile-service-grid': 'i-lucide-layout-grid',
  'mobile-promo': 'i-lucide-megaphone'
}

const inserterGroups: InserterGroup[] = [
  {
    label: '內容區塊',
    items: SECTION_TYPES.filter(t => t.device !== 'h5').map(t => ({
      type: t.type,
      label: t.label,
      icon: SECTION_ICONS[t.type] || 'i-lucide-square'
    }))
  },
  {
    label: '手機專屬',
    items: SECTION_TYPES.filter(t => t.device === 'h5').map(t => ({
      type: t.type,
      label: t.label,
      icon: SECTION_ICONS[t.type] || 'i-lucide-square',
      brand: true
    }))
  }
]

/** 首次進入時的預設版面：與現行首頁結構一致，方便對照 */
function defaultDoc(): SectionDoc {
  return {
    blocks: [
      newSection('banner', '首頁輪播'),
      { ...newSection('tour-list', '廣東短線'), title: '廣東短線', anchor: 'guangdong', config: { ...defaultSectionConfig('tour-list'), category: 'guangdong' } },
      { ...newSection('tour-list', '中國長線'), title: '中國長線', anchor: 'china', config: { ...defaultSectionConfig('tour-list'), category: 'china-long' } },
      { ...newSection('tour-list', '亞洲系列'), title: '亞洲系列', anchor: 'asia', config: { ...defaultSectionConfig('tour-list'), category: 'asia' } },
      newSection('destinations', '熱門目的地'),
      newSection('guides', '旅遊攻略'),
      newSection('why-us', '為什麼選擇我們'),
      newSection('reviews', '用戶評價'),
      newSection('faq', '常見問題'),
      newSection('mobile-service-grid', '手機服務宮格'),
      newSection('mobile-promo', '手機推廣位')
    ]
  }
}

/** FAQ 區塊必須選定分組才能通過發佈校驗；預設挑第一個已發佈分組（依代碼排序即 general-1） */
function defaultFaqGroupId(): string {
  return refs.value.faqGroups[0]?.id ?? ''
}

/** 建立新區塊（預設版面與左欄插入共用）：順帶補上 FAQ 預設分組 */
function newSection(type: string, name?: string): Section {
  const section = makeSection(type, name)
  if (type === 'faq' && !section.config.groupIds.length) {
    const id = defaultFaqGroupId()
    if (id) section.config.groupIds = [id]
  }
  return section
}

function extractBlocks(draft: unknown): Section[] {
  if (Array.isArray(draft)) return normalizeSections(draft)
  if (draft && typeof draft === 'object') {
    return normalizeSections((draft as { blocks?: unknown }).blocks)
  }
  return []
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0).map(v => v.trim())
    : []
}

const route = useRoute()
const router = useRouter()
const mode = ref<'sections' | 'banners'>(route.query.view === 'banners' ? 'banners' : 'sections')

function setMode(next: 'sections' | 'banners') {
  if (mode.value === next) return
  mode.value = next
  const query = { ...route.query }
  if (next === 'banners') query.view = 'banners'
  else delete query.view
  void router.replace({ query })
  if (next === 'sections') reloadPreview()
}

const doc = ref<SectionDoc>({ blocks: [] })
const refs = ref<{ destinations: RefOption[]; guides: RefOption[]; faqGroups: RefOption[] }>({
  destinations: [],
  guides: [],
  faqGroups: []
})
const version = ref(0)
const publishedAt = ref<string | null>(null)
const updatedAt = ref<string | null>(null)
const snapshot = ref(JSON.stringify({ blocks: [] }))
const busy = ref(false)
const saving = ref(false)
const saveError = ref(false)
const errorMessage = ref('')
const fieldIssues = ref<FieldIssue[]>([])
const warningMessage = ref('')
const successMessage = ref('')

/** 目前選中（與畫布同步；驅動左欄大綱與右欄 Inspector） */
const selection = ref<EditorSelection>({ kind: 'page' })
/** 最近一次預覽解析結果（畫布正在顯示的資料） */
const resolvedBlocks = ref<ResolvedSection[]>([])
const previewWarnings = ref<PreviewWarning[]>([])
const previewLoading = ref(true)

/** 中欄頁面展示：直接以 iframe 呈現真實首頁（?preview=1 = 登入管理員讀草稿） */
const previewSrc = '/?preview=1'
const previewKey = ref(0)
const previewDevice = ref<'pc' | 'h5'>('pc')
const frameRef = ref<HTMLIFrameElement | null>(null)

/**
 * 中欄等比縮放：iframe 固定用「前台設計寬度」排版，再用 transform: scale 等比縮到中欄可用寬度。
 *
 * PC 取 1440：前台頁首在 1025–1900px 已有緊湊檔位（見 AppHeader.vue），
 * 1440 視口下頁首可維持單行，且頁面內容寬度 1280 剛好貼滿，預覽不會留下大片左右空白。
 */
const DESIGN_WIDTH = { pc: 1440, h5: 414 } as const
const deviceRef = ref<HTMLElement | null>(null)
const stageWidth = ref(0)
const stageHeight = ref(0)

/** 縮放比：PC 依可用寬度等比縮小；手機維持 1:1（不足 414 時才縮） */
const previewScale = computed(() => {
  if (!stageWidth.value) return 1
  const ratio = stageWidth.value / DESIGN_WIDTH[previewDevice.value]
  return previewDevice.value === 'h5' ? Math.min(1, ratio) : ratio
})

/** 縮放後的可視容器：寬度為等比結果，高度填滿中欄可用高度 */
const stageInnerStyle = computed(() => ({
  width: `${DESIGN_WIDTH[previewDevice.value] * previewScale.value}px`
}))

/** iframe 依設計寬度排版，高度換算後再縮放（避免出現內層滾動條外的空白） */
const frameStyle = computed(() => {
  const scale = previewScale.value
  const height = stageHeight.value ? Math.round(stageHeight.value / scale) : DESIGN_WIDTH.pc
  return {
    width: `${DESIGN_WIDTH[previewDevice.value]}px`,
    height: `${height}px`,
    transform: `scale(${scale})`
  }
})

let stageObserver: ResizeObserver | null = null
function observeStage() {
  stageObserver?.disconnect()
  stageObserver = null
  const el = deviceRef.value
  if (!el) return
  stageObserver = new ResizeObserver((entries) => {
    const rect = entries[0]?.contentRect
    if (!rect) return
    stageWidth.value = Math.round(rect.width)
    stageHeight.value = Math.round(rect.height)
  })
  stageObserver.observe(el)
  stageWidth.value = Math.round(el.clientWidth)
  stageHeight.value = Math.round(el.clientHeight)
}
watch(deviceRef, () => observeStage(), { flush: 'post' })
onBeforeUnmount(() => stageObserver?.disconnect())

const leftCollapsed = ref(false)

const dirty = computed(() => JSON.stringify(doc.value) !== snapshot.value)
const isPublished = computed(() => !!publishedAt.value)
const enabledBlocks = computed(() => doc.value.blocks.filter(b => b.enabled).length)
const h5Blocks = computed(() => doc.value.blocks.filter(b => b.device === 'h5').length)
const status = computed(() => (isPublished.value ? 'published' : 'draft'))

// ---------------------------------------------------------------------------
// 選中模型 → 左欄大綱 / 右欄 Inspector
// ---------------------------------------------------------------------------

const selectedSectionId = computed(() => {
  const sel = selection.value
  if (sel.kind === 'page') return ''
  return sel.kind === 'banner' ? (sel.sectionId ?? '') : sel.sectionId
})

const activeIndex = computed(() => doc.value.blocks.findIndex(b => b.id === selectedSectionId.value))
const activeBlock = computed<Section | null>(() =>
  activeIndex.value >= 0 ? (doc.value.blocks[activeIndex.value] ?? null) : null
)
const activeResolved = computed<ResolvedSection | null>(
  () => resolvedBlocks.value.find(b => b.id === selectedSectionId.value) ?? null
)
const activeTours = computed<ResolvedShortTour[]>(() => {
  const data = activeResolved.value?.data as { tours?: ResolvedShortTour[] } | undefined
  return data?.tours ?? []
})
const activeWarnings = computed(() =>
  previewWarnings.value.filter(w => w.sectionId === selectedSectionId.value)
)

/** 復原 / 重做歷史棧（載入、儲存後以當前內容為起點重置） */
const { canUndo, canRedo, undo, redo, reset: resetHistory } = useDocHistory(doc)

// ---------------------------------------------------------------------------
// 畫布通訊（iframe ↔ 父頁面）
// ---------------------------------------------------------------------------

const canvas = useEditorCanvasMessages(frameRef, {
  onReady: handleCanvasReady,
  onSelect: handleCanvasSelect,
  onReorderSections: applySectionReorder,
  onReorderTourItems: handleCanvasReorderTours,
  onDeleteSection: id => removeBlock(id, true)
})

function handleCanvasReady() {
  void resolveNow()
  canvas.post({ type: CANVAS_MESSAGE.selection, selection: selection.value })
}

function handleCanvasSelect(sel: EditorSelection) {
  selection.value = sel
}

/** 同步選中到畫布（右欄切換 / 大綱點選時）；scroll 時請畫布捲到該區塊 */
function setSelection(sel: EditorSelection, opts: { scroll?: boolean } = {}) {
  selection.value = sel
  canvas.post({ type: CANVAS_MESSAGE.selection, selection: sel })
  if (opts.scroll) {
    const id = sel.kind === 'page' ? '' : (sel.sectionId ?? '')
    if (id) canvas.post({ type: CANVAS_MESSAGE.scrollTo, sectionId: id })
  }
}

function backToSection() {
  if (selectedSectionId.value) setSelection({ kind: 'section', sectionId: selectedSectionId.value })
  else setSelection({ kind: 'page' })
}

const outline = computed<OutlineItem[]>(() =>
  doc.value.blocks.map(block => ({
    id: block.id,
    label: block.name || block.title || sectionTypeLabel(block.type),
    level: 2 as const
  }))
)

/** 左欄大綱點選：選中並捲動到畫布對應區塊 */
function jumpTo(id: string) {
  setSelection({ kind: 'section', sectionId: id }, { scroll: true })
}

// ---------------------------------------------------------------------------
// 即時預覽解析（POST /api/admin/preview/resolve → cms:render）
// ---------------------------------------------------------------------------

let resolveSeq = 0
let resolveTimer: ReturnType<typeof setTimeout> | null = null
/** 由畫布拖曳造成的本地變更，已與畫布同步，不需再請求解析 */
let skipNextResolve = false

async function resolveNow() {
  const seq = ++resolveSeq
  try {
    const res = await $fetch<{ data: { blocks: ResolvedSection[]; warnings: PreviewWarning[] } }>(
      '/api/admin/preview/resolve',
      { method: 'POST', body: { blocks: doc.value.blocks } }
    )
    if (seq !== resolveSeq) return
    resolvedBlocks.value = res.data.blocks
    previewWarnings.value = res.data.warnings ?? []
    canvas.post({ type: CANVAS_MESSAGE.render, blocks: res.data.blocks })
  } catch {
    // 預覽解析失敗時保留上一次畫面，不阻斷編輯
  } finally {
    if (seq === resolveSeq) previewLoading.value = false
  }
}

function scheduleResolve() {
  if (resolveTimer) clearTimeout(resolveTimer)
  resolveTimer = setTimeout(() => {
    resolveTimer = null
    void resolveNow()
  }, 300)
}

/** 文檔（含未儲存修改）變更 → 重新解析並推給畫布；純排序由畫布本地完成，不觸發請求 */
watch(
  () => JSON.stringify(doc.value),
  () => {
    if (skipNextResolve) {
      skipNextResolve = false
      return
    }
    if (!canvas.ready.value) return
    scheduleResolve()
  }
)

/** 重新載入中欄頁面展示（重新掛載 iframe，重新走 cms:ready → 解析流程） */
function reloadPreview() {
  previewLoading.value = true
  canvas.reset()
  previewKey.value += 1
}
function onFrameLoad() {
  // 若畫布尚未回報 ready（例如異常情況），避免遮罩一直蓋著；正常會由 resolveNow 收尾
  setTimeout(() => {
    if (!canvas.ready.value) previewLoading.value = false
  }, 800)
}

// ---------------------------------------------------------------------------
// 區塊排序 / 產品卡排序 / 產品替換
// ---------------------------------------------------------------------------

/**
 * 畫布拖曳區塊排序：只調整「畫布可見區塊」的相對順序，
 * 停用或解析無資料（畫布上不顯示）的區塊維持在 doc.blocks 的原位置。
 */
function applySectionReorder(visibleIds: string[]) {
  const blocks = doc.value.blocks
  const byId = new Map(blocks.map(block => [block.id, block]))
  const visibleSet = new Set(visibleIds)

  const slots: number[] = []
  blocks.forEach((block, index) => {
    if (visibleSet.has(block.id)) slots.push(index)
  })
  const ordered = visibleIds.map(id => byId.get(id)).filter((b): b is Section => !!b)
  if (!ordered.length || ordered.length !== slots.length) return

  skipNextResolve = true
  slots.forEach((slot, i) => {
    blocks[slot] = ordered[i]!
  })

  // 同步父層的解析結果順序（畫布已即時重排，無需再推 cms:render）
  const orderIndex = new Map(visibleIds.map((id, i) => [id, i]))
  resolvedBlocks.value = [...resolvedBlocks.value].sort(
    (a, b) => (orderIndex.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (orderIndex.get(b.id) ?? Number.MAX_SAFE_INTEGER)
  )
}

/** 產品的「目前順序」：手動模式以 tourIds 為準（包含暫時失效的團號），否則取畫布實際可見的團號 */
function tourCodesForEdit(block: Section): string[] {
  if (String(block.config?.mode ?? 'auto') === 'manual') {
    const ids = asStringArray(block.config?.tourIds)
    if (ids.length) return ids
  }
  const resolved = resolvedBlocks.value.find(b => b.id === block.id)
  const tours = (resolved?.data?.tours as ResolvedShortTour[] | undefined) ?? []
  return tours.map(tour => tour.tourCode)
}

/**
 * 首次編輯卡片順序 / 替換時，把目前可見的卡片順序物化為手動選品：
 * mode='manual' + config.tourIds = 目前順序，並確保 limit 涵蓋全部團號。
 * 回傳 true 表示這次由自動切換成手動（呼叫端可提示使用者）。
 */
function materializeManual(block: Section, visibleCodes: string[]): boolean {
  const config = block.config ?? (block.config = {})
  const wasManual = String(config.mode ?? 'auto') === 'manual'
  if (!wasManual) {
    config.mode = 'manual'
    config.tourIds = [...visibleCodes]
  }
  ensureManualLimit(block)
  return !wasManual
}

/** 手動模式：解析時會 slice(0, limit)，故 limit 必須不小於團號數量 */
function ensureManualLimit(block: Section) {
  const config = block.config ?? {}
  const count = asStringArray(config.tourIds).length
  const need = Math.min(24, Math.max(1, count))
  if (!(Number(config.limit) >= need)) config.limit = need
}

/** 畫布拖曳產品卡排序 */
function handleCanvasReorderTours(sectionId: string, codes: string[]) {
  const block = doc.value.blocks.find(b => b.id === sectionId)
  if (!block || block.type !== 'tour-list') return
  const visible = codes.filter(Boolean)
  if (!visible.length) return

  skipNextResolve = true
  const wasManual = String(block.config?.mode ?? 'auto') === 'manual'
  const base = wasManual ? asStringArray(block.config?.tourIds) : visible
  // 手動模式保留暫時失效（不在畫布上）的團號，接在後面，避免無聲丟失
  const missing = wasManual ? base.filter(code => !visible.includes(code)) : []
  materializeManual(block, visible)
  block.config.tourIds = [...visible, ...missing]
  ensureManualLimit(block)

  // 本地同步解析結果的卡片順序（畫布已重排，不再推 cms:render）
  const resolved = resolvedBlocks.value.find(b => b.id === sectionId)
  if (resolved) {
    const data = resolved.data as { tours?: ResolvedShortTour[] }
    if (Array.isArray(data.tours)) {
      const byCode = new Map(data.tours.map(tour => [tour.tourCode, tour]))
      const ordered = visible.map(code => byCode.get(code)).filter((t): t is ResolvedShortTour => !!t)
      const rest = data.tours.filter(tour => !visible.includes(tour.tourCode))
      resolved.data = { ...resolved.data, tours: [...ordered, ...rest] }
    }
  }

  if (!wasManual) {
    warningMessage.value = `「${block.name || block.title || '旅行團列表'}」已切換為手動選品，不再跟隨自動排序`
  }
}

/** 右欄「更換產品」：在目前位置替換為新團號（保持位置不變；不允許重複） */
function replaceTourItem(newCode: string) {
  const sel = selection.value
  if (sel.kind !== 'tour-item') return
  const block = doc.value.blocks.find(b => b.id === sel.sectionId)
  if (!block || block.type !== 'tour-list') return

  const base = tourCodesForEdit(block)
  const index = base.indexOf(sel.itemId)
  if (index < 0) return
  if (base.includes(newCode)) {
    warningMessage.value = `團號「${newCode}」已在此區塊中，請改選其他產品`
    return
  }

  skipNextResolve = true
  const wasManual = materializeManual(block, base)
  const ids = [...asStringArray(block.config.tourIds)]
  if (index < ids.length) ids[index] = newCode
  else ids.push(newCode)
  block.config.tourIds = ids
  ensureManualLimit(block)

  selection.value = { kind: 'tour-item', sectionId: block.id, itemId: newCode }
  canvas.post({ type: CANVAS_MESSAGE.selection, selection: selection.value })
  if (!wasManual) {
    warningMessage.value = `「${block.name || block.title || '旅行團列表'}」已切換為手動選品，不再跟隨自動排序`
  }
  // 產品資料需重新解析（封面 / 標題 / 價格）
  void resolveNow()
}

/** 恢復自動排序（手動清單保留但不再生效） */
function restoreAutoTours(block: Section) {
  if (!block) return
  block.config.mode = 'auto'
  warningMessage.value = '已切回自動排序；手動團號清單保留但不再生效'
  // 不 skip：由文檔 watcher 觸發重新解析
}

function onBannerChanged() {
  // Banner 草稿更新後重新解析，畫布立即顯示新圖（公開前台仍需發佈 Banner 才生效）
  void resolveNow()
}

// ---------------------------------------------------------------------------
// 存檔 / 發佈 / 載入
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
  warningMessage.value = ''
  successMessage.value = ''
  saveError.value = false
}

async function loadRefs() {
  const query = { status: 'published', pageSize: 100 }
  const [d, g, f] = await Promise.all([
    $fetch<{ data: { items: { id: string; title: string }[] } }>('/api/admin/entities/destinations', { query }).catch(() => null),
    $fetch<{ data: { items: { id: string; title: string }[] } }>('/api/admin/entities/guides', { query }).catch(() => null),
    $fetch<{ data: { items: { id: string; title: string; code?: string }[] } }>('/api/admin/entities/faq-groups', { query }).catch(() => null)
  ])
  refs.value.destinations = (d?.data.items ?? []).map(i => ({ id: i.id, label: i.title || i.id }))
  refs.value.guides = (g?.data.items ?? []).map(i => ({ id: i.id, label: i.title || i.id }))
  // API 依更新時間排序；這裡改依代碼（general-1、general-2…）排序，讓預設分組與下拉順序穩定
  refs.value.faqGroups = [...(f?.data.items ?? [])]
    .sort((a, b) => (a.code ?? '').localeCompare(b.code ?? ''))
    .map(i => ({ id: i.id, label: i.title || i.id }))
}

/**
 * 舊草稿相容：FAQ 區塊早期只存單一 groupId、甚至完全沒選分組，載入時轉成 groupIds，
 * 免得一發佈就校驗失敗或整塊不顯示。
 */
function repairFaqGroups() {
  const fallbackId = defaultFaqGroupId()
  if (!fallbackId) return
  for (const block of doc.value.blocks) {
    if (block.type !== 'faq') continue
    const legacy = String(block.config.groupId || '')
    if (!block.config.groupIds.length && legacy) block.config.groupIds = [legacy]
    if (!block.config.groupIds.length) block.config.groupIds = [fallbackId]
    delete block.config.groupId
  }
}

async function load() {
  try {
    const res = await $fetch<{ data: ModuleRow | null }>('/api/admin/modules/home')
    const row = res.data
    doc.value = { blocks: row ? extractBlocks(row.draft) : defaultDoc().blocks }
    repairFaqGroups()
    version.value = row?.version ?? 0
    publishedAt.value = row?.publishedAt ?? null
    updatedAt.value = row?.updatedAt ?? null
    snapshot.value = JSON.stringify(doc.value)
    selection.value = { kind: 'page' }
    resetHistory()
  } catch (err) {
    errorMessage.value = apiError(err, '載入首頁失敗')
  }
}

/** 送出前清理欄位空白，避免後台空白名稱寫進庫裡 */
function prepareDoc(): SectionDoc {
  return {
    blocks: doc.value.blocks.map(block => ({
      ...block,
      name: block.name.trim() || sectionTypeLabel(block.type),
      title: (block.title || '').trim(),
      subtitle: (block.subtitle || '').trim(),
      anchor: (block.anchor || '').trim()
    }))
  }
}

async function saveDraft(showMessage = true): Promise<boolean> {
  busy.value = true
  saving.value = true
  clearNotices()
  try {
    const payload = prepareDoc()
    const res = await $fetch<{ data: { version: number; updatedAt: string } }>('/api/admin/modules/home', {
      method: 'PATCH',
      body: { version: version.value, draft: payload }
    })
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
  // 一律先存草稿再發佈：發佈校驗讀的是伺服器端草稿，
  // 而載入時自動補上的設定（如 FAQ 預設分組）未必已經手動儲存
  const saved = await saveDraft(false)
  if (!saved) return
  busy.value = true
  clearNotices()
  try {
    const res = await $fetch<{
      data: { unchanged: boolean; invalidatedTags: string[]; warnings: FieldIssue[] }
    }>('/api/admin/modules/home/publish', { method: 'POST' })
    if (res.data.unchanged) {
      successMessage.value = '草稿與已發佈內容一致，無需重複發佈'
    } else {
      successMessage.value = '已發佈'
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
  window.open('/?preview=1', '_blank', 'noopener')
}

function onUndo() {
  undo()
}
function onRedo() {
  redo()
}

/** 在目前作用中區塊之後插入新區塊；沒有作用中區塊時加到最後 */
function insert(type: string) {
  const blocks = doc.value.blocks
  const at = activeIndex.value >= 0 ? activeIndex.value + 1 : blocks.length
  const section = newSection(type)
  blocks.splice(at, 0, section)
  setSelection({ kind: 'section', sectionId: section.id }, { scroll: true })
}

function moveBlock(id: string, delta: number) {
  const blocks = doc.value.blocks
  const i = blocks.findIndex(b => b.id === id)
  const target = i + delta
  if (i < 0 || target < 0 || target >= blocks.length) return
  const [row] = blocks.splice(i, 1)
  blocks.splice(target, 0, row!)
}

function duplicateBlock(id: string) {
  const blocks = doc.value.blocks
  const i = blocks.findIndex(b => b.id === id)
  const src = blocks[i]
  if (!src) return
  const copy = JSON.parse(JSON.stringify(src)) as Section
  copy.id = newSectionId(copy.type)
  copy.name = `${copy.name}（副本）`
  blocks.splice(i + 1, 0, copy)
  setSelection({ kind: 'section', sectionId: copy.id }, { scroll: true })
}

function removeBlock(id: string, skipConfirm = false) {
  const blocks = doc.value.blocks
  const i = blocks.findIndex(b => b.id === id)
  const block = blocks[i]
  if (!block) return
  if (!skipConfirm && !window.confirm(`刪除區塊「${block.name || sectionTypeLabel(block.type)}」？`)) return
  blocks.splice(i, 1)
  if (selectedSectionId.value === id) setSelection({ kind: 'page' })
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
  observeStage()
  // 先取引用選項（含 FAQ 分組），load() 才能為預設/舊草稿補上 FAQ 分組
  void (async () => {
    await loadRefs()
    await load()
  })()
})
</script>

<template>
  <EditorTopbar
    back-to="/admin"
    back-label="返回工作台"
    :status="status"
    :dirty="mode === 'sections' && dirty"
    :busy="mode === 'sections' && busy"
    :saving="mode === 'sections' && saving"
    :save-error="mode === 'sections' && saveError"
    front-path="/"
    :can-undo="mode === 'sections' && canUndo"
    :can-redo="mode === 'sections' && canRedo"
    :sidebar-collapsed="leftCollapsed"
    :show-delete="false"
    :hide-actions="mode === 'banners'"
    @toggle-sidebar="leftCollapsed = !leftCollapsed"
    @undo="onUndo"
    @redo="onRedo"
    @preview="preview"
    @save="saveDraft()"
    @publish="publish"
    @retract="retract"
  >
    <template #center>
      <div class="ed-mode-switch" role="tablist" aria-label="首頁編輯模式">
        <button
          type="button"
          role="tab"
          :aria-selected="mode === 'sections'"
          :class="{ 'is-active': mode === 'sections' }"
          @click="setMode('sections')"
        >
          頁面區塊
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="mode === 'banners'"
          :class="{ 'is-active': mode === 'banners' }"
          @click="setMode('banners')"
        >
          Banner 管理
        </button>
      </div>
    </template>
  </EditorTopbar>

  <template v-if="mode === 'sections'">
    <div class="ed-workspace">
      <!-- 左欄：區塊庫 + 大綱 -->
      <EditorLeftSidebar
        :groups="inserterGroups"
        :outline="outline"
        outline-title="頁面結構"
        :active-outline-id="selectedSectionId"
        :collapsed="leftCollapsed"
        @insert="insert"
        @jump="jumpTo"
      />

      <!-- 中欄：首頁頁面展示（iframe 呈現真實首頁，草稿即時推入） -->
      <div class="pb-main">
        <div class="pb-frame-bar">
          <span class="pb-frame-url">
            <UIcon name="i-lucide-eye" />
            <span>預覽：</span>
            <strong>旅遊360 首頁 /</strong>
            <em class="pb-frame-badge">草稿</em>
          </span>
          <div class="pb-frame-devices" role="group" aria-label="預覽裝置">
            <button
              type="button"
              :class="{ 'is-active': previewDevice === 'pc' }"
              @click="previewDevice = 'pc'"
            >
              <UIcon name="i-lucide-monitor" />
              <span>PC</span>
            </button>
            <button
              type="button"
              :class="{ 'is-active': previewDevice === 'h5' }"
              @click="previewDevice = 'h5'"
            >
              <UIcon name="i-lucide-smartphone" />
              <span>手機</span>
            </button>
          </div>
          <button class="ed-btn pb-frame-refresh" type="button" :disabled="previewLoading" @click="reloadPreview">
            <UIcon name="i-lucide-refresh-cw" :class="{ 'is-spinning': previewLoading }" />
            <span>重新載入</span>
          </button>
        </div>

        <div class="ed-canvas pb-canvas">
          <p v-if="dirty" class="pb-frame-note">
            <UIcon name="i-lucide-info" />
            <span>畫布已即時反映未儲存的修改；儲存草稿後才保存，發佈後前台才生效。</span>
          </p>

          <div ref="deviceRef" class="pb-stage">
            <div class="pb-stage-inner" :style="stageInnerStyle">
              <iframe
                :key="previewKey"
                ref="frameRef"
                class="pb-preview-frame"
                :style="frameStyle"
                :src="previewSrc"
                title="旅遊360 首頁預覽"
                @load="onFrameLoad"
              />
            </div>
            <div v-if="previewLoading" class="pb-preview-loading">
              <UIcon name="i-lucide-loader-circle" class="is-spinning" />
              <span>正在載入頁面預覽…</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 右欄：依選中類型切換的 Inspector -->
      <aside class="ed-right" aria-label="設定">
        <div class="ed-doc-tabs">
          <button
            class="ed-doc-tab"
            :class="{ 'is-active': selection.kind === 'page' }"
            type="button"
            @click="setSelection({ kind: 'page' })"
          >
            頁面設定
          </button>
          <button
            class="ed-doc-tab"
            :class="{ 'is-active': selection.kind !== 'page' }"
            type="button"
            :disabled="selection.kind === 'page'"
          >
            區塊設定
          </button>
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
          <div v-if="warningMessage" class="cms-alert cms-alert--info">提示：{{ warningMessage }}</div>
          <div v-if="successMessage" class="cms-alert cms-alert--ok">{{ successMessage }}</div>

          <!-- Banner：點選畫布上的輪播幻燈片後顯示 -->
          <template v-if="selection.kind === 'banner'">
            <div class="pb-block-bar">
              <span class="pb-block-bar-name">
                <UIcon name="i-lucide-gallery-horizontal-end" />
                <span class="pb-block-bar-text">Banner 幻燈片</span>
              </span>
              <div class="pb-block-bar-tools">
                <button
                  class="ed-tb-btn"
                  type="button"
                  aria-label="返回區塊設定"
                  title="返回區塊設定"
                  @click="backToSection"
                >
                  <UIcon name="i-lucide-arrow-left" />
                </button>
              </div>
            </div>
            <div class="pb-sub-panel">
              <BannerInspector
                :banner-id="selection.bannerId"
                @saved="onBannerChanged"
                @published="onBannerChanged"
                @cancel="backToSection"
              />
            </div>
          </template>

          <!-- 產品卡片：點選畫布上的產品卡後顯示 -->
          <template v-else-if="selection.kind === 'tour-item' && activeBlock">
            <TourItemInspector
              :section="activeBlock"
              :item-id="selection.itemId"
              :tours="activeTours"
              @back="backToSection"
              @replace="replaceTourItem"
              @restore-auto="restoreAutoTours(activeBlock)"
            />
          </template>

          <!-- 區塊設定 -->
          <template v-else-if="activeBlock">
            <div class="pb-block-bar">
              <span class="pb-block-bar-name">
                <UIcon :name="SECTION_ICONS[activeBlock.type] || 'i-lucide-square'" />
                <span class="pb-block-bar-text">{{ sectionTypeLabel(activeBlock.type) }}</span>
              </span>
              <div class="pb-block-bar-tools">
                <button
                  class="ed-tb-btn"
                  type="button"
                  aria-label="上移區塊"
                  :disabled="activeIndex <= 0"
                  @click="moveBlock(activeBlock.id, -1)"
                >
                  <UIcon name="i-lucide-arrow-up" />
                </button>
                <button
                  class="ed-tb-btn"
                  type="button"
                  aria-label="下移區塊"
                  :disabled="activeIndex >= doc.blocks.length - 1"
                  @click="moveBlock(activeBlock.id, 1)"
                >
                  <UIcon name="i-lucide-arrow-down" />
                </button>
                <button class="ed-tb-btn" type="button" aria-label="複製區塊" @click="duplicateBlock(activeBlock.id)">
                  <UIcon name="i-lucide-copy" />
                </button>
                <button
                  class="ed-tb-btn is-danger"
                  type="button"
                  aria-label="刪除區塊"
                  @click="removeBlock(activeBlock.id)"
                >
                  <UIcon name="i-lucide-trash-2" />
                </button>
              </div>
            </div>

            <div v-if="activeWarnings.length" class="pb-warns">
              <p v-for="(warn, i) in activeWarnings" :key="i">
                <UIcon name="i-lucide-triangle-alert" />
                <span>{{ warn.message }}</span>
              </p>
            </div>

            <details class="ed-accordion" open>
              <summary>區塊設定</summary>
              <div class="ed-accordion-body">
                <label class="cms-col">
                  <span class="cms-label">區塊名稱<span class="cms-optional">後台辨識</span></span>
                  <input
                    v-model="activeBlock.name"
                    class="cms-input"
                    type="text"
                    maxlength="40"
                    placeholder="區塊名稱"
                  />
                </label>
                <div class="cms-row">
                  <label class="cms-col">
                    <span class="cms-label">裝置</span>
                    <select v-model="activeBlock.device" class="cms-select">
                      <option v-for="d in SECTION_DEVICES" :key="d.value" :value="d.value">{{ d.label }}</option>
                    </select>
                  </label>
                  <label class="cms-col">
                    <span class="cms-label">狀態</span>
                    <span class="pb-check">
                      <input v-model="activeBlock.enabled" type="checkbox" />
                      <span>啟用</span>
                    </span>
                  </label>
                </div>
              </div>
            </details>

            <details class="ed-accordion" open>
              <summary>{{ activeBlock.type === 'banner' ? '輪播內容' : '內容設定' }}</summary>
              <div class="ed-accordion-body">
                <div v-if="activeBlock.type === 'banner'" class="pb-banner-box">
                  <UIcon name="i-lucide-gallery-horizontal-end" class="pb-banner-icon" />
                  <div class="pb-banner-text">
                    <strong>輪播 Banner</strong>
                    <span>點選畫布上的幻燈片可直接更換圖片與連結；也可到「Banner 管理」維護全部 Banner。</span>
                  </div>
                  <button class="ed-btn" type="button" @click="setMode('banners')">
                    <UIcon name="i-lucide-arrow-up-right" />
                    <span>前往 Banner 管理</span>
                  </button>
                </div>
                <BlockFields v-else :block="activeBlock" :refs="refs" />
              </div>
            </details>
          </template>

          <!-- 頁面設定 -->
          <template v-else>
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
                  <VersionHistory api-base="/api/admin/modules/home" :dirty="dirty" small @rolled-back="load" />
                  <SchedulePublish
                    api-base="/api/admin/modules/home"
                    :dirty="dirty"
                    small
                    :before-schedule="() => saveDraft(false)"
                  />
                </div>
              </div>
            </details>

            <details class="ed-accordion" open>
              <summary>頁面資訊</summary>
              <div class="ed-accordion-body">
                <div class="ed-meta-list">
                  <div class="ed-meta-row">
                    <span class="ed-meta-key">頁面路徑</span>
                    <span class="ed-meta-val">/</span>
                  </div>
                  <div class="ed-meta-row">
                    <span class="ed-meta-key">區塊總數</span>
                    <span class="ed-meta-val">{{ doc.blocks.length }}</span>
                  </div>
                  <div class="ed-meta-row">
                    <span class="ed-meta-key">啟用中</span>
                    <span class="ed-meta-val">{{ enabledBlocks }}</span>
                  </div>
                  <div class="ed-meta-row">
                    <span class="ed-meta-key">僅手機區塊</span>
                    <span class="ed-meta-val">{{ h5Blocks }}</span>
                  </div>
                </div>
              </div>
            </details>

            <details class="ed-accordion" open>
              <summary>Banner 管理</summary>
              <div class="ed-accordion-body">
                <p class="cms-hint">首頁輪播的圖片與連結在「Banner 管理」維護，與頁面區塊共用同一個首頁入口。</p>
                <button class="ed-btn" type="button" @click="setMode('banners')">
                  <UIcon name="i-lucide-gallery-horizontal-end" />
                  <span>打開 Banner 管理</span>
                </button>
              </div>
            </details>

            <details class="ed-accordion">
              <summary>使用提示</summary>
              <div class="ed-accordion-body">
                <p class="cms-hint">中欄為真實首頁的即時預覽：未儲存的修改也會即時反映在畫布上。</p>
                <p class="cms-hint">點選畫布上的區塊、產品卡或 Banner 幻燈片即可在右欄編輯；按住右上角 ⠿ 手柄可拖曳排序。</p>
                <p class="cms-hint">「僅手機」的區塊只在手機端渲染，可切換中欄右上角「手機」預覽。</p>
                <p class="cms-hint">保存只寫草稿，發佈後前台才生效；Banner 需另外在 Banner 管理發佈（首頁發佈不會發佈 Banner）。</p>
              </div>
            </details>
          </template>
        </div>
      </aside>
    </div>
  </template>

  <HomeBannerManager v-else :collapsed="leftCollapsed" />
</template>

<style scoped>
/* 中欄：固定工具列 + 可捲動的頁面展示 */
.pb-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.pb-frame-bar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 46px;
  padding: 0 14px;
  background: var(--cms-surface);
  border-bottom: 1px solid var(--cms-line);
}
.pb-frame-url {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  font-size: 12px;
  color: var(--cms-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pb-frame-url svg {
  font-size: 14px;
}
.pb-frame-url strong {
  font-weight: 600;
  color: var(--cms-ink-soft);
}
.pb-frame-badge {
  flex-shrink: 0;
  padding: 1px 7px;
  font-size: 11px;
  font-style: normal;
  font-weight: 600;
  color: var(--cms-brand-deep);
  background: var(--cms-line-soft);
  border-radius: 999px;
}
.pb-frame-devices {
  display: inline-flex;
  gap: 2px;
  margin-left: auto;
  padding: 3px;
  background: var(--cms-line-soft);
  border-radius: 9px;
}
.pb-frame-devices button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 10px;
  font-size: 12px;
  font-family: inherit;
  color: var(--cms-ink-soft);
  background: transparent;
  border: none;
  border-radius: 7px;
  cursor: pointer;
  transition: var(--cms-transition);
}
.pb-frame-devices button:hover {
  color: var(--cms-ink);
}
.pb-frame-devices button.is-active {
  color: var(--cms-brand-deep);
  background: #fff;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.08);
}
.pb-frame-devices button svg {
  font-size: 14px;
}
.pb-frame-refresh {
  height: 30px;
  padding: 0 12px;
  font-size: 12px;
}

/* 中欄畫布：等比縮放的頁面展示（像瀏覽器視窗，內層頁面自行捲動） */
.pb-canvas {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  overflow: hidden;
}
.pb-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  justify-content: center;
  overflow: hidden;
}
.pb-stage-inner {
  position: relative;
  flex-shrink: 0;
  height: 100%;
  overflow: hidden;
  border: 1px solid var(--cms-line);
  border-radius: 10px;
  background: #fff;
  box-shadow: var(--cms-shadow-sm);
}
.pb-preview-frame {
  display: block;
  border: 0;
  transform-origin: 0 0;
  background: #fff;
}
.pb-preview-loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 13px;
  color: var(--cms-muted);
  background: rgba(255, 255, 255, 0.78);
  border-radius: 10px;
}
.pb-preview-loading svg {
  font-size: 16px;
}

.pb-frame-note {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 8px 14px;
  font-size: 12px;
  line-height: 1.5;
  color: #b45309;
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 8px;
}
.pb-frame-note svg {
  flex-shrink: 0;
  font-size: 14px;
}

/* 右欄：區塊設定（標題列 .pb-block-bar 已移到 admin-editor.css 全域樣式，供子元件共用） */
.pb-check {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  font-size: 13px;
  color: var(--cms-ink-soft);
  cursor: pointer;
}

.pb-sub-panel {
  padding: 0 13px 16px;
}

.pb-warns {
  margin: 10px 13px 0;
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.6;
  color: #92400e;
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 8px;
}
.pb-warns p {
  display: flex;
  gap: 6px;
  margin: 0;
}
.pb-warns p + p {
  margin-top: 4px;
}
.pb-warns svg {
  flex-shrink: 0;
  margin-top: 2px;
  font-size: 13px;
}

.pb-banner-box {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.pb-banner-icon {
  flex-shrink: 0;
  font-size: 22px;
  color: var(--cms-brand);
}
.pb-banner-text {
  flex: 1;
  min-width: 120px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.pb-banner-text strong {
  font-size: 13px;
  color: var(--cms-ink);
}
.pb-banner-text span {
  font-size: 12px;
  line-height: 1.5;
  color: var(--cms-muted);
}
</style>
