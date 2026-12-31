<script setup lang="ts">
/**
 * 旅行團詳情（/admin/tours/[code]）：五個頁簽（方案 §7.3）。
 *   1. 基本信息   —— 投影欄位與四組狀態，全部只讀
 *   2. 行程與價格 —— 門戶行程摘要 + 團期價格（只讀；缺價顯示「價格以確認時為準」）
 *   3. 門戶詳情   —— 來源 JSON 摘要（賣點 / 概覽 / 圖集…）
 *   4. 團期與成團 —— tour_departures，可切換未來 / 歷史
 *   5. 網站營銷   —— 唯一可寫表單：PATCH /api/admin/tours/:code/marketing
 * 只讀字段不接收；寫接口 zod 白名單，帶了同步字段直接 400。
 */
definePageMeta({ layout: 'admin' })

const route = useRoute()
const code = String(route.params.code)

useHead({ title: () => `${base.value?.tourCode || '行程'} | 旅遊360 CMS` })

interface TourBase {
  tourCode: string
  productNo: string | null
  name: string
  sourceName: string
  productType: string | null
  productNature: string | null
  productStatusCode: string | null
  auditStatusCode: string | null
  saleStatusCode: string | null
  operateStatusCode: string | null
  productStatusLabel: string | null
  auditStatusLabel: string | null
  saleStatusLabel: string | null
  operateStatusLabel: string | null
  categoryKey: string | null
  categoryName: string | null
  isVisible: boolean
  portalComplete: boolean
  source: string
  sourceUpdatedAt: string | null
  firstSeenAt: string | null
  syncedAt: string | null
  removedAt: string | null
}

interface ItineraryDay {
  day: number
  title: string
  route: string[]
  content: string
  hotel?: string
  note?: string
}

interface TourPortal {
  image?: string
  gallery?: string[]
  subtitle?: string
  tags?: string[]
  highlight?: string
  departure?: string
  duration?: string
  days?: number
  destination?: string
  meetingPoint?: string
  highlights?: string[]
  overview?: { image?: string; features?: { title?: string; text?: string }[] }
  itinerary?: ItineraryDay[]
  inclusions?: string[]
  exclusions?: string[]
  notes?: string[]
}

interface DepartureRow {
  id: number
  departDate: string
  currency: string | null
  adultCents: number | null
  childCents: number | null
  infantCents: number | null
  displayPriceCents: number | null
  displayPriceNote: string | null
  minPax: number | null
  bookedPax: number | null
  statusCode: string | null
  statusLabel: string | null
  sourceUpdatedAt: string | null
  syncedAt: string | null
}

interface TourTag {
  id: string
  type: string
  key: string
  name: string
}

interface Marketing {
  tourCode: string
  titleOverride: string
  subtitle: string
  isFeatured: boolean
  recommendWeight: number
  sort: number
  badge: string
  seoTitle: string
  seoDesc: string
  ogMediaId: string | null
  ogMediaUrl: string
  contentSource: Record<string, string>
  relatedGuideIds: string[]
  tagIds: string[]
  updatedAt: string | null
}

