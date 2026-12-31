<script setup lang="ts">
/**
 * 右欄「產品卡片」設定面板（首頁 Page Builder 畫布點選產品卡後顯示）。
 *
 * - 顯示卡片摘要（封面、標題、團號、天數 / 價格、出發日期）
 * - 「更換產品」：從已上架且有封面圖的產品中挑選替換目前位置（不允許重複團號）
 * - 手動模式下提供「恢復自動排序」入口
 */
import type { ResolvedShortTour, Section } from '~~/shared/cms/sections'

interface PickerTour {
  tourCode: string
  title: string
  imageUrl: string
  days: number
  price: number
  departureSchedule: string
  categoryKey: string | null
  categoryName: string | null
}
interface PickerResult {
  items: PickerTour[]
  total: number
  page: number
  pageSize: number
  categories: { key: string; name: string }[]
}

const props = defineProps<{
  section: Section
  itemId: string
  tours: ResolvedShortTour[]
}>()

const emit = defineEmits<{
  back: []
  replace: [code: string]
  'restore-auto': []
}>()

const current = computed<ResolvedShortTour | null>(
  () => props.tours.find(tour => tour.tourCode === props.itemId) ?? null
)
const isManual = computed(() => String(props.section.config?.mode ?? 'auto') === 'manual')
const inList = computed(() => new Set(props.tours.map(tour => tour.tourCode)))

const PAGE_SIZE = 8
const pickerOpen = ref(false)
const keyword = ref('')
const categoryKey = ref('')
const items = ref<PickerTour[]>([])
const categories = ref<{ key: string; name: string }[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(false)
const pickerError = ref('')
let searchTimer: ReturnType<typeof setTimeout> | null = null

async function loadPicker(reset = false) {
  if (reset) page.value = 1
  loading.value = true
  pickerError.value = ''
  try {
    const res = await $fetch<{ data: PickerResult }>('/api/admin/tours/picker', {
      query: {
        q: keyword.value.trim() || undefined,
        categoryKey: categoryKey.value || undefined,
        page: page.value,
        pageSize: PAGE_SIZE
      }
    })
    categories.value = res.data.categories
    total.value = res.data.total
    items.value = reset ? res.data.items : [...items.value, ...res.data.items]
  } catch {
    pickerError.value = '載入產品失敗，請稍後再試'
  } finally {
    loading.value = false
  }
}

function togglePicker() {
  pickerOpen.value = !pickerOpen.value
  if (pickerOpen.value && !items.value.length) void loadPicker(true)
}

function onSearchInput() {
  if (!pickerOpen.value) return
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => void loadPicker(true), 250)
}

function onCategoryChange() {
  if (pickerOpen.value) void loadPicker(true)
}

function loadMore() {
  if (loading.value || items.value.length >= total.value) return
  page.value += 1
  void loadPicker(false)
}

function pick(tour: PickerTour) {
  if (inList.value.has(tour.tourCode)) return
  emit('replace', tour.tourCode)
  pickerOpen.value = false
}

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
})
</script>

