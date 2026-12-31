<template>
  <div class="category-page">
    <!-- 搜尋欄：三段式 + 深色提交按鈕（沿用首頁搜尋欄位） -->
    <div class="container">
      <!-- 麵包屑 -->
      <UBreadcrumb :items="breadcrumbItems" class="crumbs" />

      <form class="search-bar" role="search" @submit.prevent="applySearch">
        <label class="search-seg search-seg--keyword">
          <UIcon name="i-lucide-map-pin" class="search-seg__icon" />
          <input
            v-model="keyword"
            type="search"
            class="search-seg__control"
            placeholder="目的地 / 行程 / 團號"
            aria-label="搜尋目的地、行程或團號"
          >
        </label>

        <div class="search-seg">
          <UIcon name="i-lucide-calendar-days" class="search-seg__icon" />
          <UPopover v-model:open="dateOpen">
            <button
              type="button"
              class="search-seg__control date-trigger"
              :class="{ 'is-placeholder': !departureDate }"
            >
              {{ dateLabel }}
            </button>
            <template #content>
              <UCalendar v-model="departureDate" :min-value="todayDate" class="p-2" />
            </template>
          </UPopover>
        </div>

        <div class="search-seg">
          <UIcon name="i-lucide-layers" class="search-seg__icon" />
          <select v-model="searchCategory" class="search-seg__control search-select" aria-label="產品分類">
            <option v-for="tab in CATEGORY_TABS" :key="tab.value" :value="tab.value">{{ tab.label }}</option>
          </select>
          <UIcon name="i-lucide-chevron-down" class="search-seg__caret" />
        </div>

        <button type="submit" class="search-submit">
          <UIcon name="i-lucide-search" /> 搜尋
        </button>
      </form>
    </div>

    <!-- 主體：左側篩選側欄 + 右側產品列表 -->
    <div class="container category-body">
      <!-- 行動端：篩選面板遮罩，點擊關閉 -->
      <div
        v-show="mobileFiltersOpen"
        class="filter-overlay"
        aria-hidden="true"
        @click="mobileFiltersOpen = false"
      />

      <aside class="filter-sidebar" :class="{ 'is-open': mobileFiltersOpen }" aria-label="產品篩選">
        <div class="filter-head">
          <span class="filter-head__title">篩選</span>
          <div class="filter-head__actions">
            <button type="button" class="filter-reset" @click="resetAll">重置全部</button>
            <button
              type="button"
              class="filter-head__close"
              aria-label="關閉篩選"
              @click="mobileFiltersOpen = false"
            >
              <UIcon name="i-lucide-x" />
            </button>
          </div>
        </div>

        <!-- 目的地 -->
        <section class="filter-group">
          <button
            type="button"
            class="filter-group__head"
            :aria-expanded="openGroups.destination"
            @click="openGroups.destination = !openGroups.destination"
          >
            <span>目的地</span>
            <UIcon name="i-lucide-chevron-up" class="filter-group__icon" :class="{ 'is-collapsed': !openGroups.destination }" />
          </button>
          <div v-show="openGroups.destination" class="filter-group__body filter-scroll">
            <label v-for="dest in destinationOptions" :key="dest" class="check-row">
              <input v-model="selectedDestinations" type="checkbox" :value="dest" class="check-input">
              <span class="check-box"><UIcon name="i-lucide-check" /></span>
              <span class="check-label">{{ dest }}</span>
            </label>
          </div>
        </section>

        <!-- 分類 -->
        <section class="filter-group">
          <button
            type="button"
            class="filter-group__head"
            :aria-expanded="openGroups.category"
            @click="openGroups.category = !openGroups.category"
          >
            <span>分類</span>
            <UIcon name="i-lucide-chevron-up" class="filter-group__icon" :class="{ 'is-collapsed': !openGroups.category }" />
          </button>
          <div v-show="openGroups.category" class="filter-group__body">
            <label v-for="option in CATEGORY_OPTIONS" :key="option.value" class="check-row">
              <input v-model="selectedCategories" type="checkbox" :value="option.value" class="check-input">
              <span class="check-box"><UIcon name="i-lucide-check" /></span>
              <span class="check-label">{{ option.label }}</span>
            </label>
          </div>
        </section>

        <!-- 價格 -->
        <section class="filter-group">
          <button
            type="button"
            class="filter-group__head"
            :aria-expanded="openGroups.price"
            @click="openGroups.price = !openGroups.price"
          >
            <span>價格</span>
            <UIcon name="i-lucide-chevron-up" class="filter-group__icon" :class="{ 'is-collapsed': !openGroups.price }" />
          </button>
          <div v-show="openGroups.price" class="filter-group__body">
            <div class="price-inputs">
              <label class="price-box">
                <span>由</span>
                <span class="price-box__field">
                  HK$<input
                    type="number"
                    :value="priceRange[0]"
                    :min="PRICE_BOUNDS.min"
                    :max="PRICE_BOUNDS.max"
                    step="50"
                    aria-label="最低價格"
                    @change="onPriceInput('min', $event)"
                  >
                </span>
              </label>
              <span class="price-sep">—</span>
              <label class="price-box">
                <span>至</span>
                <span class="price-box__field">
                  HK$<input
                    type="number"
                    :value="priceRange[1]"
                    :min="PRICE_BOUNDS.min"
                    :max="PRICE_BOUNDS.max"
                    step="50"
                    aria-label="最高價格"
                    @change="onPriceInput('max', $event)"
                  >
                </span>
              </label>
            </div>

            <div class="range-slider">
              <div class="range-track">
                <div class="range-fill" :style="rangeFillStyle" />
              </div>
              <input
                type="range"
                class="range-input range-input--min"
                :min="PRICE_BOUNDS.min"
                :max="PRICE_BOUNDS.max"
                step="50"
                :value="priceRange[0]"
                aria-label="最低價格滑桿"
                @input="onSliderInput('min', $event)"
                @pointerdown="activeThumb = 'min'"
                @focus="activeThumb = 'min'"
                @blur="activeThumb = null"
              >
              <input
                type="range"
                class="range-input range-input--max"
                :min="PRICE_BOUNDS.min"
                :max="PRICE_BOUNDS.max"
                step="50"
                :value="priceRange[1]"
                aria-label="最高價格滑桿"
                @input="onSliderInput('max', $event)"
                @pointerdown="activeThumb = 'max'"
                @focus="activeThumb = 'max'"
                @blur="activeThumb = null"
              >
              <div v-if="activeThumb" class="range-tooltip" :style="rangeTooltipStyle">
                HK${{ priceRange[activeThumb === 'min' ? 0 : 1].toLocaleString() }}
              </div>
            </div>
          </div>
        </section>

        <!-- 時長 -->
        <section class="filter-group">
          <button
            type="button"
            class="filter-group__head"
            :aria-expanded="openGroups.duration"
            @click="openGroups.duration = !openGroups.duration"
          >
            <span>時長</span>
            <UIcon name="i-lucide-chevron-up" class="filter-group__icon" :class="{ 'is-collapsed': !openGroups.duration }" />
          </button>
          <div v-show="openGroups.duration" class="filter-group__body">
            <label v-for="option in DURATION_OPTIONS" :key="option.value" class="check-row">
              <input v-model="selectedDurations" type="checkbox" :value="option.value" class="check-input">
              <span class="check-box"><UIcon name="i-lucide-check" /></span>
              <span class="check-label">{{ option.label }}</span>
            </label>
          </div>
        </section>

        <!-- 包含服務 -->
        <section class="filter-group">
          <button
            type="button"
            class="filter-group__head"
            :aria-expanded="openGroups.services"
            @click="openGroups.services = !openGroups.services"
          >
            <span>包含服務</span>
            <UIcon name="i-lucide-chevron-up" class="filter-group__icon" :class="{ 'is-collapsed': !openGroups.services }" />
          </button>
          <div v-show="openGroups.services" class="filter-group__body">
            <label v-for="service in SERVICE_OPTIONS" :key="service" class="check-row">
              <input v-model="selectedServices" type="checkbox" :value="service" class="check-input">
              <span class="check-box"><UIcon name="i-lucide-check" /></span>
              <span class="check-label">{{ service }}</span>
            </label>
          </div>
        </section>

        <!-- 行動端：套用條件並關閉面板 -->
        <div class="filter-foot">
          <button type="button" class="filter-apply" @click="mobileFiltersOpen = false">
            查看 {{ filteredTours.length }} 個行程
          </button>
        </div>
      </aside>

      <section class="results" aria-label="產品列表">
        <!-- A7：來源過期時不輸出價格與成團狀態，改以中性文案提示 -->
        <div v-if="stale" class="stale-notice" role="status">
          <UIcon name="i-lucide-info" class="stale-notice__icon" />
          <span>產品價格及成團狀態暫未能確認，請向門店查詢，價格以確認時為準。</span>
        </div>

        <!-- 結果工具欄 -->
        <div class="results-toolbar">
          <button type="button" class="filter-trigger" @click="mobileFiltersOpen = true">
            <UIcon name="i-lucide-funnel" />
            篩選
          </button>
          <p class="results-count">共 <strong>{{ filteredTours.length }}</strong> 個行程可用</p>
          <label class="sort-control">
            <span class="sort-control__label">排序方式</span>
            <select v-model="sortBy" class="sort-select" aria-label="排序方式">
              <option v-for="opt in SORT_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
            <UIcon name="i-lucide-chevron-down" class="sort-control__caret" />
          </label>
        </div>

        <!-- 價格免責聲明（CMS global.priceDisclaimer，未填時用預設文案） -->
        <p v-if="priceDisclaimer" class="price-disclaimer">{{ priceDisclaimer }}</p>

        <!-- 三列卡片網格（每頁 3 x 3） -->
        <div v-if="filteredTours.length" class="product-grid">
          <NuxtLink
            v-for="tour in pagedTours"
            :key="tour.id"
            :id="`tour-${tour.id}`"
            :to="`/tour/${tour.id}`"
            class="product-card"
            :class="{ 'is-highlighted': tour.id === highlightedTourId }"
          >
            <div class="card-cover">
              <NuxtImg
                :src="tour.imageUrl"
                :alt="tour.title"
                width="400"
                height="300"
                sizes="xs:100vw sm:50vw lg:33vw"
                loading="lazy"
              ></NuxtImg>
            </div>

            <div class="card-body">
              <h3 class="card-title">{{ tour.title }}</h3>
              <p class="card-meta">{{ tour.destination || tour.categoryName }} · {{ tour.days }}天 · {{ tour.tourCode }}</p>
              <p class="card-rating">
                <UIcon name="i-lucide-star" class="card-rating__star" />
                <span>{{ tour.rating.toFixed(1) }}</span>
              </p>
              <div class="card-foot">
                <p class="card-price">
                  <template v-if="tour.price != null">
                    <strong>HK${{ tour.price.toLocaleString() }}</strong>
                    <span>/位</span>
                  </template>
                  <span v-else class="card-price__ask">請向門店查詢</span>
                </p>
                <span v-if="tour.points != null" class="card-points">+{{ tour.points }} 積分</span>
              </div>
            </div>
          </NuxtLink>
        </div>

        <!-- 空狀態 -->
        <div v-else class="empty-state">
          <p class="empty-state__title">找不到符合條件的行程</p>
          <p class="empty-state__hint">試試調整篩選條件，或搜尋其他目的地</p>
          <button type="button" class="empty-state__btn" @click="resetAll">清除所有篩選</button>
        </div>

        <!-- 分頁 -->
        <div v-if="totalPages > 1" class="pagination-wrap">
          <UPagination
            v-model:page="currentPage"
            :total="filteredTours.length"
            :items-per-page="PAGE_SIZE"
            :sibling-count="1"
          />
        </div>
      </section>
    </div>

    <!-- 常見問題 -->
    <section class="faq-section" aria-label="常見問題">
      <div class="container">
        <h2 class="faq-section__title">常見問題</h2>
        <UAccordion
          :items="faqItems"
          :ui="{
            root: 'faq-accordion',
            item: 'faq-item',
            trigger: 'faq-trigger',
            label: 'faq-label',
            body: 'faq-body'
          }"
        />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { today, getLocalTimeZone, type CalendarDate } from '@internationalized/date'