interface DetailResponse {
  base: TourBase
  portal: TourPortal
  tags: TourTag[]
  marketing: Marketing
  departures: DepartureRow[]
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

const TABS = [
  { key: 'base', label: '基本信息' },
  { key: 'price', label: '行程與價格' },
  { key: 'portal', label: '門戶詳情' },
  { key: 'departures', label: '團期與成團狀態' },
  { key: 'marketing', label: '網站營銷' }
] as const
type TabKey = (typeof TABS)[number]['key']

const activeTab = ref<TabKey>('base')

const base = ref<TourBase | null>(null)
const portal = ref<TourPortal>({})
const tags = ref<TourTag[]>([])
const departures = ref<DepartureRow[]>([])
const depScope = ref<'future' | 'history'>('future')

const loading = ref(true)
const notFound = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const fieldIssues = ref<FieldIssue[]>([])
const saving = ref(false)

const MISSING = '源數據未提供'

// 營銷表單
const form = reactive({
  titleOverride: '',
  subtitle: '',
  isFeatured: false,
  recommendWeight: 0,
  sort: 0,
  badge: '',
  seoTitle: '',
  seoDesc: '',
  ogMediaId: '' as string,
  ogMediaUrl: ''
})
const tagIds = ref<string[]>([])
const relatedGuideIds = ref<string[]>([])
const marketingUpdatedAt = ref<string | null>(null)

// 下拉資料
const tagOptions = ref<TourTag[]>([])
const guideOptions = ref<{ id: string; title: string }[]>([])
const guideFilter = ref('')

// 素材庫
const mediaOpen = ref(false)
const mediaMax = ref(false)
const mediaList = ref<MediaItem[]>([])
const mediaQ = ref('')
let mediaTimer: ReturnType<typeof setTimeout> | null = null

const filteredGuides = computed(() => {
  const kw = guideFilter.value.trim().toLowerCase()
  if (!kw) return guideOptions.value
  return guideOptions.value.filter(g => g.title.toLowerCase().includes(kw) || g.id.toLowerCase().includes(kw))
})

const serviceTagOptions = computed(() => tagOptions.value.filter(t => t.type === 'service_tag'))
const destinationTagOptions = computed(() => tagOptions.value.filter(t => t.type === 'destination_tag'))

function display(value: string | null | undefined): string {
  const s = (value ?? '').trim()
  return s || MISSING
}

function money(cents: number | null | undefined, currency = 'HKD'): string {
  if (cents === null || cents === undefined) return '—'
  const amount = Math.round(cents / 100)
  const symbol = currency === 'HKD' ? 'HK$' : `${currency} `
  return `${symbol}${amount.toLocaleString('zh-HK')}`
}

/** 團期展示價的最低价（用於行程與價格頁簽的參考價） */
const minDisplayPrice = computed(() => {
  const prices = departures.value
    .map(d => d.displayPriceCents)
    .filter((v): v is number => v !== null && v !== undefined)
  if (!prices.length) return null
  return Math.min(...prices)
})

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

function applyMarketing(m: Marketing) {
  form.titleOverride = m.titleOverride
  form.subtitle = m.subtitle
  form.isFeatured = m.isFeatured
  form.recommendWeight = m.recommendWeight
  form.sort = m.sort
  form.badge = m.badge
  form.seoTitle = m.seoTitle
  form.seoDesc = m.seoDesc
  form.ogMediaId = m.ogMediaId ?? ''
  form.ogMediaUrl = m.ogMediaUrl
  tagIds.value = [...m.tagIds]
  relatedGuideIds.value = [...m.relatedGuideIds]
  marketingUpdatedAt.value = m.updatedAt
}

async function load(scope: 'future' | 'history' = depScope.value) {
  loading.value = true
  try {
    const res = await $fetch<{ data: DetailResponse }>(`/api/admin/tours/${encodeURIComponent(code)}`, {
      query: { scope }
    })
    base.value = res.data.base
    portal.value = res.data.portal ?? {}
    tags.value = res.data.tags
    departures.value = res.data.departures
    applyMarketing(res.data.marketing)
  } catch (err) {
    const data = (err as { data?: { error?: { code?: string } } })?.data
    if (data?.error?.code === 'NOT_FOUND') notFound.value = true
    else errorMessage.value = apiError(err, '載入行程失敗')
  } finally {
    loading.value = false
  }
}

async function switchScope(scope: 'future' | 'history') {
  if (depScope.value === scope) return
  depScope.value = scope
  await load(scope)
}

async function loadOptions() {
  try {
    const [taxRes, guideRes] = await Promise.all([
      $fetch<{ data: { items: TourTag[] } }>('/api/admin/tours/taxonomies'),
      $fetch<{ data: { items: { id: string; title: string; status: string }[] } }>('/api/admin/entities/guides', {
        query: { status: 'published', pageSize: 100 }
      })
    ])
    tagOptions.value = taxRes.data.items.filter(t => t.type === 'service_tag' || t.type === 'destination_tag')
    guideOptions.value = guideRes.data.items.map(g => ({ id: g.id, title: g.title || g.id }))
  } catch {
    // 下拉載入失敗不阻斷詳情展示
  }
}

async function saveMarketing() {
  saving.value = true
  clearNotices()
  try {
    const res = await $fetch<{ data: Marketing }>(`/api/admin/tours/${encodeURIComponent(code)}/marketing`, {
      method: 'PATCH',
      body: {
        titleOverride: form.titleOverride,
        subtitle: form.subtitle,
        isFeatured: form.isFeatured,
        recommendWeight: form.recommendWeight,
        sort: form.sort,
        badge: form.badge,
        seoTitle: form.seoTitle,
        seoDesc: form.seoDesc,
        ogMediaId: form.ogMediaId || null,
        relatedGuideIds: relatedGuideIds.value,
        tagIds: tagIds.value
      }
    })
    applyMarketing(res.data)
    successMessage.value = '網站營銷已保存'
    if (base.value) {
      base.value.name = form.titleOverride.trim() || base.value.sourceName
    }
  } catch (err) {
    errorMessage.value = apiError(err, '保存失敗')
    fieldIssues.value = extractIssues(err)
  } finally {
    saving.value = false
  }
}

function toggleTag(id: string) {
  const i = tagIds.value.indexOf(id)
  if (i >= 0) tagIds.value.splice(i, 1)
  else tagIds.value.push(id)
}
function toggleGuide(id: string) {
  const i = relatedGuideIds.value.indexOf(id)
  if (i >= 0) relatedGuideIds.value.splice(i, 1)
  else relatedGuideIds.value.push(id)
}

async function loadMedia() {
  try {
    const res = await $fetch<{ data: { items: MediaItem[] } }>('/api/admin/media', {
      query: { q: mediaQ.value || undefined, pageSize: 48 }
    })
    mediaList.value = res.data.items
  } catch {
    mediaList.value = []
  }
}
/** 關鍵字即時篩選：輸入停頓後才請求，不再需要「搜尋」按鈕 */
function onMediaSearch() {
  if (mediaTimer) clearTimeout(mediaTimer)
  mediaTimer = setTimeout(() => { void loadMedia() }, 250)
}
function openMedia() {
  mediaMax.value = false
  mediaOpen.value = true
  void loadMedia()
}
function pickMedia(item: MediaItem) {
  form.ogMediaId = item.id
  form.ogMediaUrl = item.url
  mediaOpen.value = false
}
function clearOgMedia() {
  form.ogMediaId = ''
  form.ogMediaUrl = ''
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
  load()
  loadOptions()
})
onBeforeUnmount(() => {
  if (mediaTimer) clearTimeout(mediaTimer)
})
</script>

