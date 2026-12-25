<script setup lang="ts">
/**
 * 頁面編輯器（/admin/content/pages/[id]）：依模板分支渲染表單。
 * - about：品牌扉頁（首屏 / 公司介紹 / 里程碑 / 回顧展望 / 分行聯絡）
 * - legal：法務條款（標題 / 更新日期 / 受控富文本章節）
 * 保存只寫草稿，發佈才前台生效；撤回後前台回退內建文案；刪除為硬刪除。
 */
import type { AboutPageDoc, LegalPageDoc, PageDoc, PageTemplate } from '~~/shared/cms/pages'
import { createAboutDoc, createLegalDoc } from '~~/shared/cms/pages'

definePageMeta({ layout: 'admin' })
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

interface MediaItem {
  id: string
  url: string
  originalName: string | null
  alt: string | null
}

const route = useRoute()
const id = String(route.params.id)

const template = ref<PageTemplate>('about')
const about = ref<AboutPageDoc>(createAboutDoc('', ''))
const legal = ref<LegalPageDoc>(createLegalDoc('', ''))

const code = ref('')
const version = ref(0)
const status = ref('draft')
const publishedSlug = ref<string | null>(null)
const publishedAt = ref<string | null>(null)
const updatedAt = ref<string | null>(null)
const snapshot = ref('')
const loading = ref(true)
const notFound = ref(false)
const busy = ref(false)
const errorMessage = ref('')
const fieldIssues = ref<FieldIssue[]>([])
const successMessage = ref('')

const isAbout = computed(() => template.value === 'about')
const activeDoc = computed<PageDoc>(() => (isAbout.value ? about.value : legal.value))
const dirty = computed(() => JSON.stringify(activeDoc.value) !== snapshot.value)
const isPublished = computed(() => status.value === 'published')
const frontPath = computed(() => (publishedSlug.value ? `/${publishedSlug.value}` : null))

// ---------------------------------------------------------------------------
// 正規化：用骨架補齊草稿，避免舊資料缺欄位導致模板報錯
// ---------------------------------------------------------------------------

function normalizeAbout(raw: unknown, fallbackCode: string, fallbackSlug: string): AboutPageDoc {
  const base = createAboutDoc(fallbackCode, fallbackSlug)
  const doc = (raw ?? {}) as Partial<AboutPageDoc>
  const hero = (doc.hero ?? {}) as Partial<AboutPageDoc['hero']>
  const intro = (doc.intro ?? {}) as Partial<AboutPageDoc['intro']>
  const milestones = (doc.milestones ?? {}) as Partial<AboutPageDoc['milestones']>
  const journey = (doc.journey ?? {}) as Partial<AboutPageDoc['journey']>
  const cta = (doc.cta ?? {}) as Partial<AboutPageDoc['cta']>
  return {
    ...base,
    code: typeof doc.code === 'string' && doc.code ? doc.code : fallbackCode,
    slug: typeof doc.slug === 'string' && doc.slug ? doc.slug : fallbackSlug,
    title: doc.title ?? base.title,
    seo: { ...base.seo, ...(doc.seo ?? {}) },
    hero: {
      ...base.hero,
      ...hero,
      facts: Array.isArray(hero.facts) ? hero.facts : base.hero.facts,
      primary: { ...base.hero.primary, ...(hero.primary ?? {}) },
      secondary: { ...base.hero.secondary, ...(hero.secondary ?? {}) }
    },
    intro: {
      ...base.intro,
      ...intro,
      paragraphs: Array.isArray(intro.paragraphs) ? intro.paragraphs : base.intro.paragraphs,
      points: Array.isArray(intro.points) ? intro.points : base.intro.points
    },
    milestones: {
      ...base.milestones,
      ...milestones,
      items: Array.isArray(milestones.items) ? milestones.items : base.milestones.items
    },
    journey: {
      ...base.journey,
      ...journey,
      paragraphs: Array.isArray(journey.paragraphs) ? journey.paragraphs : base.journey.paragraphs
    },
    cta: {
      ...base.cta,
      ...cta,
      primary: { ...base.cta.primary, ...(cta.primary ?? {}) }
    }
  }
}