import type { AccordionItem, BreadcrumbItem } from '@nuxt/ui'
import type { CatalogCategory } from '~/data/tours'
import type { CmsTourCard } from '~/composables/useCmsTours'

const CATEGORY_TABS: { value: CatalogCategory | 'all', label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'guangdong', label: '廣東短線' },
  { value: 'china-long', label: '中國長線' },
  { value: 'asia', label: '亞洲系列' }
]

const CATEGORY_OPTIONS: { value: CatalogCategory, label: string }[] = [
  { value: 'guangdong', label: '廣東短線' },
  { value: 'china-long', label: '中國長線' },
  { value: 'asia', label: '亞洲系列' }
]

const DURATION_OPTIONS = [
  { value: '2', label: '2天' },
  { value: '3', label: '3天' },
  { value: '4-5', label: '4–5天' },
  { value: '6-7', label: '6–7天' },
  { value: '8+', label: '8天或以上' }
] as const

const SERVICE_OPTIONS = ['溫泉', '純玩', '美食', '高鐵', '直航', '五星酒店', '自然風光'] as const

const SORT_OPTIONS = [
  { value: 'default', label: '推薦排序' },
  { value: 'price-asc', label: '價格：低至高' },
  { value: 'price-desc', label: '價格：高至低' },
  { value: 'rating', label: '評分最高' },
  { value: 'days-asc', label: '天數：少至多' }
] as const