<template>
  <div class="cms-page">
    <div class="cms-page-head">
      <div>
        <h1 class="cms-page-title">{{ loading ? '載入中…' : (base?.name || code) }}</h1>
        <p class="cms-page-sub">
          {{ code }}<template v-if="base?.productNo">　·　{{ base.productNo }}</template>
        </p>
      </div>
      <div class="head-actions">
        <NuxtLink class="cms-btn cms-btn--sm" to="/admin/tours">返回列表</NuxtLink>
        <a class="cms-btn cms-btn--sm" :href="`/tour/${code}`" target="_blank" rel="noopener">查看前台</a>
      </div>
    </div>

    <div v-if="notFound" class="cms-empty">找不到該旅行團（可能已下架）。</div>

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

      <div class="cms-tabs">
        <button
          v-for="tab in TABS"
          :key="tab.key"
          class="cms-tab"
          :class="{ 'is-active': activeTab === tab.key }"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- 1. 基本信息 -->
      <div v-show="activeTab === 'base'" class="cms-card">
        <h2 class="cms-card-title">基本信息（只讀，來源：老系統投影）</h2>
        <dl class="kv">
          <div><dt>團號</dt><dd>{{ code }}</dd></div>
          <div><dt>產品編號</dt><dd>{{ display(base?.productNo) }}</dd></div>
          <div><dt>產品名稱（來源）</dt><dd>{{ display(base?.sourceName) }}</dd></div>
          <div><dt>網站標題</dt><dd>{{ base?.name !== base?.sourceName ? base?.name : '（沿用來源名稱）' }}</dd></div>
          <div><dt>產品類型（源）</dt><dd>{{ display(base?.productType) }}</dd></div>
          <div><dt>產品性質</dt><dd>{{ display(base?.productNature) }}</dd></div>
          <div>
            <dt>網站分類</dt>
            <dd>
              <template v-if="base?.categoryName">{{ base.categoryName }}</template>
              <span v-else-if="base?.categoryKey"><code>{{ base.categoryKey }}</code></span>
              <span v-else class="cms-badge cms-badge--muted">未映射</span>
            </dd>
          </div>
          <div><dt>產品狀態</dt><dd>{{ display(base?.productStatusLabel) }} <span v-if="base?.productStatusCode" class="raw">（{{ base.productStatusCode }}）</span></dd></div>
          <div><dt>審核狀態</dt><dd>{{ display(base?.auditStatusLabel) }} <span v-if="base?.auditStatusCode" class="raw">（{{ base.auditStatusCode }}）</span></dd></div>
          <div><dt>銷售狀態</dt><dd>{{ display(base?.saleStatusLabel) }} <span v-if="base?.saleStatusCode" class="raw">（{{ base.saleStatusCode }}）</span></dd></div>
          <div><dt>運營狀態</dt><dd>{{ display(base?.operateStatusLabel) }} <span v-if="base?.operateStatusCode" class="raw">（{{ base.operateStatusCode }}）</span></dd></div>
          <div>
            <dt>網站展示</dt>
            <dd>
              <span class="cms-badge" :class="base?.isVisible ? 'cms-badge--published' : 'cms-badge--muted'">
                {{ base?.isVisible ? '已上架' : '未上架' }}
              </span>
              <span class="cms-badge" :class="base?.portalComplete ? 'cms-badge--published' : 'cms-badge--draft'">
                {{ base?.portalComplete ? '門戶資料齊全' : '門戶資料缺失' }}
              </span>
            </dd>
          </div>
          <div><dt>來源更新時間</dt><dd>{{ fmtTime(base?.sourceUpdatedAt ?? null) }}</dd></div>
          <div><dt>首次發現</dt><dd>{{ fmtTime(base?.firstSeenAt ?? null) }}</dd></div>
          <div><dt>最近同步</dt><dd>{{ fmtTime(base?.syncedAt ?? null) }}</dd></div>
          <div><dt>下架時間</dt><dd>{{ base?.removedAt ? fmtTime(base.removedAt) : '未下架' }}</dd></div>
        </dl>
        <p class="cms-hint">
          以上欄位全部來自老系統同步，後台不可編輯；顯示「{{ MISSING }}」表示來源未提供該字段。要調整「網站標題」請到「網站營銷」頁簽設定覆蓋。
        </p>
      </div>

      <!-- 2. 行程與價格 -->
      <div v-show="activeTab === 'price'" class="cms-card">
        <h2 class="cms-card-title">行程與價格（只讀）</h2>
        <div class="price-summary">
          <div class="price-box">
            <span class="price-label">參考價（未出發團期最低展示價）</span>
            <strong v-if="minDisplayPrice !== null">{{ money(minDisplayPrice) }} 起</strong>
            <strong v-else class="price-tbd">價格以確認時為準</strong>
            <span class="cms-hint">實際價格、稅費與印花稅以老系統確認時為準；此處僅為投影參考，後台不可修改。</span>
          </div>
          <div class="price-box">
            <span class="price-label">行程天數 / 出發資訊</span>
            <strong>{{ portal.duration || (portal.days ? `${portal.days} 天` : MISSING) }}</strong>
            <span class="cms-hint">出發：{{ display(portal.departure) }}　集合：{{ display(portal.meetingPoint) }}</span>
          </div>
        </div>

        <h3 class="sub-title">每日行程</h3>
        <div v-if="!portal.itinerary?.length" class="cms-empty">來源未提供行程。</div>
        <ol v-else class="itinerary">
          <li v-for="day in portal.itinerary" :key="day.day">
            <div class="day-head">
              <span class="day-no">D{{ day.day }}</span>
              <span class="day-title">{{ day.title || '（未命名）' }}</span>
            </div>
            <div v-if="day.route?.length" class="day-route">{{ day.route.join(' → ') }}</div>
            <p v-if="day.content" class="day-text">{{ day.content }}</p>
            <p v-if="day.hotel" class="day-meta">住宿：{{ day.hotel }}</p>
            <p v-if="day.note" class="day-meta">提示：{{ day.note }}</p>
          </li>
        </ol>

        <div class="two-col">
          <div>
            <h3 class="sub-title">費用包含</h3>
            <ul v-if="portal.inclusions?.length" class="plain-list"><li v-for="(x, i) in portal.inclusions" :key="i">{{ x }}</li></ul>
            <p v-else class="cms-hint">{{ MISSING }}</p>
          </div>
          <div>
            <h3 class="sub-title">費用不含</h3>
            <ul v-if="portal.exclusions?.length" class="plain-list"><li v-for="(x, i) in portal.exclusions" :key="i">{{ x }}</li></ul>
            <p v-else class="cms-hint">{{ MISSING }}</p>
          </div>
        </div>
      </div>

      <!-- 3. 門戶詳情 -->
      <div v-show="activeTab === 'portal'" class="cms-card">
        <h2 class="cms-card-title">門戶詳情（只讀，來源 JSON 摘要）</h2>
        <dl class="kv">
          <div><dt>副標題</dt><dd>{{ display(portal.subtitle) }}</dd></div>
          <div><dt>目的地</dt><dd>{{ display(portal.destination) }}</dd></div>
          <div><dt>天數</dt><dd>{{ portal.days ? `${portal.days} 天` : display(null) }}</dd></div>
          <div><dt>標籤</dt><dd>{{ portal.tags?.length ? portal.tags.join('、') : MISSING }}</dd></div>
          <div><dt>集合地點</dt><dd>{{ display(portal.meetingPoint) }}</dd></div>
        </dl>

        <h3 class="sub-title">產品賣點</h3>
        <ul v-if="portal.highlights?.length" class="plain-list"><li v-for="(x, i) in portal.highlights" :key="i">{{ x }}</li></ul>
        <p v-else class="cms-hint">{{ MISSING }}</p>

        <h3 class="sub-title">概覽特性</h3>
        <ul v-if="portal.overview?.features?.length" class="plain-list">
          <li v-for="(f, i) in portal.overview.features" :key="i"><strong>{{ f.title }}</strong>：{{ f.text }}</li>
        </ul>
        <p v-else class="cms-hint">{{ MISSING }}</p>

        <h3 class="sub-title">注意事項</h3>
        <ul v-if="portal.notes?.length" class="plain-list"><li v-for="(x, i) in portal.notes" :key="i">{{ x }}</li></ul>
        <p v-else class="cms-hint">{{ MISSING }}</p>

        <h3 class="sub-title">圖集</h3>
        <div v-if="portal.gallery?.length" class="gallery">
          <img v-for="(g, i) in portal.gallery" :key="i" :src="g" :alt="`圖 ${i + 1}`" />
        </div>
        <p v-else class="cms-hint">{{ MISSING }}</p>
      </div>

      <!-- 4. 團期與成團狀態 -->
      <div v-show="activeTab === 'departures'" class="cms-card">
        <div class="cms-card-head">
          <h2 class="cms-card-title">團期與成團狀態（只讀）</h2>
          <div class="scope-toggle">
            <button class="cms-btn cms-btn--sm" :class="{ 'is-active': depScope === 'future' }" @click="switchScope('future')">未來團期</button>
            <button class="cms-btn cms-btn--sm" :class="{ 'is-active': depScope === 'history' }" @click="switchScope('history')">歷史團期</button>
          </div>
        </div>
        <div v-if="!departures.length" class="cms-empty">
          {{ depScope === 'future' ? '沒有未來團期。' : '沒有歷史團期。' }}
        </div>
        <div v-else class="table-wrap">
          <table class="cms-table">
            <thead>
              <tr>
                <th>出發日期</th>
                <th>幣別</th>
                <th>成人價</th>
                <th>兒童價</th>
                <th>嬰兒價</th>
                <th>展示價</th>
                <th>展示備註</th>
                <th>最低成團</th>
                <th>已報名</th>
                <th>成團狀態</th>
                <th>更新時間</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="d in departures" :key="d.id">
                <td>{{ d.departDate }}</td>
                <td>{{ display(d.currency) }}</td>
                <td>{{ money(d.adultCents, d.currency || 'HKD') }}</td>
                <td>{{ money(d.childCents, d.currency || 'HKD') }}</td>
                <td>{{ money(d.infantCents, d.currency || 'HKD') }}</td>
                <td>{{ money(d.displayPriceCents, d.currency || 'HKD') }}</td>
                <td>{{ display(d.displayPriceNote) }}</td>
                <td>{{ d.minPax ?? '—' }}</td>
                <td>{{ d.bookedPax ?? '—' }}</td>
                <td>
                  <span v-if="d.statusLabel">{{ d.statusLabel }}</span>
                  <span v-else class="cms-badge cms-badge--muted">未識別</span>
                </td>
                <td class="col-time">{{ fmtTime(d.sourceUpdatedAt ?? d.syncedAt) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="cms-hint">團期、價格與成團狀態一律由老系統同步，後台只讀。</p>
      </div>

      <!-- 5. 網站營銷 -->
      <div v-show="activeTab === 'marketing'" class="cms-card">
        <div class="cms-card-head">
          <h2 class="cms-card-title">網站營銷（可編輯）</h2>
          <span class="cms-hint">最近保存：{{ fmtTime(marketingUpdatedAt) }}</span>
        </div>

        <div class="cms-row">
          <label class="cms-col cms-field">
            <span class="cms-label">網站標題覆蓋</span>
            <input v-model="form.titleOverride" class="cms-input" type="text" maxlength="255" :placeholder="base?.sourceName || '留空則沿用來源名稱'" />
            <span class="cms-hint">留空時前台使用來源產品名稱</span>
          </label>
          <label class="cms-col cms-field">
            <span class="cms-label">副標題 / 推薦語</span>
            <input v-model="form.subtitle" class="cms-input" type="text" maxlength="255" placeholder="如 五星酒店 · 純玩無購物" />
          </label>
          <label class="cms-col cms-field">
            <span class="cms-label">營銷角標</span>
            <input v-model="form.badge" class="cms-input" type="text" maxlength="64" placeholder="如 熱賣、限時優惠" />
          </label>
        </div>

        <div class="cms-row">
          <label class="cms-col cms-field">
            <span class="cms-label">推薦權重</span>
            <input v-model.number="form.recommendWeight" class="cms-input" type="number" min="0" max="9999" />
            <span class="cms-hint">越大越靠前（僅影響網站推薦位）</span>
          </label>
          <label class="cms-col cms-field">
            <span class="cms-label">排序</span>
            <input v-model.number="form.sort" class="cms-input" type="number" min="0" max="9999" />
          </label>
          <div class="cms-col cms-field">
            <span class="cms-label">首頁推薦</span>
            <label class="cms-checkbox">
              <input v-model="form.isFeatured" type="checkbox" />
              設為首頁推薦
            </label>
          </div>
        </div>

        <div class="cms-row">
          <label class="cms-col cms-field">
            <span class="cms-label">SEO 標題</span>
            <input v-model="form.seoTitle" class="cms-input" type="text" maxlength="191" />
          </label>
          <label class="cms-col cms-field">
            <span class="cms-label">SEO 描述</span>
            <textarea v-model="form.seoDesc" class="cms-textarea" maxlength="500" />
          </label>
        </div>

        <div class="cms-field">
          <span class="cms-label">分享圖覆蓋（社交分享）</span>
          <div class="media-pick">
            <img v-if="form.ogMediaUrl" :src="form.ogMediaUrl" alt="分享圖" class="media-preview" />
            <div v-else class="media-empty">尚未設定</div>
            <div class="media-actions">
              <button class="cms-btn cms-btn--sm" @click="openMedia">從素材庫選擇</button>
              <button v-if="form.ogMediaId" class="cms-btn cms-btn--sm cms-btn--danger" @click="clearOgMedia">清除</button>
            </div>
          </div>
        </div>

        <div class="cms-field">
          <span class="cms-label">服務標籤</span>
          <div v-if="!serviceTagOptions.length" class="cms-hint">尚無服務標籤，請至「分類映射與標籤」新增。</div>
          <div v-else class="chips">
            <label v-for="t in serviceTagOptions" :key="t.id" class="chip" :class="{ 'is-on': tagIds.includes(t.id) }">
              <input type="checkbox" :checked="tagIds.includes(t.id)" @change="toggleTag(t.id)" />
              {{ t.name }}
            </label>
          </div>
        </div>

        <div class="cms-field">
          <span class="cms-label">目的地標籤</span>
          <div v-if="!destinationTagOptions.length" class="cms-hint">尚無目的地標籤。</div>
          <div v-else class="chips">
            <label v-for="t in destinationTagOptions" :key="t.id" class="chip" :class="{ 'is-on': tagIds.includes(t.id) }">
              <input type="checkbox" :checked="tagIds.includes(t.id)" @change="toggleTag(t.id)" />
              {{ t.name }}
            </label>
          </div>
        </div>

        <div class="cms-field">
          <span class="cms-label">關聯攻略</span>
          <input v-model="guideFilter" class="cms-input" type="text" placeholder="搜尋攻略標題" />
          <div v-if="!filteredGuides.length" class="cms-hint">沒有可關聯的已發佈攻略。</div>
          <div v-else class="chips chips--scroll">
            <label v-for="g in filteredGuides" :key="g.id" class="chip" :class="{ 'is-on': relatedGuideIds.includes(g.id) }">
              <input type="checkbox" :checked="relatedGuideIds.includes(g.id)" @change="toggleGuide(g.id)" />
              {{ g.title }}
            </label>
          </div>
        </div>

        <div class="form-actions">
          <button class="cms-btn cms-btn--primary" :disabled="saving" @click="saveMarketing">
            {{ saving ? '保存中…' : '保存網站營銷' }}
          </button>
          <span class="cms-hint">只保存網站側營銷字段；價格、團期、狀態不會被改動。</span>
        </div>
      </div>
    </template>

    <!-- 素材庫彈窗 -->
    <div v-if="mediaOpen" class="media-modal" @click.self="mediaOpen = false">
      <div class="media-box" :class="{ 'is-max': mediaMax }">
        <div class="media-head">
          <WindowLights
            can-maximize
            :maximized="mediaMax"
            @close="mediaOpen = false"
            @toggle-maximize="mediaMax = !mediaMax"
          />
          <h3>選擇分享圖</h3>
        </div>
        <div class="media-search">
          <UIcon name="i-lucide-search" class="media-search-icon" />
          <input
            v-model="mediaQ"
            class="cms-input"
            type="search"
            placeholder="搜尋素材"
            @input="onMediaSearch"
            @keydown.enter.prevent="loadMedia"
          />
        </div>
        <div class="media-body">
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
  </div>
</template>

<style scoped>
.head-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.cms-tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 14px;
  border-bottom: 1px solid var(--cms-line);
  flex-wrap: wrap;
}

.cms-tab {
  padding: 8px 14px;
  font-size: 13.5px;
  color: var(--cms-ink-soft);
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  cursor: pointer;
  transition: color 0.16s ease;
}

.cms-tab:hover {
  color: var(--cms-ink);
}

.cms-tab.is-active {
  color: var(--cms-brand-deep);
  font-weight: 600;
  border-bottom-color: var(--cms-brand);
}

.kv {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px 24px;
  margin: 0 0 14px;
}

.kv dt {
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 2px;
}

.kv dd {
  margin: 0;
  font-size: 13.5px;
  color: #111827;
  word-break: break-word;
}

.raw {
  font-size: 12px;
  color: #9ca3af;
}

.sub-title {
  margin: 18px 0 8px;
  font-size: 13.5px;
  font-weight: 600;
  color: #111827;
}

.plain-list {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.8;
  color: #374151;
}

.price-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
}

