<script setup lang="ts">
/**
 * 目的地專題編輯器（全屏，/admin/content/destinations/[id]）—— 與攻略編輯器同一套 Gutenberg 三欄版面：
 * - 頂欄：返回列表 / 區塊面板開關 / 復原重做 / 儲存狀態 / 預覽 / 儲存草稿 / 發佈 / 更多
 * - 左欄：模組庫（可搜尋插入）與文件大綱
 * - 畫布：名稱 → slug → 導語段落 / 必去亮點 / 快速資訊 / 最佳季節 / 交通方式 / 常見問題
 *          / 景點圖集 / 關鍵詞 / 目的地標籤 / 手工補充團號 / 相關攻略
 * - 右欄：發佈狀態（含版本歷史、定時發佈）/ 基本資訊 / 圖片 / SEO 摘要
 *
 * 保存只寫草稿，發佈才前台生效；撤回後前台回退內建資料；刪除為硬刪除。
 * 樣式全部在 assets/styles/admin-editor.css（.ed-* 命名空間）。
 */
import {
  DESTINATION_CATEGORIES,
  destinationCategoryLabel,
  normalizeDestinationDoc,
  type DestinationDoc
} from '~~/shared/cms/destinations'

definePageMeta({ layout: 'editor' })
useHead({ title: '編輯目的地 | 旅遊360 CMS' })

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

const doc = ref<DestinationDoc>(normalizeDestinationDoc(null, ''))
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
const frontPath = computed(() => (publishedSlug.value ? `/destination/${publishedSlug.value}` : null))
const previewPath = computed(() => (doc.value.slug ? `/destination/${doc.value.slug}?preview=1` : null))

/** 復原 / 重做歷史棧（載入、儲存後以當前內容為起點重置） */
const { canUndo, canRedo, undo, redo, reset: resetHistory } = useDocHistory(doc)

/** 目前作用中的導語段落：'intro-0'，空字串表示沒有 */
const activeKey = ref('')
const activeOutlineId = ref('')
const leftCollapsed = ref(false)

const inserterGroups: InserterGroup[] = [
  {
    label: '內容模組',
    items: [
      { type: 'intro', label: '導語段落', icon: 'i-lucide-align-left' },
      { type: 'highlights', label: '必去亮點', icon: 'i-lucide-sparkles' },
      { type: 'facts', label: '快速資訊', icon: 'i-lucide-info' },
      { type: 'best-time', label: '最佳季節', icon: 'i-lucide-sun' },
      { type: 'transport', label: '交通方式', icon: 'i-lucide-bus' },
      { type: 'faq', label: '常見問題', icon: 'i-lucide-circle-help' }
    ]
  },
  {
    label: '旅遊與 T360 模組',
    items: [
      { type: 'gallery', label: '景點圖集', icon: 'i-lucide-images', brand: true },
      { type: 'keyword', label: '關鍵詞', icon: 'i-lucide-tags', brand: true },
      { type: 'tag', label: '目的地標籤', icon: 'i-lucide-tag', brand: true },
      { type: 'extra-tour', label: '補充團號', icon: 'i-lucide-ticket', brand: true },
      { type: 'guide', label: '相關攻略', icon: 'i-lucide-book-open', brand: true }
    ]
  }
]

const MODULE_SECTIONS: { id: string; label: string }[] = [
  { id: 'ed-dest-intro', label: '導語段落' },
  { id: 'ed-dest-highlights', label: '必去亮點' },
  { id: 'ed-dest-facts', label: '快速資訊' },
  { id: 'ed-dest-best-time', label: '最佳旅遊季節' },
  { id: 'ed-dest-transport', label: '交通方式' },
  { id: 'ed-dest-faqs', label: '常見問題' },
  { id: 'ed-dest-gallery', label: '景點圖集' },
  { id: 'ed-dest-keywords', label: '關鍵詞' },
  { id: 'ed-dest-tags', label: '目的地標籤' },
  { id: 'ed-dest-tours', label: '手工補充團號' },
  { id: 'ed-dest-guides', label: '相關旅遊攻略' }
]