type SortValue = (typeof SORT_OPTIONS)[number]['value']

const PRICE_BOUNDS = { min: 0, max: 6000 }

// ===== 路由查詢初始化：/category?cat=... 或 /category?tour=CHY140 =====
const route = useRoute()
const track = useTrack()

// 價格免責聲明：讀 CMS global.priceDisclaimer；後台未填時使用中性預設文案
const { global: cmsGlobal } = useCmsChrome()
const DEFAULT_PRICE_DISCLAIMER = '以上價格僅供參考，實際價格及團期以門店確認為準，如有調整恕不另行通知。'
const priceDisclaimer = computed(() => cmsGlobal.value?.priceDisclaimer?.trim() || DEFAULT_PRICE_DISCLAIMER)

// CMS 已發佈產品列表（未初始化時回退內建目錄）；stale 表示來源過期，價格 / 成團狀態改以中性文案呈現
const { tours: cmsTours, stale } = useCmsTours()

const highlightedTourId = ref('')
const selectedCategories = ref<CatalogCategory[]>([])

// 與 URL 查詢雙向同步：帶 ?cat / ?tour 進入時套用對應條件，
// 回到 /category（無查詢參數）時還原為「全部產品」。
function syncFromQuery() {
  const { cat, tour } = route.query
  highlightedTourId.value = ''

  // ?tour=CHY140：高亮並滾動到該行程，但仍顯示全部產品
  if (typeof tour === 'string') {
    const target = cmsTours.value.find(item => item.id === tour)
    if (target) highlightedTourId.value = target.id
  }

  // 未知的 cat（如已下線的 long-haul / ticket / visa）不靜默顯示全部，
  // 保留為篩選值 → 結果為空並呈現空狀態（方案 §15.4）
  if (typeof cat === 'string' && cat) {
    selectedCategories.value = [cat as CatalogCategory]
  } else {
    selectedCategories.value = []
  }
}

syncFromQuery()
watch(() => [route.query.cat, route.query.tour], syncFromQuery)

// ===== 麵包屑 =====
const breadcrumbItems = computed<BreadcrumbItem[]>(() => {
  const items: BreadcrumbItem[] = [
    { label: '首頁', to: '/' },
    { label: '旅行團', to: '/category' }
  ]
  if (selectedCategories.value.length === 1) {
    const current = CATEGORY_OPTIONS.find(option => option.value === selectedCategories.value[0])
    if (current) items.push({ label: current.label })
  }
  return items
})