.price-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px;
  background: #f7f8fa;
  border: 1px solid var(--cms-line);
  border-radius: var(--cms-radius-sm);
}

.price-label {
  font-size: 12px;
  color: #6b7280;
}

.price-box strong {
  font-size: 18px;
  color: #111827;
}

.price-tbd {
  color: #b45309 !important;
  font-size: 15px !important;
}

.itinerary {
  margin: 0;
  padding-left: 20px;
  font-size: 13px;
}

.itinerary li {
  margin-bottom: 12px;
}

.day-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
}

.day-no {
  font-weight: 700;
  color: var(--cms-brand);
}

.day-title {
  font-weight: 600;
  color: #111827;
}

.day-route {
  margin: 2px 0 4px;
  font-size: 12px;
  color: #6b7280;
}

.day-text {
  margin: 2px 0;
  color: #374151;
  line-height: 1.7;
}

.day-meta {
  margin: 2px 0;
  font-size: 12px;
  color: #9ca3af;
}

.two-col {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
}

.gallery {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 10px;
}

.gallery img {
  width: 100%;
  height: 100px;
  object-fit: cover;
  border-radius: 6px;
  background: #f3f4f6;
}

.scope-toggle {
  display: flex;
  gap: 6px;
}

.scope-toggle .cms-btn.is-active {
  color: #fff;
  background: var(--cms-brand);
  border-color: var(--cms-brand);
}

