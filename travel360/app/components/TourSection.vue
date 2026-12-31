<template>
  <section class="tour-section section">
    <div class="container">
      <!-- 板块头部 -->
      <div class="tour-section__head">
        <h2 class="tour-section__title">{{ title }}</h2>

        <nav v-if="cities.length" class="tour-section__cities">
          <UButton
            icon="i-lucide-chevron-left"
            color="neutral"
            variant="ghost"
            size="sm"
            class="tour-section__arrow"
            aria-label="向左滾動"
            @click="scrollCities(-1)"
          />
          <div ref="cityTrackEl" class="tour-section__city-track">
            <UButton
              v-for="city in orderedCities"
              :key="city"
              :to="`/category?city=${city}`"
              :label="city"
              variant="link"
              color="neutral"
              size="sm"
              :class="['tour-section__city', { 'is-active': city === activeCity }]"
            />
          </div>
          <UButton
            icon="i-lucide-chevron-right"
            color="neutral"
            variant="ghost"
            size="sm"
            class="tour-section__arrow"
            aria-label="向右滾動"
            @click="scrollCities(1)"
          />
        </nav>

        <UButton
          :to="moreTo"
          :label="moreText"
          trailing-icon="i-lucide-chevron-right"
          class="tour-section__more"
        />
      </div>

      <!-- 产品网格 -->
      <div class="tour-section__grid">
        <ShortTourCard
          v-for="item in tours"
          :key="item.id"
          :tour="item"
          :editable="editable"
          :data-cms-item-kind="editable ? 'tour' : undefined"
          :data-cms-item-id="editable ? item.tourCode : undefined"
        />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { TourCardView } from '~/data/tours'

const props = withDefaults(
  defineProps<{
    title: string
    tours: TourCardView[]
    cities?: string[]
    activeCity?: string
    moreText?: string
    moreTo?: string
    /** 後台編輯器畫布模式：卡片帶 data-cms-item-* 標記與拖曳手柄 */
    editable?: boolean
  }>(),
  {
    cities: () => [],
    activeCity: '',
    moreText: '更多線路',
    moreTo: '/category',
    editable: false
  }
)

// 目前城市置頂（首頁短線以河源團作宣傳圖，故河源排第一）
const orderedCities = computed(() => {
  const active = props.activeCity
  if (active && props.cities.includes(active)) {
    return [active, ...props.cities.filter(city => city !== active)]
  }
  return props.cities
})

const cityTrackEl = ref<HTMLElement | null>(null)

// 點箭頭整行翻頁滾動
function scrollCities(dir: number) {
  const el = cityTrackEl.value
  if (!el) return
  el.scrollBy({ left: dir * el.clientWidth, behavior: 'smooth' })
}
</script>

<style scoped>
.tour-section__head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 20px;
  margin-bottom: 20px;
}

.tour-section__title {
  flex-shrink: 0;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-text);
}

/* 城市筛选：單行顯示 8 個，箭頭左右翻頁滾動 */
.tour-section__cities {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.tour-section__city-track {
  display: flex;
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  scroll-behavior: smooth;
  scrollbar-width: none;
}

.tour-section__city-track::-webkit-scrollbar {
  display: none;
}

.tour-section__city {
  flex: 0 0 12.5%;
  justify-content: center;
  font-size: 0.9375rem;
  color: var(--color-text-light);
  white-space: nowrap;
  transition: var(--transition);
}

.tour-section__city:hover {
  color: var(--color-primary);
}

.tour-section__city.is-active {
  color: var(--color-accent);
  font-weight: 600;
}

.tour-section__arrow {
  flex-shrink: 0;
}

/* 右侧深蓝色按钮 */
.tour-section__more {
  flex-shrink: 0;
  margin-left: auto;
  padding: 8px 16px;
  border-radius: var(--radius-sm);
  background: #15803d;
  color: #fff;
  font-size: 0.8125rem;
  font-weight: 600;
  white-space: nowrap;
  transition: var(--transition);
}

.tour-section__more:hover {
  background: #166534;
}

.tour-section__grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
}

@media (max-width: 1024px) {
  .tour-section__grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

/* 移動端：產品列表改為「橫向滑動列表」（1 行 × 8 張，左右滑動） */
@media (max-width: 768px) {
  .tour-section__grid {
    display: flex;
    gap: 12px;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    scroll-padding-inline: 16px;
    -webkit-overflow-scrolling: touch;
    /* 隱藏原生滾動條，靠觸屏滑動 */
    scrollbar-width: none;
    /* 破出容器左右內邊距：滑動時卡片可貼到屏幕邊緣，露出下一張提示可滑 */
    margin-inline: -16px;
    padding: 4px 16px 10px;
  }

  .tour-section__grid::-webkit-scrollbar {
    display: none;
  }

  /* 單張卡片寬度：一屏約 1.28 張，右側露出下一張 */
  .tour-section__grid > * {
    flex: 0 0 78%;
    scroll-snap-align: start;
  }

  /* 標題收斂為 2 行，令同一行的 8 張卡片高度一致且更緊湊 */
  .tour-section__grid :deep(.short-card__title) {
    line-clamp: 2;
    -webkit-line-clamp: 2;
  }
}

@media (max-width: 640px) {
  .tour-section__head {
    gap: 10px 16px;
  }

  .tour-section__cities {
    order: 3;
    flex-basis: 100%;
  }

  /* 窄屏不平均分配，讓每個城市按文字寬度自然滾動 */
  .tour-section__city {
    flex: 0 0 auto;
    padding: 0 12px;
  }
}
</style>