// ===== 篩選狀態 =====
const keyword = ref('')
const selectedDestinations = ref<string[]>([])
const selectedDurations = ref<string[]>([])
const selectedServices = ref<string[]>([])
const priceRange = ref<[number, number]>([PRICE_BOUNDS.min, PRICE_BOUNDS.max])
const sortBy = ref<SortValue>('default')

const openGroups = reactive({
  destination: true,
  category: true,
  price: true,
  duration: true,
  services: true
})

// 行動端：整塊篩選面板預設收合，點「篩選」按鈕以底部彈層開啟（桌面端不受影響）
const mobileFiltersOpen = ref(false)

// 彈層開啟時鎖定背景滾動，避免滑動穿透
watch(mobileFiltersOpen, (open) => {
  document.body.style.overflow = open ? 'hidden' : ''
})

// ===== 搜尋欄分類下拉（與側欄分類複選框共用同一狀態） =====
const searchCategory = computed<CatalogCategory | 'all'>({
  get: () => (selectedCategories.value.length === 1 ? selectedCategories.value[0]! : 'all'),
  set: (value) => {
    selectedCategories.value = value === 'all' ? [] : [value]
  }
})

// 目的地選項：跟隨目前分類範圍
const destinationOptions = computed(() => {
  const scope = selectedCategories.value.length
    ? cmsTours.value.filter(tour => selectedCategories.value.includes(tour.category as CatalogCategory))
    : cmsTours.value
  return [...new Set(scope.map(tour => tour.destination).filter(Boolean))]
})

// 切換分類後，清掉已經不存在的目的地選項
watch(selectedCategories, () => {
  const available = new Set(destinationOptions.value)
  selectedDestinations.value = selectedDestinations.value.filter(dest => available.has(dest))
}, { deep: true })

// ===== 出發日期（沿用首頁搜尋欄的 UPopover + UCalendar） =====
const todayDate = today(getLocalTimeZone())
const departureDate = ref<CalendarDate | undefined>()
const dateOpen = ref(false)
const dateFormatter = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
const dateLabel = computed(() =>
  departureDate.value ? dateFormatter.format(departureDate.value.toDate(getLocalTimeZone())) : '出發日期'
)

// ===== 價格區間滑桿 =====
const activeThumb = ref<'min' | 'max' | null>(null)

function rangePercent(value: number): number {
  const ratio = (value - PRICE_BOUNDS.min) / (PRICE_BOUNDS.max - PRICE_BOUNDS.min)
  return Math.min(100, Math.max(0, ratio * 100))
}

const rangeFillStyle = computed(() => ({
  left: `${rangePercent(priceRange.value[0])}%`,
  right: `${100 - rangePercent(priceRange.value[1])}%`
}))

const rangeTooltipStyle = computed(() => {
  const value = activeThumb.value === 'min' ? priceRange.value[0] : priceRange.value[1]
  const percent = Math.min(94, Math.max(6, rangePercent(value)))
  return { left: `${percent}%` }
})

function onSliderInput(bound: 'min' | 'max', event: Event) {
  const input = event.target as HTMLInputElement
  const value = Number(input.value)
  if (bound === 'min') priceRange.value[0] = Math.min(value, priceRange.value[1])
  else priceRange.value[1] = Math.max(value, priceRange.value[0])
  input.value = String(priceRange.value[bound === 'min' ? 0 : 1])
}

function onPriceInput(bound: 'min' | 'max', event: Event) {
  const input = event.target as HTMLInputElement
  const raw = Number(input.value)
  const fallback = bound === 'min' ? PRICE_BOUNDS.min : PRICE_BOUNDS.max
  const clamped = Number.isFinite(raw)
    ? Math.min(PRICE_BOUNDS.max, Math.max(PRICE_BOUNDS.min, Math.round(raw)))
    : fallback
  if (bound === 'min') priceRange.value[0] = Math.min(clamped, priceRange.value[1])
  else priceRange.value[1] = Math.max(clamped, priceRange.value[0])
  input.value = String(priceRange.value[bound === 'min' ? 0 : 1])
}

function clearActiveThumb() {
  activeThumb.value = null
}

// ===== 重置 =====
function resetAll() {
  keyword.value = ''
  selectedCategories.value = []
  selectedDestinations.value = []
  selectedDurations.value = []
  selectedServices.value = []
  priceRange.value = [PRICE_BOUNDS.min, PRICE_BOUNDS.max]
  departureDate.value = undefined
  sortBy.value = 'default'
  highlightedTourId.value = ''
}

function applySearch() {
  keyword.value = keyword.value.trim()
  if (keyword.value) track.search(keyword.value, 'category-search')
}

// ===== 篩選與排序 =====
function matchDuration(days: number, option: string): boolean {
  if (option === '2') return days === 2
  if (option === '3') return days === 3
  if (option === '4-5') return days >= 4 && days <= 5
  if (option === '6-7') return days >= 6 && days <= 7
  return days >= 8
}

