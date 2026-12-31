<template>
  <div class="dest-hub">
    <!-- 刊頭：左文右圖的品牌扉頁 -->
    <header class="hub-hero">
      <div class="container">
        <UBreadcrumb :items="breadcrumbItems" class="hub-crumbs" />

        <div class="hub-hero__inner">
          <div class="hub-hero__content">
            <p class="hub-hero__eyebrow">
              <span class="hub-hero__eyebrow-line" aria-hidden="true" />
              旅遊目的地專題
            </p>
            <h1 class="hub-hero__title">去邊度玩？<br>先由目的地揀起</h1>
            <p class="hub-hero__lead">
              按目的地整理旅遊360 的中國長線、廣東短線、亞洲系列與精選長線旅行團，
              一次看清每個目的地的玩法特色、最佳出發季節、交通方式與可即時報名的行程。
            </p>

            <ul class="hub-hero__stats">
              <li>
                <strong>{{ destinations.length }}</strong>
                <span>個目的地</span>
              </li>
              <li>
                <strong>{{ destinationFilters.length - 1 }}</strong>
                <span>大主題分類</span>
              </li>
              <li>
                <strong>{{ totalTours }}</strong>
                <span>個精選行程</span>
              </li>
            </ul>
          </div>

          <figure class="hub-hero__media">
            <NuxtImg
              class="hub-hero__img"
              src="/images/destinations/guilin-hero.jpg"
              alt="桂林漓江山水與竹筏"
              format="webp"
              width="1600"
              height="900"
              sizes="(max-width: 1024px) 100vw, 540px"
              loading="eager"
              fetchpriority="high"
            />
            <figcaption class="hub-hero__caption">
              <span aria-hidden="true">—</span>
              廣西 · 桂林漓江
            </figcaption>
          </figure>
        </div>
      </div>
    </header>

    <!-- 分類篩選：底線頁籤（吸頂） -->
    <nav class="hub-tabs" aria-label="目的地分類篩選">
      <div class="container hub-tabs__inner">
        <button
          v-for="filter in destinationFilters"
          :key="filter.value"
          type="button"
          class="hub-tab"
          :class="{ 'is-active': activeFilter === filter.value }"
          :aria-pressed="activeFilter === filter.value"
          @click="activeFilter = filter.value"
        >
          {{ filter.label }}
          <sup class="hub-tab__count">{{ countOf(filter.value) }}</sup>
        </button>
      </div>
    </nav>

    <div class="container dest-body">
      <!-- 目的地索引 -->
      <ul v-if="filteredDestinations.length" class="hub-grid">
        <li v-for="(destination, index) in filteredDestinations" :key="destination.slug">
          <NuxtLink :to="`/destination/${destination.slug}`" class="hub-card">
            <div class="hub-card__cover">
              <NuxtImg
                :src="destination.image"
                :alt="`${destination.name}旅行團`"
                width="800"
                height="600"
                sizes="(max-width: 768px) 78vw, (max-width: 1100px) 46vw, 400px"
                loading="lazy"
              />
            </div>

            <div class="hub-card__body">
              <p class="hub-card__kicker">
                <span>{{ destinationCategoryNames[destination.category] }}</span>
                <span class="hub-card__no">{{ String(index + 1).padStart(2, '0') }}</span>
              </p>
              <h2 class="hub-card__name">
                {{ destination.name }}
                <span class="hub-card__name-en">{{ destination.nameEn }}</span>
              </h2>
              <p class="hub-card__tagline">{{ destination.tagline }}</p>
              <p class="hub-card__meta">
                <span>{{ cardMeta(destination) }}</span>
                <UIcon name="i-lucide-arrow-up-right" class="hub-card__go" />
              </p>
            </div>
          </NuxtLink>
        </li>
      </ul>

      <p v-else class="dest-empty">此分類暫無目的地，請選擇其他分類。</p>
    </div>

    
  </div>
</template>

<script setup lang="ts">
import type { BreadcrumbItem } from '@nuxt/ui'
import type { ResolvedDestinationListItem } from '~~/server/repositories/destination'
import {
  destinationCategoryNames,
  destinationFilters
} from '~/data/destinations'
import type { DestinationCategory } from '~/data/destinations'

const siteUrl = String(useRuntimeConfig().public.siteUrl)

// 內容優先取 CMS 已發佈的目的地清單，未初始化時回退內建資料
const { destinations } = useCmsDestinations()

const breadcrumbItems: BreadcrumbItem[] = [
  { label: '首頁', to: '/' },
  { label: '目的地專題' }
]

const activeFilter = ref<DestinationCategory | 'all'>('all')

const filteredDestinations = computed(() =>
  activeFilter.value === 'all'
    ? destinations.value
    : destinations.value.filter(destination => destination.category === activeFilter.value)
)

const totalTours = computed(() =>
  destinations.value.reduce((sum, destination) => sum + destination.tourCount, 0)
)

function countOf(value: DestinationCategory | 'all'): number {
  return value === 'all'
    ? destinations.value.length
    : destinations.value.filter(destination => destination.category === value).length
}