function normalizeLegal(raw: unknown, fallbackCode: string, fallbackSlug: string): LegalPageDoc {
  const base = createLegalDoc(fallbackCode, fallbackSlug)
  const doc = (raw ?? {}) as Partial<LegalPageDoc>
  const sections = Array.isArray(doc.sections)
    ? doc.sections.map(s => ({ heading: s?.heading ?? '', html: s?.html ?? '' }))
    : base.sections
  return {
    ...base,
    code: typeof doc.code === 'string' && doc.code ? doc.code : fallbackCode,
    slug: typeof doc.slug === 'string' && doc.slug ? doc.slug : fallbackSlug,
    title: doc.title ?? base.title,
    subtitle: doc.subtitle ?? base.subtitle,
    updateDate: doc.updateDate ?? base.updateDate,
    heroImage: doc.heroImage ?? base.heroImage,
    heroImageAlt: doc.heroImageAlt ?? base.heroImageAlt,
    seo: { ...base.seo, ...(doc.seo ?? {}) },
    sections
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

function applyRow(row: EntityRow) {
  const fallbackCode = row.code || ''
  const fallbackSlug = row.slug || fallbackCode
  const tpl: PageTemplate = row.template === 'legal' ? 'legal' : 'about'
  template.value = tpl
  if (tpl === 'about') {
    about.value = normalizeAbout(row.draft, fallbackCode, fallbackSlug)
  } else {
    legal.value = normalizeLegal(row.draft, fallbackCode, fallbackSlug)
  }
  code.value = fallbackCode
  version.value = row.version
  status.value = row.status
  publishedSlug.value = row.publishedSlug
  publishedAt.value = row.publishedAt
  updatedAt.value = row.updatedAt
  snapshot.value = JSON.stringify(tpl === 'about' ? about.value : legal.value)
}

async function load() {
  loading.value = true
  try {
    const res = await $fetch<{ data: EntityRow }>(`/api/admin/entities/pages/${id}`)
    applyRow(res.data)
  } catch (err) {
    const data = (err as { data?: { error?: { code?: string } } })?.data
    if (data?.error?.code === 'NOT_FOUND') notFound.value = true
    else errorMessage.value = apiError(err, '載入頁面失敗')
  } finally {
    loading.value = false
  }
}

async function saveDraft(showMessage = true): Promise<boolean> {
  busy.value = true
  clearNotices()
  try {
    const res = await $fetch<{ data: { version: number; updatedAt: string } }>(
      `/api/admin/entities/pages/${id}`,
      { method: 'PATCH', body: { version: version.value, draft: activeDoc.value } }
    )
    version.value = res.data.version
    updatedAt.value = res.data.updatedAt
    snapshot.value = JSON.stringify(activeDoc.value)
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
      data: { unchanged: boolean; invalidatedTags: string[]; warnings: FieldIssue[]; redirect: { from: string; to: string } | null }
    }>(`/api/admin/entities/pages/${id}/publish`, { method: 'POST' })
    if (res.data.unchanged) {
      successMessage.value = '草稿與已發佈內容一致，無需重複發佈'
    } else {
      let msg = `已發佈（失效緩存標籤：${res.data.invalidatedTags.join('、')}）`
      if (res.data.redirect) msg += `；已自動生成 301：${res.data.redirect.from} → ${res.data.redirect.to}`
      successMessage.value = msg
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
  if (!window.confirm('撤回後前台將改用內建文案，確定撤回？')) return
  busy.value = true
  clearNotices()
  try {
    await $fetch(`/api/admin/entities/pages/${id}/retract`, { method: 'POST' })
    successMessage.value = '已撤回（前台不再套用已發佈版本）'
    await load()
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
// 素材庫選擇
// ---------------------------------------------------------------------------

const mediaOpen = ref(false)
const mediaList = ref<MediaItem[]>([])
const mediaQ = ref('')
let mediaApply: ((url: string) => void) | null = null

async function loadMedia() {
  const res = await $fetch<{ data: { items: MediaItem[] } }>('/api/admin/media', {
    query: { q: mediaQ.value || undefined, pageSize: 48 }
  })
  mediaList.value = res.data.items
}
function openMedia(apply: (url: string) => void) {
  mediaApply = apply
  mediaOpen.value = true
  void loadMedia()
}
function pickMedia(item: MediaItem) {
  mediaApply?.(item.url)
  mediaOpen.value = false
}

/** 章節上移 / 下移（delta 為 -1 / 1） */
function moveSection(index: number, delta: number) {
  const list = legal.value.sections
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
        <h1 class="cms-page-title">{{ loading ? '載入中…' : (isAbout ? about.title || '品牌扉頁' : legal.title || '法務條款') }}</h1>
        <p class="cms-page-sub">
          代碼 <code>{{ code || '—' }}</code>　·　模板 {{ isAbout ? '品牌扉頁（about）' : '法務條款（legal）' }}
        </p>
      </div>
      <div class="status">
        <NuxtLink class="cms-btn cms-btn--sm" to="/admin/content/pages">返回列表</NuxtLink>
        <a v-if="frontPath" class="cms-btn cms-btn--sm" :href="frontPath" target="_blank" rel="noopener">查看前台</a>
        <a v-if="frontPath" class="cms-btn cms-btn--sm" :href="`${frontPath}?preview=1`" target="_blank" rel="noopener">預覽草稿</a>
      </div>
    </div>

    <div v-if="loading" class="cms-card cms-empty">載入中…</div>
    <div v-else-if="notFound" class="cms-card cms-empty">找不到此頁面，可能已被刪除。</div>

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

      <!-- ===================== about 模板 ===================== -->
      <template v-if="isAbout">
        <div class="cms-card">
          <h2 class="cms-card-title">基本資訊</h2>
          <div class="cms-row">
            <label class="cms-col cms-field">
              <span class="cms-label">頁面標題</span>
              <input v-model="about.title" class="cms-input" type="text" maxlength="80" />
            </label>
            <label class="cms-col cms-field">
              <span class="cms-label">對外 slug</span>
              <input v-model="about.slug" class="cms-input" type="text" maxlength="60" placeholder="about-us" />
              <span class="cms-hint">變更並發佈後會自動生成 301</span>
            </label>
          </div>
          <div class="cms-field">
            <span class="cms-label">SEO 標題</span>
            <input v-model="about.seo.title" class="cms-input" type="text" maxlength="120" />
          </div>
          <div class="cms-field">
            <span class="cms-label">SEO 描述</span>
            <textarea v-model="about.seo.description" class="cms-textarea" maxlength="300" />
          </div>
        </div>

        <div class="cms-card">
          <h2 class="cms-card-title">首屏</h2>
          <div class="cms-row">
            <label class="cms-col cms-field">
              <span class="cms-label">主標題</span>
              <input v-model="about.hero.title" class="cms-input" type="text" maxlength="80" />
            </label>
            <label class="cms-col cms-field">
              <span class="cms-label">圖片說明</span>
              <input v-model="about.hero.caption" class="cms-input" type="text" maxlength="80" />
            </label>
          </div>
          <div class="cms-field">
            <span class="cms-label">引導文案</span>
            <textarea v-model="about.hero.lead" class="cms-textarea" maxlength="300" />
          </div>
          <div class="cms-field">
            <span class="cms-label">圖片</span>
            <div class="img-row">
              <input v-model="about.hero.image" class="cms-input" type="text" />
              <button class="cms-btn cms-btn--sm" @click="openMedia(u => { about.hero.image = u })">從素材庫選擇</button>
            </div>
            <div v-if="about.hero.image" class="img-preview"><img :src="about.hero.image" alt="預覽" /></div>
          </div>
          <div class="cms-field">
            <span class="cms-label">圖片替代文字（alt）</span>
            <input v-model="about.hero.imageAlt" class="cms-input" type="text" maxlength="120" />
          </div>
          <div class="cms-field">
            <span class="cms-label">關鍵數字</span>
            <div v-for="(fact, i) in about.hero.facts" :key="i" class="cms-row inline-row">
              <input v-model="fact.value" class="cms-input" type="text" placeholder="數值，如 2020" />
              <input v-model="fact.label" class="cms-input" type="text" placeholder="說明，如 香港註冊成立" />
              <button class="cms-btn cms-btn--sm cms-btn--danger" @click="about.hero.facts.splice(i, 1)">刪除</button>
            </div>
            <button class="cms-btn cms-btn--sm" @click="about.hero.facts.push({ value: '', label: '' })">＋ 新增數字</button>
          </div>
          <div class="cms-row">
            <label class="cms-col cms-field">
              <span class="cms-label">主按鈕文案</span>
              <input v-model="about.hero.primary.label" class="cms-input" type="text" maxlength="40" />
            </label>
            <label class="cms-col cms-field">
              <span class="cms-label">主按鈕連結</span>
              <input v-model="about.hero.primary.to" class="cms-input" type="text" maxlength="120" />
            </label>
          </div>
          <div class="cms-row">
            <label class="cms-col cms-field">
              <span class="cms-label">次按鈕文案</span>
              <input v-model="about.hero.secondary.label" class="cms-input" type="text" maxlength="40" />
            </label>
            <label class="cms-col cms-field">
              <span class="cms-label">次按鈕連結</span>
              <input v-model="about.hero.secondary.to" class="cms-input" type="text" maxlength="120" />
            </label>
          </div>
        </div>

        <div class="cms-card">
          <h2 class="cms-card-title">公司介紹</h2>
          <div class="cms-field">
            <span class="cms-label">區塊標題</span>
            <input v-model="about.intro.heading" class="cms-input" type="text" maxlength="40" />
          </div>
          <div class="cms-field">
            <span class="cms-label">段落</span>
            <div v-for="(p, i) in about.intro.paragraphs" :key="i" class="list-item">
              <textarea v-model="about.intro.paragraphs[i]" class="cms-textarea" />
              <button class="cms-btn cms-btn--sm cms-btn--danger" @click="about.intro.paragraphs.splice(i, 1)">刪除</button>
            </div>
            <button class="cms-btn cms-btn--sm" @click="about.intro.paragraphs.push('')">＋ 新增段落</button>
          </div>
          <div class="cms-field">
            <span class="cms-label">重點條目</span>
            <div v-for="(p, i) in about.intro.points" :key="i" class="list-item">
              <input v-model="about.intro.points[i]" class="cms-input" type="text" />
              <button class="cms-btn cms-btn--sm cms-btn--danger" @click="about.intro.points.splice(i, 1)">刪除</button>
            </div>
            <button class="cms-btn cms-btn--sm" @click="about.intro.points.push('')">＋ 新增條目</button>
          </div>
          <div class="cms-row">
            <label class="cms-col cms-field">
              <span class="cms-label">圖片</span>
              <div class="img-row">
                <input v-model="about.intro.image" class="cms-input" type="text" />
                <button class="cms-btn cms-btn--sm" @click="openMedia(u => { about.intro.image = u })">素材庫</button>
              </div>
            </label>
            <label class="cms-col cms-field">
              <span class="cms-label">圖片說明</span>
              <input v-model="about.intro.caption" class="cms-input" type="text" maxlength="80" />
            </label>
          </div>
          <div class="cms-field">
            <span class="cms-label">圖片替代文字（alt）</span>
            <input v-model="about.intro.imageAlt" class="cms-input" type="text" maxlength="120" />
          </div>
        </div>

        <div class="cms-card">
          <h2 class="cms-card-title">發展里程碑</h2>
          <div class="cms-row">
            <label class="cms-col cms-field">
              <span class="cms-label">區塊標題</span>
              <input v-model="about.milestones.heading" class="cms-input" type="text" maxlength="40" />
            </label>
            <label class="cms-col cms-field">
              <span class="cms-label">引導文案</span>
              <input v-model="about.milestones.lead" class="cms-input" type="text" maxlength="120" />
            </label>
          </div>
          <div v-for="(item, i) in about.milestones.items" :key="i" class="row-card">
            <div class="cms-row">
              <label class="cms-col cms-field small">
                <span class="cms-label">標籤</span>
                <input v-model="item.tag" class="cms-input" type="text" maxlength="20" />
              </label>
              <label class="cms-col cms-field">
                <span class="cms-label">標題</span>
                <input v-model="item.title" class="cms-input" type="text" maxlength="40" />
              </label>
              <div class="cms-col end">
                <button class="cms-btn cms-btn--sm cms-btn--danger" @click="about.milestones.items.splice(i, 1)">刪除</button>
              </div>
            </div>
            <div class="cms-field">
              <span class="cms-label">描述</span>
              <textarea v-model="item.desc" class="cms-textarea" maxlength="200" />
            </div>
          </div>
          <button class="cms-btn cms-btn--sm" @click="about.milestones.items.push({ tag: '', title: '', desc: '' })">＋ 新增里程碑</button>
        </div>

        <div class="cms-card">
          <h2 class="cms-card-title">回顧及展望</h2>
          <div class="cms-row">
            <label class="cms-col cms-field">
              <span class="cms-label">標題</span>
              <input v-model="about.journey.title" class="cms-input" type="text" maxlength="40" />
            </label>
            <label class="cms-col cms-field">
              <span class="cms-label">英文副標</span>
              <input v-model="about.journey.titleEn" class="cms-input" type="text" maxlength="80" />
            </label>
          </div>
          <div class="cms-field">
            <span class="cms-label">段落</span>
            <div v-for="(p, i) in about.journey.paragraphs" :key="i" class="list-item">
              <textarea v-model="about.journey.paragraphs[i]" class="cms-textarea" />
              <button class="cms-btn cms-btn--sm cms-btn--danger" @click="about.journey.paragraphs.splice(i, 1)">刪除</button>
            </div>
            <button class="cms-btn cms-btn--sm" @click="about.journey.paragraphs.push('')">＋ 新增段落</button>
          </div>
          <div class="cms-row">
            <label class="cms-col cms-field">
              <span class="cms-label">合作洽談說明</span>
              <input v-model="about.journey.contactNote" class="cms-input" type="text" maxlength="200" />
            </label>
            <label class="cms-col cms-field">
              <span class="cms-label">聯絡電郵</span>
              <input v-model="about.journey.email" class="cms-input" type="email" maxlength="120" />
            </label>
          </div>
        </div>

        <div class="cms-card">
          <h2 class="cms-card-title">分行聯絡</h2>
          <div class="cms-field">
            <span class="cms-label">區塊標題</span>
            <input v-model="about.cta.heading" class="cms-input" type="text" maxlength="40" />
          </div>
          <div class="cms-field">
            <span class="cms-label">說明文案</span>
            <textarea v-model="about.cta.text" class="cms-textarea" maxlength="300" />
          </div>
          <div class="cms-row">
            <label class="cms-col cms-field">
              <span class="cms-label">按鈕文案</span>
              <input v-model="about.cta.primary.label" class="cms-input" type="text" maxlength="40" />
            </label>
            <label class="cms-col cms-field">
              <span class="cms-label">按鈕連結</span>
              <input v-model="about.cta.primary.to" class="cms-input" type="text" maxlength="120" />
            </label>
          </div>
          <div class="cms-row">
            <label class="cms-col cms-field">
              <span class="cms-label">熱線顯示文案</span>
              <input v-model="about.cta.hotlineLabel" class="cms-input" type="text" maxlength="40" />
            </label>
            <label class="cms-col cms-field">
              <span class="cms-label">熱線號碼（tel:）</span>
              <input v-model="about.cta.hotlineTel" class="cms-input" type="text" maxlength="30" />
            </label>
          </div>
          <div class="cms-row">
            <label class="cms-col cms-field">
              <span class="cms-label">WhatsApp 顯示文案</span>
              <input v-model="about.cta.whatsappLabel" class="cms-input" type="text" maxlength="40" />
            </label>
            <label class="cms-col cms-field">
              <span class="cms-label">WhatsApp 號碼</span>
              <input v-model="about.cta.whatsappNumber" class="cms-input" type="text" maxlength="30" placeholder="85267374688" />
            </label>
          </div>
          <div class="cms-field">
            <span class="cms-label">WhatsApp 預填問候語</span>
            <input v-model="about.cta.whatsappGreeting" class="cms-input" type="text" maxlength="80" />
          </div>
        </div>
      </template>

      <!-- ===================== legal 模板 ===================== -->
      <template v-else>
        <div class="cms-card">
          <h2 class="cms-card-title">基本資訊</h2>
          <div class="cms-row">
            <label class="cms-col cms-field">
              <span class="cms-label">頁面標題</span>
              <input v-model="legal.title" class="cms-input" type="text" maxlength="80" />
            </label>
            <label class="cms-col cms-field">
              <span class="cms-label">對外 slug</span>
              <input v-model="legal.slug" class="cms-input" type="text" maxlength="60" placeholder="privacy" />
              <span class="cms-hint">變更並發佈後會自動生成 301</span>
            </label>
          </div>
          <div class="cms-field">
            <span class="cms-label">副標題</span>
            <input v-model="legal.subtitle" class="cms-input" type="text" maxlength="120" />
          </div>
          <div class="cms-row">
            <label class="cms-col cms-field small">
              <span class="cms-label">最後更新日期</span>
              <input v-model="legal.updateDate" class="cms-input" type="date" />
              <span class="cms-hint">必填，前台顯示為「YYYY 年 M 月 D 日」</span>
            </label>
            <label class="cms-col cms-field">
              <span class="cms-label">圖片替代文字（alt）</span>
              <input v-model="legal.heroImageAlt" class="cms-input" type="text" maxlength="120" />
            </label>
          </div>
          <div class="cms-field">
            <span class="cms-label">首屏圖片</span>
            <div class="img-row">
              <input v-model="legal.heroImage" class="cms-input" type="text" />
              <button class="cms-btn cms-btn--sm" @click="openMedia(u => { legal.heroImage = u })">從素材庫選擇</button>
            </div>
            <div v-if="legal.heroImage" class="img-preview"><img :src="legal.heroImage" alt="預覽" /></div>
          </div>
          <div class="cms-field">
            <span class="cms-label">SEO 標題</span>
            <input v-model="legal.seo.title" class="cms-input" type="text" maxlength="120" />
          </div>
          <div class="cms-field">
            <span class="cms-label">SEO 描述</span>
            <textarea v-model="legal.seo.description" class="cms-textarea" maxlength="300" />
          </div>
        </div>

        <div class="cms-card">
          <h2 class="cms-card-title">條款章節</h2>
          <div v-for="(section, i) in legal.sections" :key="i" class="row-card">
            <div class="cms-row">
              <label class="cms-col cms-field">
                <span class="cms-label">章節標題</span>
                <input v-model="section.heading" class="cms-input" type="text" maxlength="80" placeholder="如 一、引言" />
              </label>
              <div class="cms-col end">
                <button class="cms-btn cms-btn--sm" :disabled="i === 0" @click="moveSection(i, -1)">上移</button>
                <button class="cms-btn cms-btn--sm" :disabled="i === legal.sections.length - 1" @click="moveSection(i, 1)">下移</button>
                <button class="cms-btn cms-btn--sm cms-btn--danger" @click="legal.sections.splice(i, 1)">刪除</button>
              </div>
            </div>
            <div class="cms-field">
              <span class="cms-label">正文（受控富文本）</span>
              <RichTextEditor v-model="section.html" placeholder="輸入條款正文…" />
              <span class="cms-hint">僅保留段落、標題、列表、強調與連結等結構標籤，儲存時自動清洗。</span>
            </div>
          </div>
          <button class="cms-btn cms-btn--sm" @click="legal.sections.push({ heading: '', html: '' })">＋ 新增章節</button>
        </div>
      </template>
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
  flex: 0 0 180px;
  min-width: 150px;
}

.cms-col.end {
  flex: 0 0 auto;
  min-width: 160px;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding-top: 22px;
}

.row-card {
  border: 1px solid #f3f4f6;
  border-radius: 6px;
  padding: 12px 12px 4px;
  margin-bottom: 12px;
  background: #fafafa;
}

.inline-row {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}

.list-item {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin-bottom: 8px;
}

.list-item .cms-textarea,
.list-item .cms-input {
  flex: 1;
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