const filteredTours = computed<CmsTourCard[]>(() => {
  const kw = keyword.value.trim().toLowerCase()
  const [minPrice, maxPrice] = priceRange.value

  const list = cmsTours.value.filter((tour) => {
    if (selectedCategories.value.length && !selectedCategories.value.includes(tour.category as CatalogCategory)) return false

    if (kw) {
      const haystack = `${tour.title} ${tour.tourCode} ${tour.destination} ${tour.categoryName} ${tour.departureSchedule}`.toLowerCase()
      if (!haystack.includes(kw)) return false
    }

    if (selectedDestinations.value.length && !selectedDestinations.value.includes(tour.destination)) return false
    // 價格未知（來源過期或缺價）時不做區間過濾，避免把無法確認的產品誤篩掉
    if (tour.price != null && (tour.price < minPrice || tour.price > maxPrice)) return false
    if (selectedDurations.value.length && !selectedDurations.value.some(option => matchDuration(tour.days, option))) return false
    if (selectedServices.value.length && !selectedServices.value.some(service => tour.services.includes(service))) return false
    return true
  })

  // 價格排序：無價格者一律排到最後
  const byPrice = (dir: 1 | -1) => (a: CmsTourCard, b: CmsTourCard) => {
    if (a.price == null && b.price == null) return 0
    if (a.price == null) return 1
    if (b.price == null) return -1
    return (a.price - b.price) * dir
  }

  switch (sortBy.value) {
    case 'price-asc':
      return [...list].sort(byPrice(1))
    case 'price-desc':
      return [...list].sort(byPrice(-1))
    case 'rating':
      return [...list].sort((a, b) => b.rating - a.rating)
    case 'days-asc':
      return [...list].sort((a, b) => a.days - b.days)
    default:
      return list
  }
})

// ===== 分頁（每頁 3 x 3 = 9 張） =====
const PAGE_SIZE = 9
const currentPage = ref(1)

const totalPages = computed(() => Math.ceil(filteredTours.value.length / PAGE_SIZE))

const pagedTours = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return filteredTours.value.slice(start, start + PAGE_SIZE)
})

// 任何篩選條件或排序變動時，回到第一頁
watch(
  [keyword, selectedCategories, selectedDestinations, selectedDurations, selectedServices, priceRange, sortBy],
  () => { currentPage.value = 1 },
  { deep: true }
)

// 篩選條件套用：上報 filter_apply（去抖動，避免滑桿拖動期間連續觸發）
let filterTrackTimer: ReturnType<typeof setTimeout> | undefined
watch(
  [selectedCategories, selectedDestinations, selectedDurations, selectedServices, priceRange, sortBy],
  () => {
    if (filterTrackTimer) clearTimeout(filterTrackTimer)
    filterTrackTimer = setTimeout(() => {
      track.filterApply(selectedCategories.value[0] ?? 'all', 'category-filter')
    }, 600)
  },
  { deep: true }
)

