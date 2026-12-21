<template>
  <section class="hero">
    <div class="hero-slides" @touchstart.passive="onTouchStart" @touchend.passive="onTouchEnd">
      <div
        v-for="(banner, idx) in banners"
        :key="banner.id"
        class="slide"
        :class="{ active: idx === current }"
      >
        <NuxtImg
          v-if="idx === current"
          :src="banner.image"
          :alt="banner.title"
          format="webp"
          :width="1536"
          :height="439"
          sizes="xs:100vw sm:100vw md:100vw lg:100vw xl:100vw xxl:100vw"
          loading="eager"
          fetchpriority="high"
          :preload="{ fetchPriority: 'high' }"
        />
      </div>

      <!-- 轮播指示器 -->
      <div class="indicators">
        <button
          v-for="(banner, idx) in banners"
          :key="banner.id"
          class="indicator"
          :class="{ active: idx === current }"
          :aria-label="banner.title"
          @click="current = idx"
        />
      </div>

      <!-- 上一張 / 下一張（左右垂直居中、透明背景） -->
      <button class="hero-nav hero-nav--prev" aria-label="上一張" @click="prev">
        <UIcon name="i-lucide-chevron-left" />
      </button>
      <button class="hero-nav hero-nav--next" aria-label="下一張" @click="next">
        <UIcon name="i-lucide-chevron-right" />
      </button>
    </div>

    <!-- 搜索面板（Nuxt UI） -->
    <div class="search-panel container">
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
        />
      </div>
    </div>

    <!-- Nuxt UI ContentSearch：全域搜尋指令面板 -->
    <UContentSearch
      v-model:search-term="keyword"
      :groups="searchGroups"
      :color-mode="false"
      title="搜尋行程"
      placeholder="搜尋目的地 / 行程 / 團號..."
    />
  </section>
</template>

<script setup lang="ts">
import { today, getLocalTimeZone, type CalendarDate } from '@internationalized/date'
import { banners, categories, tours } from '~/data/tours'

const current = ref(0)
let timer: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  timer = setInterval(() => {
    current.value = (current.value + 1) % banners.length
  }, 5000)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})

// 手動切換上一張 / 下一張
function prev() {
  current.value = (current.value - 1 + banners.length) % banners.length
}

function next() {
  current.value = (current.value + 1) % banners.length
}

// 移動端：支援左右滑動切換
let touchStartX = 0
function onTouchStart(e: TouchEvent) {
  touchStartX = e.changedTouches[0]?.clientX ?? 0
}
function onTouchEnd(e: TouchEvent) {
  const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX
  if (Math.abs(dx) < 40) return
  if (dx > 0) prev()
  else next()
}

// --- ContentSearch ---
const { open: searchOpen } = useContentSearch()
const keyword = ref('')

function openSearch() {
  searchOpen.value = true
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
.hero {
  position: relative;
}

.hero-slides {
  position: relative;
  width: 100%;
  /* 宽高按 banner 图片实际比例设定：
     carousel-1/4/5 为 9211×2480（≈3.71:1），carousel-2/3 为 1278×399、1616×502（≈3.2:1）
     取折中比例 3.5:1，兼顾两者、把裁切降到最低 */
  aspect-ratio: 3.5 / 1;
  overflow: hidden;
  background: #eef1f5;
}

.slide {
  position: absolute;
  inset: 0;
  opacity: 0;
  transition: opacity 0.8s ease;
}

.slide.active {
  opacity: 1;
}

.slide img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 20% center;
  display: block;
}

.indicators {
  position: absolute;
  bottom: 56px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 8px;
  z-index: 10;
}

.indicator {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
}

.indicator::before {
  content: '';
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.55);
  box-shadow: 0 0 4px rgba(0, 0, 0, 0.35);
  transition: var(--transition);
}

.indicator.active::before {
  width: 32px;
  border-radius: 5px;
  background: #fff;
}

/* 上一張 / 下一張：左右垂直居中、透明背景 */
.hero-nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 5rem;
  height: 5rem;
  padding: 0;
  border: none;
  background: transparent;
  color: #fff;
  font-size: 3.5rem;
  cursor: pointer;
  transition: var(--transition);
  filter: drop-shadow(0 1px 4px rgba(0, 0, 0, 0.45));
}

.hero-nav:hover {
  color: #11e079;
  transform: translateY(-50%) scale(1.08);
}

/* Nuxt Icon 以 Iconify CSS（span.iconify）渲染，尺寸需直接設定在 span 上 */
.hero-nav :deep(.iconify) {
  width: 3.5rem;
  height: 3.5rem;
}

.hero-nav--prev {
  left: 16px;
}

.hero-nav--next {
  right: 16px;
}

/* 首頁左側固定快捷邊欄（left 8px + 寬 88px）於 ≥1440px 出現，讓「上一張」避開它 */
@media (min-width: 1440px) {
  .hero-nav--prev {
    left: 112px;
  }
}

.search-panel {
  /* 保持在文档流内，位于 banner 下方，不再遮挡轮播图内容 */
  position: relative;
  z-index: 20;
  margin: 24px auto 0;
}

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
  /* 移動端：橫幅改為 16:9，取中央構圖，避免過矮變成細條 */
  .hero-slides {
    aspect-ratio: 16 / 9;
  }

  .slide img {
    object-position: center;
  }

  .indicators {
    bottom: 12px;
    gap: 6px;
  }

  .indicator {
    width: 44px;
    height: 44px;
  }

  .indicator::before {
    width: 8px;
    height: 8px;
  }

  .indicator.active::before {
    width: 24px;
  }

  .hero-nav {
    width: 3rem;
    height: 3rem;
    font-size: 1.75rem;
  }

  .hero-nav :deep(.iconify) {
    width: 1.75rem;
    height: 1.75rem;
  }

  .hero-nav--prev {
    left: 4px;
  }

  .hero-nav--next {
    right: 4px;
  }

  .search-panel {
    margin-top: 16px;
  }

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