.table-wrap {
  overflow-x: auto;
}

.col-time {
  white-space: nowrap;
  font-size: 12px;
  color: #6b7280;
}

.media-pick {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.media-preview {
  width: 120px;
  height: 80px;
  object-fit: cover;
  border-radius: 6px;
  border: 1px solid #e5e7eb;
}

.media-empty {
  width: 120px;
  height: 80px;
  display: grid;
  place-items: center;
  font-size: 12px;
  color: #9ca3af;
  background: #f9fafb;
  border: 1px dashed #d1d5db;
  border-radius: 6px;
}

.media-actions {
  display: flex;
  gap: 8px;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 6px;
}

.chips--scroll {
  max-height: 180px;
  overflow-y: auto;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  font-size: 12.5px;
  color: var(--cms-ink-soft);
  background: #fff;
  border: 1px solid var(--cms-line);
  border-radius: 999px;
  cursor: pointer;
  transition: border-color 0.16s ease, background-color 0.16s ease, color 0.16s ease;
}

.chip.is-on {
  color: var(--cms-brand-deep);
  background: var(--cms-brand-soft);
  border-color: #b7e6cd;
}

.form-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
}

.media-modal {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(15, 23, 42, 0.42);
  backdrop-filter: blur(3px);
}

.media-box {
  display: flex;
  flex-direction: column;
  width: min(880px, 92vw);
  max-height: 82vh;
  overflow: hidden;
  background: #fff;
  border: 1px solid var(--cms-line);
  border-radius: 14px;
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.24);
}