// 高亮行程若不在第一頁，先跳到它所在的頁再滾動
function focusHighlightedTour() {
  if (!highlightedTourId.value) return
  const index = filteredTours.value.findIndex(tour => tour.id === highlightedTourId.value)
  if (index === -1) return
  currentPage.value = Math.floor(index / PAGE_SIZE) + 1
  nextTick(() => {
    document.getElementById(`tour-${highlightedTourId.value}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  })
}

onMounted(() => {
  window.addEventListener('pointerup', clearActiveThumb)
  focusHighlightedTour()
})

onBeforeUnmount(() => {
  window.removeEventListener('pointerup', clearActiveThumb)
  if (filterTrackTimer) clearTimeout(filterTrackTimer)
  document.body.style.overflow = ''
})

// ===== 常見問題 =====
const faqItems: AccordionItem[] = [
  {
    label: '我想報名參加旅遊360 旅行團，怎麼知道出發日期是否已經成團？',
    content: '選擇出發日期時，會有圓點標記：綠色代表已成團，橙色代表快將成團，沒有標記則表示還未接近成團人數。'
  },
  {
    label: '我報名參加旅遊360 旅行團，什麼時間可以知道成團？',
    content: '旅行團最遲於出發前 7 天通知（廣東省短線團：一般最遲於出發前 3 天通知）；如成團，將會以電郵形式通知閣下。'
  },
  {
    label: '如果報名參加旅遊360 旅行團，不成團怎麼辦？',
    content: '如不成團，客人收到通知後可選擇經客服諮詢轉入其他出發日期的團隊，或將已付金額全數退回。'
  },
  {
    label: '旅遊360 報名時對證件有效期有什麼要求？',
    content: '視乎具體證件而定；如護照，所有出發者之護照必須具備 6 個月或以上的有效期（以回程日起計）。'
  },
  {
    label: '我如何知道是否需要提供簽證？旅遊360 是否可以代辦簽證？',
    content: '如需辦理簽證或了解簽證規則，可聯絡旅遊360 客服諮詢；選擇自備簽證時，請務必於出發前仔細查閱產品內所列的簽證規則說明。'
  }
]

const siteUrl = String(useRuntimeConfig().public.siteUrl)

useHead(() => ({
  title: '全部旅遊行程 | 旅遊360',
  meta: [
    { name: 'description', content: '瀏覽旅遊360 精選旅行團：廣東短線、中國長線、亞洲系列，可按目的地、價格、天數及包含服務篩選。' }
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: jsonLdGraph([
        breadcrumbSchema(siteUrl, breadcrumbItems.value),
        tourItemListSchema(siteUrl, '全部旅遊行程', filteredTours.value)
      ])
    }
  ]
}))
</script>

<style scoped>
.category-page {
  --cat-border: #e3e6ea;
  --cat-border-soft: #eef0f2;
  --cat-text: #1f2328;
  --cat-muted: #8a9099;
  --cat-accent: #d9824b;
  --cat-accent-soft: #fdf3ec;
  --cat-green: #6b8f71;
  --cat-ink: #1f2a24;
  --cat-link: #327c93;

  background: #f7f8f7;
  padding-bottom: 72px;
  color: var(--cat-text);
}

/* ===== 麵包屑 ===== */
.crumbs {
  margin: 16px 0;
}

/* ===== 搜尋欄 ===== */
.search-bar {
  display: flex;
  align-items: stretch;
  gap: 12px;
  margin-top: 20px;
  padding: 10px;
  background: #fff;
  border: 1px solid var(--cat-border);
  border-radius: 14px;
}

.search-seg {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 0;
  min-width: 0;
  height: 48px;
  padding: 0 16px;
  border: 1px solid var(--cat-border);
  border-radius: 10px;
  background: #fff;
  transition: border-color 0.2s ease;
}

.search-seg--keyword {
  flex: 1.4 1 0;
}

.search-seg:focus-within {
  border-color: var(--cat-green);
}

.search-seg__icon {
  flex-shrink: 0;
  font-size: 1rem;
  color: var(--cat-muted);
}

.search-seg__control {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: none;
  outline: none;
  background: transparent;
  font-family: inherit;
  font-size: 0.875rem;
  color: var(--cat-text);
}

.search-seg__control::placeholder {
  color: var(--cat-muted);
}

.search-seg__control[type='search']::-webkit-search-cancel-button {
  -webkit-appearance: none;
}

.date-trigger {
  display: flex;
  align-items: center;
  text-align: left;
  cursor: pointer;
}

.date-trigger.is-placeholder {
  color: var(--cat-muted);
}

.search-select {
  appearance: none;
  cursor: pointer;
  padding-right: 4px;
}

.search-seg__caret {
  flex-shrink: 0;
  font-size: 0.875rem;
  color: var(--cat-muted);
  pointer-events: none;
}

.search-submit {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 48px;
  padding: 0 28px;
  border: none;
  border-radius: 10px;
  background: var(--cat-ink);
  color: #fff;
  font-family: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.search-submit:hover {
  background: #2c3b33;
}

/* ===== 主體兩欄 ===== */
.category-body {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  gap: 24px;
  align-items: start;
  margin-top: 24px;
}

/* ===== 篩選側欄 ===== */
.filter-sidebar {
  /* 側欄強調色：勾選框、價格滑桿、重置全部 */
  --cat-accent: #11e079;

  padding: 18px 18px 6px;
  background: #fff;
  border: 1px solid var(--cat-border);
  border-radius: 12px;
}

.filter-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--cat-border-soft);
}

.filter-head__title {
  font-size: 1rem;
  font-weight: 700;
  color: var(--cat-text);
}

.filter-reset {
  font-family: inherit;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--cat-accent);
  cursor: pointer;
}

.filter-reset:hover {
  text-decoration: underline;
}

.filter-head__actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* 以下元素僅在行動端出現 */
.filter-head__close,
.filter-trigger,
.filter-overlay,
.filter-foot {
  display: none;
}

.filter-group {
  padding: 12px 0;
}

.filter-group + .filter-group {
  border-top: 1px solid var(--cat-border-soft);
}

.filter-group__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 4px 0;
  font-family: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--cat-text);
  cursor: pointer;
}

.filter-group__icon {
  font-size: 0.875rem;
  color: var(--cat-muted);
  transition: transform 0.2s ease;
}

.filter-group__icon.is-collapsed {
  transform: rotate(180deg);
}

.filter-group__body {
  padding-top: 8px;
}

.filter-scroll {
  max-height: 190px;
  overflow-y: auto;
  padding-right: 4px;
  scrollbar-width: thin;
}

/* 複選框 */
.check-row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  font-size: 0.8125rem;
  color: var(--cat-text);
  cursor: pointer;
  user-select: none;
}

.check-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.check-box {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  border: 1.5px solid #cfd4da;
  border-radius: 4px;
  color: transparent;
  font-size: 0.625rem;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.check-input:checked + .check-box {
  background: var(--cat-accent);
  border-color: var(--cat-accent);
  color: #fff;
}

.check-input:focus-visible + .check-box {
  outline: 2px solid var(--cat-accent);
  outline-offset: 2px;
}

.check-label {
  line-height: 1.4;
}

/* 價格 */
.price-inputs {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.price-box {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.6875rem;
  color: var(--cat-muted);
}

.price-box__field {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 36px;
  padding: 0 8px;
  border: 1px solid var(--cat-border);
  border-radius: 6px;
  font-size: 0.75rem;
  color: var(--cat-text);
  transition: border-color 0.2s ease;
}

.price-box__field:focus-within {
  border-color: var(--cat-green);
}

.price-box__field input {
  width: 100%;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-family: inherit;
  font-size: 0.75rem;
  color: var(--cat-text);
  appearance: textfield;
  -moz-appearance: textfield;
}

.price-box__field input::-webkit-outer-spin-button,
.price-box__field input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.price-sep {
  padding-bottom: 8px;
  font-size: 0.75rem;
  color: var(--cat-muted);
}

.range-slider {
  position: relative;
  height: 36px;
  margin-top: 10px;
}

.range-track {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 3px;
  transform: translateY(-50%);
  background: var(--cat-border);
  border-radius: 2px;
}

.range-fill {
  position: absolute;
  top: 0;
  bottom: 0;
  background: var(--cat-accent);
  border-radius: 2px;
}

.range-input {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  width: 100%;
  height: 36px;
  margin: 0;
  padding: 0;
  background: transparent;
  appearance: none;
  -webkit-appearance: none;
  pointer-events: none;
}

.range-input:focus {
  outline: none;
}

.range-input::-webkit-slider-thumb {
  -webkit-appearance: none;
  pointer-events: auto;
  width: 14px;
  height: 14px;
  border: 2px solid #fff;
  border-radius: 50%;
  background: var(--cat-accent);
  box-shadow: 0 0 0 1px var(--cat-accent);
  cursor: pointer;
}

.range-input::-moz-range-thumb {
  pointer-events: auto;
  width: 14px;
  height: 14px;
  border: 2px solid #fff;
  border-radius: 50%;
  background: var(--cat-accent);
  box-shadow: 0 0 0 1px var(--cat-accent);
  cursor: pointer;
}

.range-input--min {
  z-index: 2;
}

.range-input--max {
  z-index: 3;
}

.range-tooltip {
  position: absolute;
  bottom: calc(100% - 2px);
  transform: translateX(-50%);
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--cat-ink);
  color: #fff;
  font-size: 0.625rem;
  font-weight: 600;
  white-space: nowrap;
  pointer-events: none;
  z-index: 5;
}

/* ===== 結果工具欄 ===== */
.results {
  min-width: 0;
}

/* A7：來源過期提示 */
.stale-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  padding: 12px 16px;
  border: 1px solid #f0d9b8;
  border-radius: 10px;
  background: #fdf6ec;
  font-size: 0.8125rem;
  line-height: 1.6;
  color: #8a5a1f;
}

.stale-notice__icon {
  flex-shrink: 0;
  font-size: 1rem;
  color: #c07f2f;
}

.results-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.results-count {
  font-size: 0.8125rem;
  color: var(--cat-muted);
}

.results-count strong {
  font-weight: 700;
  color: var(--cat-text);
}

.price-disclaimer {
  margin-top: 10px;
  font-size: 0.75rem;
  line-height: 1.6;
  color: var(--cat-muted);
}

.sort-control {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8125rem;
}

.sort-control__label {
  color: var(--cat-muted);
}

.sort-select {
  appearance: none;
  padding: 0 18px 0 0;
  border: none;
  outline: none;
  background: transparent;
  font-family: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--cat-text);
  cursor: pointer;
}

.sort-control__caret {
  position: absolute;
  right: 0;
  font-size: 0.75rem;
  color: var(--cat-muted);
  pointer-events: none;
}

/* ===== 三列卡片網格 ===== */
.product-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 24px;
}

.product-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: #fff;
  border: 1px solid var(--cat-border);
  border-radius: 8px;
  overflow: hidden;
  color: inherit;
  transition: border-color 0.2s ease;
}

.product-card:hover {
  border-color: #b9c0c7;
}

.product-card.is-highlighted {
  border-color: var(--cat-accent);
  box-shadow: 0 0 0 1px var(--cat-accent);
}

.card-cover {
  aspect-ratio: 1600 / 1183;
  background: #eceeed;
  overflow: hidden;
}

.card-cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.card-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 14px 16px 16px;
}

.card-title {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-bottom: 6px;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.45;
  color: var(--cat-text);
}

.card-meta {
  margin-bottom: 8px;
  font-size: 0.6875rem;
  color: var(--cat-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-rating {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 10px;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--cat-text);
}

.card-rating__star {
  font-size: 0.8125rem;
  color: var(--cat-accent);
}

.card-foot {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-top: auto;
}

.card-price {
  display: flex;
  align-items: baseline;
  gap: 2px;
}

.card-price strong {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--cat-text);
}

.card-price span {
  font-size: 0.6875rem;
  color: var(--cat-muted);
}

.card-price .card-price__ask {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--cat-muted);
}

.card-points {
  font-size: 0.6875rem;
  font-weight: 500;
  color: var(--cat-green);
  white-space: nowrap;
}

/* ===== 分頁器 ===== */
.pagination-wrap {
  display: flex;
  justify-content: center;
  margin-top: 32px;
}

/* 未選中：白底黑字；hover／選中：#11e079 底 + 黑字 */
.pagination-wrap :deep(button) {
  min-width: 40px;
  height: 40px;
  padding: 0 10px;
  border: 1px solid var(--cat-border);
  border-radius: 8px;
  background: #fff;
  color: #1f2a24;
  font-size: 0.8125rem;
  font-weight: 600;
  transition: var(--transition);
}

.pagination-wrap :deep(button:hover:not(:disabled)),
.pagination-wrap :deep(button[data-selected]) {
  border-color: #11e079;
  background: #11e079;
  color: #000;
}

.pagination-wrap :deep(button:disabled) {
  background: #fff;
  color: #b9c2bc;
  cursor: not-allowed;
}

/* ===== 空狀態 ===== */
.empty-state {
  padding: 64px 20px;
  text-align: center;
  background: #fff;
  border: 1px solid var(--cat-border);
  border-radius: 12px;
}

.empty-state__title {
  margin-bottom: 6px;
  font-size: 1rem;
  font-weight: 600;
  color: var(--cat-text);
}

.empty-state__hint {
  margin-bottom: 16px;
  font-size: 0.8125rem;
  color: var(--cat-muted);
}

.empty-state__btn {
  height: 38px;
  padding: 0 18px;
  border: 1px solid var(--cat-border);
  border-radius: 8px;
  background: #fff;
  font-family: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--cat-text);
  cursor: pointer;
  transition: border-color 0.2s ease;
}

.empty-state__btn:hover {
  border-color: var(--cat-ink);
}

/* ===== 常見問題 ===== */
.faq-section {
  margin-top: 48px;
}

.faq-section__title {
  margin-bottom: 16px;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--cat-text);
}

.faq-accordion {
  overflow: hidden;
  background: #fff;
  border: 1px solid var(--cat-border);
  border-radius: 8px;
}

.faq-accordion :deep(.faq-trigger) {
  padding: 14px 20px;
}

.faq-accordion :deep(.faq-label) {
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.6;
  color: var(--cat-link);
}

.faq-accordion :deep(.faq-body) {
  padding: 0 20px 16px;
  font-size: 0.8125rem;
  line-height: 1.8;
  color: #5c6b60;
  white-space: pre-line;
}

/* ===== 響應式 ===== */
@media (max-width: 1100px) {
  .product-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 960px) {
  .category-body {
    grid-template-columns: minmax(0, 1fr);
  }

  .search-bar {
    flex-wrap: wrap;
  }

  .search-seg {
    flex: 1 1 calc(50% - 6px);
  }

  .search-seg--keyword {
    flex: 1 1 100%;
  }

  .search-submit {
    flex: 1 1 100%;
  }
}

@media (max-width: 768px) {
  .category-page {
    padding-bottom: 40px;
  }

  /* 搜尋欄：行動端每個區段各佔一行，改為上下堆疊 */
  .search-bar {
    padding: 8px;
    gap: 8px;
    margin-top: 16px;
    border-radius: 12px;
  }

  .search-seg,
  .search-seg--keyword {
    flex: 1 1 100%;
    height: 44px;
    padding: 0 14px;
  }

  .search-submit {
    height: 44px;
    padding: 0 20px;
  }

  .category-body {
    gap: 16px;
    margin-top: 16px;
  }

  /* 篩選：只保留漏斗圖示按鈕，點擊後由底部彈層顯示完整條件表單 */
  .filter-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    order: 1;
    flex: 1 1 100%;
    height: 42px;
    border: 1px solid var(--cat-border);
    border-radius: 10px;
    background: #fff;
    font-family: inherit;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--cat-text);
    cursor: pointer;
  }

  .filter-overlay {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 1500;
    background: rgba(15, 23, 42, 0.45);
  }

  .filter-sidebar {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 1501;
    max-height: 82vh;
    overflow-y: auto;
    padding: 18px 18px 0;
    border-radius: 18px 18px 0 0;
    box-shadow: 0 -8px 32px rgba(15, 23, 42, 0.2);
    transform: translateY(100%);
    visibility: hidden;
    transition: transform 0.32s cubic-bezier(0.4, 0, 0.2, 1), visibility 0.32s;
  }

  .filter-sidebar.is-open {
    transform: translateY(0);
    visibility: visible;
  }

  .filter-head {
    padding-bottom: 14px;
  }

  .filter-head__close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: 1px solid var(--cat-border);
    border-radius: 50%;
    background: #fff;
    font-size: 0.875rem;
    color: var(--cat-text);
    cursor: pointer;
  }

  .filter-foot {
    display: block;
    position: sticky;
    bottom: 0;
    margin: 16px -18px 0;
    padding: 12px 18px calc(12px + env(safe-area-inset-bottom));
    background: #fff;
    border-top: 1px solid var(--cat-border-soft);
  }

  .filter-apply {
    width: 100%;
    height: 44px;
    border: none;
    border-radius: 10px;
    background: var(--cat-ink);
    color: #fff;
    font-family: inherit;
    font-size: 0.875rem;
    font-weight: 600;
    cursor: pointer;
  }

  /* 產品列表：由單欄堆疊改為橫向可滑動的卡片軌道 */
  .product-grid {
    display: flex;
    gap: 12px;
    margin: 0 -16px;
    padding: 2px 16px 10px;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scroll-snap-type: x mandatory;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
  }

  .product-grid::-webkit-scrollbar {
    display: none;
  }

  .product-card {
    flex: 0 0 72%;
    scroll-snap-align: start;
  }

  .results-toolbar {
    flex-wrap: wrap;
    gap: 10px;
  }

  .results-count {
    order: 2;
  }

  .sort-control {
    order: 3;
  }

  .results-count,
  .sort-control,
  .sort-select {
    font-size: 0.75rem;
  }

  .empty-state {
    padding: 40px 16px;
  }

  .pagination-wrap {
    margin-top: 24px;
  }

  .pagination-wrap :deep(button) {
    min-width: 36px;
    height: 36px;
    padding: 0 8px;
    font-size: 0.75rem;
  }

  .faq-section {
    margin-top: 32px;
  }

  .faq-section__title {
    margin-bottom: 12px;
    font-size: 1.125rem;
  }

  .faq-accordion :deep(.faq-trigger) {
    padding: 12px 16px;
  }

  .faq-accordion :deep(.faq-body) {
    padding: 0 16px 14px;
  }
}

@media (max-width: 480px) {
  /* 窄螢幕：目的地清單不再內部滾動，隨面板一起展開 */
  .filter-scroll {
    max-height: none;
    overflow: visible;
  }

  .price-inputs {
    gap: 6px;
  }

  /* 窄螢幕：卡片略寬，滑動時更容易閱讀 */
  .product-card {
    flex: 0 0 78%;
  }

  .search-seg__icon {
    font-size: 0.875rem;
  }
}
</style>