/** 卡片底部資訊：有行程顯示行程數，否則退回亮點數 */
function cardMeta(destination: ResolvedDestinationListItem): string {
  return destination.tourCount > 0
    ? `共 ${destination.tourCount} 個精選行程`
    : `${destination.highlightsCount} 個必去亮點`
}

// 關鍵詞群：以站內目的地為基礎延伸長尾詞
const hotKeywords = computed(() => {
  const base = destinations.value.slice(0, 10).map(destination => `${destination.name}旅行團`)
  return [...base, '廣東短線', '中國長線', '亞洲系列', '高鐵團', '溫泉團']
})

// 目的地清單（ItemList）：對應頁面上實際顯示的目的地卡片
const destinationListSchema = computed(() => ({
  '@type': 'ItemList',
  name: '旅遊360 目的地專題',
  numberOfItems: filteredDestinations.value.length,
  itemListElement: filteredDestinations.value.map((destination, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: `${destination.name}旅行團`,
    url: absoluteUrl(siteUrl, `/destination/${destination.slug}`)
  }))
}))

useHead(() => ({
  title: '目的地專題 | 旅遊360 旅行團目的地指南',
  meta: [
    {
      name: 'description',
      content: '旅遊360 目的地專題：廣州、深圳、河源、江門、惠州、桂林、北京、越南、日本、韓國等熱門目的地，整理旅行團行程、最佳旅遊季節、交通方式與長尾玩法關鍵詞。'
    },
    {
      name: 'keywords',
      content: '目的地專題,旅遊目的地,廣東短線,中國長線,亞洲系列,旅行團目的地,香港出發旅行團'
    }
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: jsonLdGraph([
        breadcrumbSchema(siteUrl, breadcrumbItems),
        destinationListSchema.value
      ])
    }
  ]
}))
</script>

<style scoped>
.dest-hub {
  background: var(--color-bg-white);
}

/* 頁尾上方 80px 外距會露出 body 灰底，這裡補白底與頁尾無縫銜接 */
.dest-hub::after {
  content: '';
  display: block;
  height: 80px;
  margin-bottom: -80px;
  background: var(--color-bg-white);
}

/* ===== 刊頭 ===== */
.hub-hero {
  background: var(--color-bg-white);
  border-bottom: 1px solid var(--color-border);
}

.hub-crumbs {
  padding-top: 28px;
}

.hub-hero__inner {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 500px;
  align-items: center;
  gap: 64px;
  padding: 32px 0 56px;
}

.hub-hero__eyebrow {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: var(--color-text-light);
}

.hub-hero__eyebrow-line {
  width: 32px;
  height: 2px;
  background: var(--color-primary);
}

.hub-hero__title {
  margin-top: 18px;
  font-size: clamp(2.25rem, 3.4vw, 3rem);
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.02em;
  color: var(--color-text);
}

.hub-hero__lead {
  max-width: 520px;
  margin-top: 18px;
  font-size: 1rem;
  line-height: 1.9;
  color: var(--color-text-light);
}

.hub-hero__stats {
  display: flex;
  gap: 40px;
  margin-top: 28px;
  padding-top: 22px;
  border-top: 1px solid var(--color-border);
}

.hub-hero__stats li {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.hub-hero__stats strong {
  font-size: 1.375rem;
  font-weight: 800;
  line-height: 1.2;
  color: var(--color-primary);
}

.hub-hero__stats span {
  font-size: 0.75rem;
  color: var(--color-text-light);
}

.hub-hero__media {
  margin: 0;
}

.hub-hero__img {
  display: block;
  width: 100%;
  height: 400px;
  object-fit: cover;
  border-radius: var(--radius-lg);
}

.hub-hero__caption {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  color: var(--color-text-light);
}

.hub-hero__caption span {
  color: var(--color-primary);
}

/* ===== 分類頁籤（吸頂） ===== */
.hub-tabs {
  position: sticky;
  top: var(--header-height);
  z-index: 20;
  background: var(--color-bg-white);
  border-bottom: 1px solid var(--color-border);
}

.hub-tabs__inner {
  display: flex;
  align-items: stretch;
  gap: 36px;
  height: 58px;
}

.hub-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0;
  border: 0;
  background: none;
  font-family: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-text-light);
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.25s ease;
}

.hub-tab::after {
  content: '';
  position: absolute;
  right: 0;
  bottom: -1px;
  left: 0;
  height: 2px;
  background: var(--color-primary);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.3s ease;
}

.hub-tab:hover {
  color: var(--color-text);
}

.hub-tab.is-active {
  color: var(--color-text);
}

.hub-tab.is-active::after {
  transform: scaleX(1);
}

.hub-tab__count {
  font-size: 0.625rem;
  font-weight: 500;
  line-height: 1;
  color: var(--color-text-muted);
}

/* ===== 主體 ===== */
.dest-body {
  padding-top: 40px;
  padding-bottom: 56px;
}

/* ===== 目的地索引 ===== */
.hub-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  column-gap: 32px;
  row-gap: 44px;
}