const outline = computed<OutlineItem[]>(() =>
  MODULE_SECTIONS.map(section => ({ id: section.id, label: section.label, level: 2 }))
)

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
    const res = await $fetch<{ data: EntityRow }>(`/api/admin/entities/destinations/${id}`)
    const row = res.data
    doc.value = normalizeDestinationDoc(row.draft, row.slug || row.publishedSlug || '')
    publishedSlug.value = row.publishedSlug
    version.value = row.version
    status.value = row.status
    publishedAt.value = row.publishedAt
    updatedAt.value = row.updatedAt
    snapshot.value = JSON.stringify(doc.value)
    activeKey.value = ''
    resetHistory()
  } catch (err) {
    const data = (err as { data?: { error?: { code?: string } } })?.data
    if (data?.error?.code === 'NOT_FOUND') notFound.value = true
    else errorMessage.value = apiError(err, '載入目的地失敗')
  } finally {
    if (!silent) loading.value = false
  }
}

/** 送出前清理空項，避免後台空白列寫進庫裡 */
function prepareDoc(): DestinationDoc {
  const clean = (list: string[]) => list.map(v => v.trim()).filter(Boolean)
  return {
    ...doc.value,
    slug: doc.value.slug.trim(),
    name: doc.value.name.trim(),
    nameEn: doc.value.nameEn.trim(),
    keywords: clean(doc.value.keywords),
    intro: doc.value.intro.map(v => v.trim()).filter(Boolean),
    transport: doc.value.transport.map(v => v.trim()).filter(Boolean),
    guideIds: clean(doc.value.guideIds),
    extraTourIds: clean(doc.value.extraTourIds),
    destinationTags: clean(doc.value.destinationTags),
    gallery: clean(doc.value.gallery),
    facts: doc.value.facts.filter(f => f.label.trim() || f.value.trim()),
    highlights: doc.value.highlights.filter(h => h.title.trim() || h.desc.trim()),
    faqs: doc.value.faqs.filter(f => f.q.trim() || f.a.trim())
  }
}

