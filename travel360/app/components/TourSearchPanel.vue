<template>
  <!-- 搜尋面板：目的地 / 出發日期 / 分類 + 搜尋按鈕（首頁與高鐵系列頁共用） -->
  <div class="search-inner">
    <!-- 目的地：点击打开 Nuxt UI ContentSearch 搜尋指令面板 -->
    <div class="search-field">
      <label>目的地</label>
      <UInput
        v-model="keyword"
        icon="i-lucide-map-pin"
        placeholder="輸入目的地 / 行程 / 團號"
        size="lg"
        readonly
        class="search-trigger"
        @click="openSearch"
      />
    </div>

    <!-- 出發日期：UPopover + UCalendar 日曆選擇 -->
    <div class="search-field">
      <label>出發日期</label>
      <UPopover v-model:open="dateOpen">
        <UButton
          color="neutral"
          variant="outline"
          size="lg"
          icon="i-lucide-calendar"
          :label="dateLabel"
          class="date-btn"
        />
        <template #content>
          <UCalendar
            v-model="departureDate"
            :min-value="todayDate"
            class="p-2"
          />
        </template>
      </UPopover>
    </div>

    <!-- 分類 -->
    <div class="search-field">
      <label>分類</label>
      <USelectMenu
        v-model="selectedCategory"
        :items="categoryOptions"
        placeholder="全部"
        size="lg"
      />
    </div>

    <UButton
      to="/category"
      label="搜尋行程"
      color="success"
      size="lg"
      class="search-submit"
      @click="onSearchSubmit"
    />
  </div>

  <!-- Nuxt UI ContentSearch：全域搜尋指令面板 -->
  <UContentSearch
    v-model:search-term="keyword"
    :groups="searchGroups"
    :color-mode="false"
    title="搜尋行程"
    placeholder="搜尋目的地 / 行程 / 團號..."
  />
</template>

<script setup lang="ts">
import { today, getLocalTimeZone, type CalendarDate } from '@internationalized/date'
import { categories, tours } from '~/data/tours'

const track = useTrack()

// --- ContentSearch ---
const { open: searchOpen } = useContentSearch()
const keyword = ref('')

function openSearch() {
  searchOpen.value = true
}

/** 搜尋提交：上報 search（關鍵詞）與 filter_apply（所選分類） */
function onSearchSubmit() {
  const term = keyword.value.trim()
  if (term) track.search(term, 'search-panel')
  if (selectedCategory.value !== '全部') track.filterApply(selectedCategory.value, 'search-panel')
}

const searchGroups = computed(() => [
  {
    id: 'tours',
    label: '旅遊行程',
    items: tours.map(tour => ({
      label: tour.title,
      suffix: `${tour.code} · HK$${tour.price} 起 · ${tour.duration}`,
      icon: 'i-lucide-map-pin',
      to: `/tour/${tour.id}`
    }))
  }
])

// --- 出發日期 ---
const todayDate = today(getLocalTimeZone())
const departureDate = ref<CalendarDate | undefined>()
const dateOpen = ref(false)
const dateFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric'
})
const dateLabel = computed(() =>
  departureDate.value
    ? dateFormatter.format(departureDate.value.toDate(getLocalTimeZone()))
    : '選擇出發日期'
)

// --- 分類 ---
const categoryOptions = ['全部', ...categories.map(c => c.name)]
const selectedCategory = ref('全部')
</script>

<style scoped>
.search-inner {
  background: #fff;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  padding: 20px;
  display: grid;
  grid-template-columns: 1.5fr 1fr 1fr auto;
  gap: 16px;
  align-items: end;
}

.search-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.search-field label {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-text-light);
}

.search-trigger {
  width: 100%;
  cursor: pointer;
}

/* CTA 用較深的綠色底，確保白色文字對比度 ≥ 4.5:1 */
.search-submit {
  background: #15803d;
  /* UButton 內層為 inline-flex，撐滿寬度後內容會貼左，這裡讓圖示＋文字置中 */
  justify-content: center;
}

.search-submit:hover {
  background: #166534;
}

.search-field :deep(.date-btn),
.search-field :deep(.search-submit) {
  width: 100%;
}

.search-field :deep(.date-btn) {
  justify-content: flex-start;
}

@media (max-width: 768px) {
  .search-inner {
    grid-template-columns: 1fr;
    padding: 16px;
    gap: 12px;
  }

  .search-submit {
    width: 100%;
  }
}
</style>