.media-box.is-max {
  width: min(1280px, 96vw);
  height: 92vh;
  max-height: 92vh;
}

.media-head {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 16px;
  background: #f7f8fa;
  border-bottom: 1px solid var(--cms-line);
}

.media-head h3 {
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--cms-ink);
}

.media-search {
  position: relative;
  flex-shrink: 0;
  padding: 12px 18px;
  border-bottom: 1px solid var(--cms-line-soft);
}

.media-search-icon {
  position: absolute;
  top: 50%;
  left: 28px;
  transform: translateY(-50%);
  font-size: 15px;
  color: #9ca3af;
  pointer-events: none;
}

.media-search .cms-input {
  padding-left: 32px;
}

.media-search .cms-input::-webkit-search-cancel-button {
  display: none;
}

.media-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px 18px;
}

.media-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 10px;
}

.media-cell {
  border: 1px solid var(--cms-line);
  border-radius: var(--cms-radius-sm);
  padding: 6px;
  background: #fff;
  cursor: pointer;
  text-align: center;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}

.media-cell:hover {
  border-color: var(--cms-brand);
  background: #f7fdfa;
}

.media-cell img {
  width: 100%;
  height: 90px;
  object-fit: cover;
  border-radius: 6px;
}

.media-name {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  color: var(--cms-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

code {
  padding: 2px 6px;
  font-size: 12px;
  background: #f3f4f6;
  border-radius: 4px;
}
</style>