<template>
  <div class="ti">
    <div class="pb-block-bar">
      <span class="pb-block-bar-name">
        <UIcon name="i-lucide-route" />
        <span class="pb-block-bar-text">產品卡片</span>
      </span>
      <div class="pb-block-bar-tools">
        <button class="ed-tb-btn" type="button" aria-label="返回區塊設定" title="返回區塊設定" @click="emit('back')">
          <UIcon name="i-lucide-arrow-left" />
        </button>
      </div>
    </div>

    <div class="ti-body">
      <div v-if="!current" class="cms-alert cms-alert--info">
        此團號目前無法在前台顯示（可能已下架、未上架或沒有封面圖），請更換產品。
      </div>

      <div v-if="current" class="ti-card">
        <img class="ti-cover" :src="current.imageUrl" :alt="current.title" />
        <div class="ti-meta">
          <strong class="ti-title">{{ current.title }}</strong>
          <span class="ti-sub">
            團號 {{ current.tourCode }}
            <template v-if="current.days"> · {{ current.days }} 天</template>
            <template v-if="current.price"> · ${{ current.price }}+</template>
          </span>
          <span v-if="current.departureSchedule" class="ti-sub">{{ current.departureSchedule }}</span>
        </div>
      </div>

      <div class="ti-actions">
        <button class="ed-btn" type="button" @click="togglePicker">
          <UIcon name="i-lucide-refresh-cw" />
          <span>{{ pickerOpen ? '收起產品選擇' : '更換產品' }}</span>
        </button>
        <button v-if="isManual" class="ed-btn" type="button" @click="emit('restore-auto')">
          <UIcon name="i-lucide-list-filter" />
          <span>恢復自動排序</span>
        </button>
      </div>

      <p v-if="!isManual" class="cms-hint">
        目前為自動排序：更換或拖曳卡片時，會先將目前可見的卡片順序鎖定為手動選品，之後不再跟隨自動排序。
      </p>

      <!-- 產品選擇器 -->
      <div v-if="pickerOpen" class="ti-picker">
        <div class="ti-picker-search">
          <UIcon name="i-lucide-search" />
          <input
            v-model="keyword"
            type="search"
            placeholder="搜尋團號 / 產品名稱..."
            aria-label="搜尋產品"
            @input="onSearchInput"
          />
        </div>
        <select v-model="categoryKey" class="cms-select ti-picker-cat" aria-label="分類篩選" @change="onCategoryChange">
          <option value="">全部分類</option>
          <option v-for="cat in categories" :key="cat.key" :value="cat.key">{{ cat.name }}</option>
        </select>

        <p v-if="pickerError" class="cms-hint">{{ pickerError }}</p>
        <div v-else-if="loading && !items.length" class="ed-empty-hint">載入中…</div>
        <div v-else-if="!items.length" class="ed-empty-hint">沒有符合的產品（僅列出已上架且有封面圖的產品）</div>

        <ul v-else class="ti-picker-list">
          <li v-for="tour in items" :key="tour.tourCode" class="ti-picker-item">
            <img class="ti-picker-thumb" :src="tour.imageUrl" :alt="tour.title" />
            <div class="ti-picker-info">
              <strong>{{ tour.title }}</strong>
              <span>
                {{ tour.tourCode }}
                <template v-if="tour.days"> · {{ tour.days }} 天</template>
                <template v-if="tour.price"> · ${{ tour.price }}+</template>
                <template v-if="tour.categoryName"> · {{ tour.categoryName }}</template>
              </span>
            </div>
            <button
              class="cms-btn cms-btn--sm"
              type="button"
              :disabled="inList.has(tour.tourCode)"
              @click="pick(tour)"
            >
              {{ inList.has(tour.tourCode) ? '已在本區塊' : '換上' }}
            </button>
          </li>
        </ul>

        <button
          v-if="items.length && items.length < total"
          class="ed-btn ti-more"
          type="button"
          :disabled="loading"
          @click="loadMore"
        >
          {{ loading ? '載入中…' : `載入更多（${items.length} / ${total}）` }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ti {
  flex-shrink: 0;
}
.ti-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px 13px 16px;
}
.ti-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px;
  background: #f8fafc;
  border: 1px solid var(--cms-line);
  border-radius: var(--cms-radius-sm);
}
.ti-cover {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 6px;
  background: var(--cms-line-soft);
}
.ti-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.ti-title {
  font-size: 13px;
  line-height: 1.45;
  color: var(--cms-ink);
}
.ti-sub {
  font-size: 12px;
  line-height: 1.5;
  color: var(--cms-muted);
}
.ti-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.ti-picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 4px;
  border-top: 1px solid var(--cms-line-soft);
}
.ti-picker-search {
  position: relative;
  display: flex;
  align-items: center;
}
.ti-picker-search :deep(.iconify) {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 14px;
  color: var(--cms-muted);
  pointer-events: none;
}
.ti-picker-search input {
  width: 100%;
  box-sizing: border-box;
  height: 34px;
  padding: 0 10px 0 32px;
  font-size: 12px;
  font-family: inherit;
  color: var(--cms-ink);
  background: #f8fafc;
  border: 1px solid var(--cms-line);
  border-radius: 8px;
  outline: none;
  transition: var(--cms-transition);
}
.ti-picker-search input:focus {
  background: #fff;
  border-color: var(--cms-brand);
}
.ti-picker-cat {
  height: 32px;
  font-size: 12px;
}
.ti-picker-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 320px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}
.ti-picker-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px;
  border: 1px solid var(--cms-line);
  border-radius: 8px;
  background: #fff;
}
.ti-picker-thumb {
  flex-shrink: 0;
  width: 56px;
  height: 42px;
  object-fit: cover;
  border-radius: 5px;
  background: var(--cms-line-soft);
}
.ti-picker-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ti-picker-info strong {
  font-size: 12px;
  font-weight: 600;
  color: var(--cms-ink);
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.ti-picker-info span {
  font-size: 11px;
  color: var(--cms-muted);
}
.ti-more {
  height: 30px;
  font-size: 12px;
}
</style>