async function saveDraft(showMessage = true): Promise<boolean> {
  busy.value = true
  saving.value = true
  clearNotices()
  try {
    const payload = prepareDoc()
    const res = await $fetch<{ data: { version: number; updatedAt: string } }>(
      `/api/admin/entities/destinations/${id}`,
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
    }>(`/api/admin/entities/destinations/${id}/publish`, { method: 'POST' })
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
  if (!window.confirm('撤回後前台將改用內建目的地資料，確定撤回？')) return
  busy.value = true
  clearNotices()
  try {
    await $fetch(`/api/admin/entities/destinations/${id}/retract`, { method: 'POST' })
    successMessage.value = '已撤回（前台不再套用已發佈版本）'
    await load(true)
  } catch (err) {
    errorMessage.value = apiError(err, '撤回失敗')
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (!window.confirm('確定刪除此目的地？此操作不可還原。')) return
  busy.value = true
  clearNotices()
  try {
    await $fetch(`/api/admin/entities/destinations/${id}`, { method: 'DELETE' })
    await navigateTo('/admin/content/destinations')
  } catch (err) {
    errorMessage.value = apiError(err, '刪除失敗')
    busy.value = false
  }
}

// ---------------------------------------------------------------------------
// 畫布：導語段落與模組插入
// ---------------------------------------------------------------------------

function onUndo() {
  undo()
  activeKey.value = ''
}
function onRedo() {
  redo()
  activeKey.value = ''
}

function addIntro() {
  doc.value.intro.push('')
  const i = doc.value.intro.length - 1
  activeKey.value = `intro-${i}`
  scrollToId(`ed-dest-intro-${i}`)
}
function moveIntro(i: number, delta: number) {
  const j = i + delta
  if (j < 0 || j >= doc.value.intro.length) return
  const [p] = doc.value.intro.splice(i, 1)
  doc.value.intro.splice(j, 0, p!)
  activeKey.value = `intro-${j}`
}
function removeIntro(i: number) {
  doc.value.intro.splice(i, 1)
  if (activeKey.value === `intro-${i}`) activeKey.value = ''
}

/**
 * 左側模組庫點擊：只捲動到對應模組的 H2 標題，不新增資料
 * （新增內容走各模組底部的「新增…」按鈕，避免使用者被帶到空白新列）
 */
function insert(type: string) {
  switch (type) {
    case 'intro':
      scrollToId('ed-dest-intro')
      return
    case 'highlights':
      scrollToId('ed-dest-highlights')
      return
    case 'facts':
      scrollToId('ed-dest-facts')
      return
    case 'best-time':
      scrollToId('ed-dest-best-time')
      return
    case 'transport':
      scrollToId('ed-dest-transport')
      return
    case 'faq':
      scrollToId('ed-dest-faqs')
      return
    case 'gallery':
      scrollToId('ed-dest-gallery')
      return
    case 'keyword':
      scrollToId('ed-dest-keywords')
      return
    case 'tag':
      scrollToId('ed-dest-tags')
      return
    case 'extra-tour':
      scrollToId('ed-dest-tours')
      return
    case 'guide':
      scrollToId('ed-dest-guides')
      return
  }
}

// ---------------------------------------------------------------------------
// 素材庫選擇（共用 EditorMediaPicker）
// ---------------------------------------------------------------------------

const mediaOpen = ref(false)
/** 編輯器內預覽彈窗（渲染當前草稿） */
const previewOpen = ref(false)
/** SEO 搜尋結果預覽的網址列（未填 slug 時顯示佔位） */
const serpUrl = computed(() => `t360.hk/destination/${doc.value.slug || '…'}`)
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
    back-to="/admin/content/destinations"
    back-label="返回目的地列表"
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
        <p class="ed-empty-hint">找不到此目的地，可能已被刪除。</p>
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
        <!-- 名稱與 slug -->
        <div class="ed-doc-head">
          <AutoTextarea
            v-model="doc.name"
            class="ed-title-input"
            placeholder="目的地名稱，如 廣州"
            maxlength="40"
          />
          <div class="ed-slug-row">
            <span>/destination/</span>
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

        <!-- 導語段落 -->
        <section id="ed-dest-intro" class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">導語段落</h2>
          </div>
          <EditorBlock
            v-for="(p, i) in doc.intro"
            :id="`ed-dest-intro-${i}`"
            :key="i"
            :active="activeKey === `intro-${i}`"
            @activate="activeKey = `intro-${i}`"
          >
            <template #toolbar>
              <EditorBlockToolbar
                label="導語段落"
                icon="i-lucide-align-left"
                :can-up="i > 0"
                :can-down="i < doc.intro.length - 1"
                :can-duplicate="false"
                @move-up="moveIntro(i, -1)"
                @move-down="moveIntro(i, 1)"
                @delete="removeIntro(i)"
              />
            </template>
            <AutoTextarea v-model="doc.intro[i]" class="ed-para" placeholder="用一兩段文字介紹這個目的地…" />
          </EditorBlock>
          <button class="ed-add-block" type="button" @click="addIntro">
            <UIcon name="i-lucide-plus" />
            <span>新增導語段落</span>
          </button>
        </section>

        <!-- 必去亮點 -->
        <section id="ed-dest-highlights" class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">必去亮點</h2>
          </div>
          <div v-if="doc.highlights.length" class="ed-repeater">
            <div v-for="(item, i) in doc.highlights" :key="i" class="ed-repeater-item">
              <div class="ed-repeater-head">
                <span class="ed-repeater-title">亮點 {{ i + 1 }}</span>
                <button
                  class="ed-tb-btn is-danger"
                  type="button"
                  aria-label="刪除亮點"
                  @click="doc.highlights.splice(i, 1)"
                >
                  <UIcon name="i-lucide-trash-2" />
                </button>
              </div>
              <div class="cms-field">
                <span class="cms-label">亮點標題</span>
                <input v-model="item.title" class="cms-input" type="text" maxlength="60" />
              </div>
              <div class="cms-field">
                <span class="cms-label">亮點描述</span>
                <textarea v-model="item.desc" class="cms-textarea" maxlength="300" />
              </div>
            </div>
          </div>
          <button class="ed-add-block" type="button" @click="doc.highlights.push({ title: '', desc: '' })">
            <UIcon name="i-lucide-plus" />
            <span>新增亮點</span>
          </button>
        </section>

        <!-- 快速資訊 -->
        <section id="ed-dest-facts" class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">快速資訊</h2>
          </div>
          <div v-for="(fact, i) in doc.facts" :key="i" class="ed-repeater-head">
            <div class="cms-col cms-col--sm">
              <input v-model="fact.label" class="cms-input" type="text" placeholder="標籤，如 位置" />
            </div>
            <div class="cms-col">
              <input v-model="fact.value" class="cms-input" type="text" placeholder="內容，如 廣東省省會" />
            </div>
            <button
              class="ed-tb-btn is-danger"
              type="button"
              aria-label="刪除快速資訊"
              @click="doc.facts.splice(i, 1)"
            >
              <UIcon name="i-lucide-x" />
            </button>
          </div>
          <button class="ed-add-block" type="button" @click="doc.facts.push({ label: '', value: '' })">
            <UIcon name="i-lucide-plus" />
            <span>新增快速資訊</span>
          </button>
        </section>

        <!-- 最佳旅遊季節 -->
        <section id="ed-dest-best-time" class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">最佳旅遊季節</h2>
          </div>
          <AutoTextarea
            v-model="doc.bestTime"
            class="ed-para"
            placeholder="如 春秋兩季氣候最舒適…"
            maxlength="400"
          />
        </section>

        <!-- 交通方式 -->
        <section id="ed-dest-transport" class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">交通方式</h2>
          </div>
          <div v-for="(item, i) in doc.transport" :key="i" class="ed-list-row">
            <input
              v-model="doc.transport[i]"
              class="ed-para ed-list-input"
              type="text"
              placeholder="如 高鐵：香港西九龍站 → 廣州南站約 47 分鐘"
            />
            <button
              class="ed-tb-btn is-danger"
              type="button"
              aria-label="刪除交通方式"
              @click="doc.transport.splice(i, 1)"
            >
              <UIcon name="i-lucide-x" />
            </button>
          </div>
          <button class="ed-add-block" type="button" @click="doc.transport.push('')">
            <UIcon name="i-lucide-plus" />
            <span>新增交通方式</span>
          </button>
        </section>

        <!-- 常見問題 -->
        <section id="ed-dest-faqs" class="ed-section">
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

        <!-- 景點圖集 -->
        <section id="ed-dest-gallery" class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">景點圖集</h2>
          </div>
          <div v-for="(image, i) in doc.gallery" :key="i" class="ed-repeater-head">
            <input v-model="doc.gallery[i]" class="cms-input" type="text" placeholder="/images/destinations/…" />
            <button class="cms-btn cms-btn--sm" type="button" @click="openMedia(u => { doc.gallery[i] = u })">
              素材庫
            </button>
            <button class="ed-tb-btn is-danger" type="button" aria-label="刪除圖集圖片" @click="doc.gallery.splice(i, 1)">
              <UIcon name="i-lucide-x" />
            </button>
          </div>
          <button class="ed-add-block" type="button" @click="doc.gallery.push('')">
            <UIcon name="i-lucide-plus" />
            <span>新增圖集圖片</span>
          </button>
        </section>

        <!-- 關鍵詞 -->
        <section id="ed-dest-keywords" class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">關鍵詞</h2>
          </div>
          <div v-for="(kw, i) in doc.keywords" :key="i" class="ed-list-row">
            <input v-model="doc.keywords[i]" class="ed-para ed-list-input" type="text" placeholder="搜尋關鍵詞" />
            <button class="ed-tb-btn is-danger" type="button" aria-label="刪除關鍵詞" @click="doc.keywords.splice(i, 1)">
              <UIcon name="i-lucide-x" />
            </button>
          </div>
          <button class="ed-add-block" type="button" @click="doc.keywords.push('')">
            <UIcon name="i-lucide-plus" />
            <span>新增關鍵詞</span>
          </button>
        </section>

        <!-- 目的地標籤 -->
        <section id="ed-dest-tags" class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">目的地標籤</h2>
          </div>
          <div v-for="(tag, i) in doc.destinationTags" :key="i" class="ed-repeater-head">
            <input v-model="doc.destinationTags[i]" class="cms-input" type="text" placeholder="如 guangzhou" />
            <button
              class="ed-tb-btn is-danger"
              type="button"
              aria-label="刪除標籤"
              @click="doc.destinationTags.splice(i, 1)"
            >
              <UIcon name="i-lucide-x" />
            </button>
          </div>
          <button class="ed-add-block" type="button" @click="doc.destinationTags.push('')">
            <UIcon name="i-lucide-plus" />
            <span>新增標籤</span>
          </button>
          <p class="cms-hint">填 taxonomies destination_tag 的 key（通常即 slug），用於自動關聯產品。</p>
        </section>

        <!-- 手工補充團號 -->
        <section id="ed-dest-tours" class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">手工補充團號</h2>
          </div>
          <div v-for="(code, i) in doc.extraTourIds" :key="i" class="ed-repeater-head">
            <input v-model="doc.extraTourIds[i]" class="cms-input" type="text" placeholder="如 CHY140" />
            <button class="ed-tb-btn is-danger" type="button" aria-label="刪除團號" @click="doc.extraTourIds.splice(i, 1)">
              <UIcon name="i-lucide-x" />
            </button>
          </div>
          <button class="ed-add-block" type="button" @click="doc.extraTourIds.push('')">
            <UIcon name="i-lucide-plus" />
            <span>新增團號</span>
          </button>
          <p class="cms-hint">排在自動匹配的產品之前。</p>
        </section>

        <!-- 相關旅遊攻略 -->
        <section id="ed-dest-guides" class="ed-section">
          <div class="ed-sec-head">
            <h2 class="ed-section-heading">相關旅遊攻略</h2>
          </div>
          <div v-for="(gid, i) in doc.guideIds" :key="i" class="ed-repeater-head">
            <input v-model="doc.guideIds[i]" class="cms-input" type="text" placeholder="如 korea-maple" />
            <button class="ed-tb-btn is-danger" type="button" aria-label="刪除攻略" @click="doc.guideIds.splice(i, 1)">
              <UIcon name="i-lucide-x" />
            </button>
          </div>
          <button class="ed-add-block" type="button" @click="doc.guideIds.push('')">
            <UIcon name="i-lucide-plus" />
            <span>新增攻略</span>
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
              <VersionHistory
                :api-base="`/api/admin/entities/destinations/${id}`"
                :dirty="dirty"
                small
                @rolled-back="load(true)"
              />
              <SchedulePublish
                :api-base="`/api/admin/entities/destinations/${id}`"
                :dirty="dirty"
                small
                :before-schedule="() => saveDraft(false)"
              />
            </div>
          </div>
        </details>

        <details class="ed-accordion" open>
          <summary>基本資訊</summary>
          <div class="ed-accordion-body">
            <div>
              <span class="cms-label">英文名稱</span>
              <input v-model="doc.nameEn" class="cms-input" type="text" maxlength="60" placeholder="如 Guangzhou" />
            </div>
            <div>
              <span class="cms-label">分類</span>
              <select v-model="doc.category" class="cms-select">
                <option v-for="c in DESTINATION_CATEGORIES" :key="c.value" :value="c.value">{{ c.label }}</option>
              </select>
            </div>
            <div>
              <span class="cms-label">一句話定位（卡片副標）</span>
              <AutoTextarea v-model="doc.tagline" class="cms-textarea" maxlength="120" />
              <span class="ed-count">{{ doc.tagline.length }} / 120</span>
            </div>
            <label class="ed-check">
              <input v-model="doc.featured" type="checkbox" />
              <span>首頁精選</span>
            </label>
          </div>
        </details>

        <details class="ed-accordion" open>
          <summary>圖片</summary>
          <div class="ed-accordion-body">
            <div>
              <span class="cms-label">列表卡片封面</span>
              <div v-if="doc.image" class="ed-cover" @click="openMedia(u => { doc.image = u })">
                <img :src="doc.image" alt="封面預覽" class="ed-cover-img" />
                <span class="ed-cover-edit">
                  <UIcon name="i-lucide-image-plus" />
                  <span>更換圖片</span>
                </span>
              </div>
              <button v-else class="ed-cover-empty" type="button" @click="openMedia(u => { doc.image = u })">
                <UIcon name="i-lucide-image" />
                <span>從素材庫選擇封面</span>
              </button>
              <div class="ed-cover-path">
                <input v-model="doc.image" class="cms-input" type="text" placeholder="/images/destinations/…" />
              </div>
            </div>
            <div>
              <span class="cms-label">詳情頁首圖（留空沿用封面）</span>
              <div v-if="doc.hero" class="ed-cover" @click="openMedia(u => { doc.hero = u })">
                <img :src="doc.hero" alt="首圖預覽" class="ed-cover-img" />
                <span class="ed-cover-edit">
                  <UIcon name="i-lucide-image-plus" />
                  <span>更換圖片</span>
                </span>
              </div>
              <button v-else class="ed-cover-empty" type="button" @click="openMedia(u => { doc.hero = u })">
                <UIcon name="i-lucide-image" />
                <span>沿用封面或從素材庫選擇</span>
              </button>
              <div class="ed-cover-path">
                <input v-model="doc.hero" class="cms-input" type="text" placeholder="留空則使用封面" />
              </div>
            </div>
          </div>
        </details>

        <details class="ed-accordion">
          <summary>SEO 摘要</summary>
          <div class="ed-accordion-body">
            <div>
              <span class="cms-label">SEO 摘要（meta description）</span>
              <AutoTextarea v-model="doc.summary" class="cms-textarea" maxlength="500" />
              <span class="ed-count">{{ doc.summary.length }} / 500</span>
            </div>
            <div>
              <span class="cms-label">搜尋結果預覽</span>
              <div class="ed-serp">
                <span class="ed-serp-url">{{ serpUrl }}</span>
                <span class="ed-serp-title">{{ doc.name || '（未填名稱）' }}旅行團</span>
                <span class="ed-serp-desc">
                  {{ doc.summary || doc.tagline || '（未填摘要，搜尋結果將顯示前台自動截取的內容）' }}
                </span>
              </div>
            </div>
            <p class="cms-hint">變更 slug 並發佈後，系統會自動生成 301 轉址。</p>
          </div>
        </details>
      </div>
    </aside>
  </div>

  <EditorMediaPicker v-model:open="mediaOpen" @select="onMediaSelect" />

  <!-- 編輯器內預覽（渲染當前草稿，所見即所存） -->
  <EditorPreviewModal v-model:open="previewOpen" title="目的地預覽 — T360.hk" :href="previewPath">
    <article>
      <img v-if="doc.image" :src="doc.image" alt="" class="ed-preview-cover" />
      <h2 class="ed-preview-title-main">{{ doc.name ? `${doc.name}旅行團` : '（未填名稱）' }}</h2>
      <p v-if="doc.tagline" class="ed-preview-lead">{{ doc.tagline }}</p>
      <p class="ed-preview-meta">
        {{ destinationCategoryLabel(doc.category) }}<span v-if="doc.nameEn"> · {{ doc.nameEn }}</span>
      </p>

      <template v-for="(p, i) in doc.intro" :key="`intro-${i}`">
        <p v-if="p.trim()" class="ed-preview-text">{{ p }}</p>
      </template>

      <template v-if="doc.highlights.length">
        <h3 class="ed-preview-heading">必去亮點</h3>
        <div v-for="(item, i) in doc.highlights" :key="`hl-${i}`" class="ed-preview-card">
          <p class="ed-preview-card-title">{{ item.title }}</p>
          <p class="ed-preview-text">{{ item.desc }}</p>
        </div>
      </template>

      <template v-if="doc.facts.length">
        <h3 class="ed-preview-heading">快速資訊</h3>
        <table class="ed-preview-table">
          <tbody>
            <tr v-for="(fact, i) in doc.facts" :key="`fact-${i}`">
              <th>{{ fact.label }}</th>
              <td>{{ fact.value }}</td>
            </tr>
          </tbody>
        </table>
      </template>

      <template v-if="doc.bestTime.trim()">
        <h3 class="ed-preview-heading">最佳旅遊季節</h3>
        <p class="ed-preview-text">{{ doc.bestTime }}</p>
      </template>

      <template v-if="doc.transport.length">
        <h3 class="ed-preview-heading">交通方式</h3>
        <ul class="ed-preview-list">
          <li v-for="(item, i) in doc.transport.filter(t => t.trim())" :key="`tr-${i}`">{{ item }}</li>
        </ul>
      </template>

      <template v-if="doc.faqs.length">
        <h3 class="ed-preview-heading">常見問題</h3>
        <div v-for="(item, i) in doc.faqs" :key="`faq-${i}`" class="ed-preview-card">
          <p class="ed-preview-card-title">{{ item.q }}</p>
          <p class="ed-preview-text">{{ item.a }}</p>
        </div>
      </template>

      <template v-if="doc.gallery.some(g => g.trim())">
        <h3 class="ed-preview-heading">景點圖集</h3>
        <div class="ed-preview-gallery">
          <img v-for="(image, i) in doc.gallery.filter(g => g.trim())" :key="`g-${i}`" :src="image" alt="" />
        </div>
      </template>
    </article>
  </EditorPreviewModal>
</template>