.hub-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  color: inherit;
}

.hub-card__cover {
  aspect-ratio: 4 / 3;
  background: #eceeed;
  border-radius: var(--radius-sm);
  overflow: hidden;
}

.hub-card__cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.6s cubic-bezier(0.2, 0.6, 0.2, 1);
}

.hub-card:hover .hub-card__cover img {
  transform: scale(1.04);
}

.hub-card__body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 16px 2px 0;
}

.hub-card__kicker {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--color-primary);
}

.hub-card__no {
  font-weight: 500;
  letter-spacing: 0.04em;
  color: var(--color-text-muted);
}

.hub-card__name {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.3;
  color: var(--color-text);
  transition: color 0.25s ease;
}

.hub-card:hover .hub-card__name {
  color: var(--color-primary);
}

.hub-card__name-en {
  font-size: 0.6875rem;
  font-weight: 500;
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
}

.hub-card__tagline {
  margin-top: 8px;
  margin-bottom: 14px;
  font-size: 0.8125rem;
  line-height: 1.75;
  color: var(--color-text-light);
}

.hub-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--color-border-light);
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-text);
}

.hub-card__go {
  color: var(--color-text-muted);
  transition: transform 0.3s ease, color 0.3s ease;
}

.hub-card:hover .hub-card__go {
  color: var(--color-primary);
  transform: translate(2px, -2px);
}

.dest-empty {
  padding: 64px 0;
  text-align: center;
  font-size: 0.875rem;
  color: var(--color-text-muted);
}

/* ===== 關鍵詞群 ===== */
.hub-keywords {
  border-top: 1px solid var(--color-border);
}

.hub-keywords__inner {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  gap: 24px;
  padding-top: 26px;
  padding-bottom: 34px;
}

.hub-keywords__title {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--color-text-light);
}

.hub-keywords__list {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
}

.hub-keywords__list li {
  font-size: 0.75rem;
  line-height: 1.9;
  color: var(--color-text-light);
}

.hub-keywords__list li + li::before {
  content: '·';
  margin: 0 10px;
  color: #c5cdd6;
}

/* ===== 響應式 ===== */
@media (max-width: 1100px) {
  .hub-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 26px;
    row-gap: 38px;
  }
}

@media (max-width: 1024px) {
  .hub-hero__inner {
    grid-template-columns: 1fr;
    gap: 28px;
    padding: 24px 0 36px;
  }

  .hub-hero__media {
    max-width: 560px;
  }

  .hub-hero__img {
    height: 280px;
  }
}

@media (max-width: 768px) {
  .hub-crumbs {
    padding-top: 20px;
  }

  .hub-hero__inner {
    padding: 20px 0 28px;
  }

  .hub-hero__eyebrow {
    gap: 10px;
    font-size: 0.6875rem;
    letter-spacing: 0.14em;
  }

  .hub-hero__eyebrow-line {
    width: 24px;
  }

  .hub-hero__title {
    margin-top: 14px;
    font-size: 1.75rem;
  }

  .hub-hero__lead {
    margin-top: 14px;
    font-size: 0.9375rem;
    line-height: 1.85;
  }

  .hub-hero__stats {
    justify-content: space-between;
    gap: 12px;
    margin-top: 22px;
    padding-top: 18px;
  }

  .hub-hero__stats strong {
    font-size: 1.125rem;
  }

  .hub-hero__stats span {
    font-size: 0.6875rem;
  }

  .hub-hero__img {
    height: 200px;
  }

  .hub-tabs {
    top: var(--header-height-mobile);
  }

  .hub-tabs__inner {
    gap: 26px;
    height: 52px;
    /* 破出容器左右內邊距：頁籤可橫向滑動並貼近屏幕邊緣 */
    margin-inline: -16px;
    padding: 0 16px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .hub-tabs__inner::-webkit-scrollbar {
    display: none;
  }

  .hub-tab {
    flex: 0 0 auto;
    font-size: 0.8125rem;
  }

  .dest-body {
    padding-top: 28px;
    padding-bottom: 36px;
  }

  /* 移動端：目的地索引改為橫向滑動列表（一屏約 1.28 張，右側露出下一張） */
  .hub-grid {
    display: flex;
    gap: 14px;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    scroll-padding-inline: 16px;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    margin-inline: -16px;
    padding: 0 16px 10px;
  }

  .hub-grid::-webkit-scrollbar {
    display: none;
  }

  .hub-grid > li {
    flex: 0 0 78%;
    scroll-snap-align: start;
  }

  .hub-card__name {
    font-size: 1.125rem;
  }

  .hub-keywords__inner {
    grid-template-columns: 1fr;
    gap: 10px;
    padding-top: 22px;
    padding-bottom: 26px;
  }
}

/* 大螢幕（75% 視口 > 容器上限 1280px 時）：內容區與頂部導航同寬 */
@media (min-width: 1707px) {
  .dest-hub .container {
    width: 75%;
    max-width: none;
    padding: 0;
  }
}
</style>
