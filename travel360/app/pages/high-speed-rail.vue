<template>
  <div class="rail-page">
    <!-- 頂部橫幅：標題 + 搜尋框（搜尋框沿用首頁搜尋面板元件） -->
    <section class="rail-hero">
      <NuxtImg
        class="rail-hero__bg"
        src="/images/rail-hero.webp"
        alt="高鐵系列"
        format="webp"
        :width="1376"
        :height="768"
        sizes="xs:100vw sm:100vw md:100vw lg:100vw xl:100vw xxl:100vw"
        loading="eager"
        fetchpriority="high"
        :preload="{ fetchPriority: 'high' }"
      />
      <div class="rail-hero__shade" aria-hidden="true" />

      <div class="rail-hero__inner">
        <div class="container rail-hero__content">
          <h1 class="rail-hero__title">高鐵系列</h1>
          <p class="rail-hero__subtitle">西九龍直達 · 純玩高鐵團 · 跨省深度遊</p>
          <div class="rail-hero__search">
            <TourSearchPanel />
          </div>
        </div>
      </div>
    </section>

    <!-- 推廣輪播 -->
    <section class="rail-section">
      <div class="container rail-viewport">
        <div ref="promoEl" class="rail-track rail-track--promo" @scroll.passive="updateBounds">
          <div v-for="promo in railPromos" :key="promo.id" class="promo-card">
            <NuxtImg
              :src="promo.image"
              :alt="promo.title"
              width="1280"
              height="720"
              sizes="xs:90vw sm:80vw md:60vw lg:50vw xl:50vw"
              loading="lazy"
            />
          </div>
        </div>

        <button
          v-show="!promoBounds.start"
          type="button"
          class="rail-arrow rail-arrow--prev"
          aria-label="上一組推廣"
          @click="scrollTrack(promoEl, -1)"
        >
          <UIcon name="i-lucide-chevron-left" />
        </button>
        <button
          v-show="!promoBounds.end"
          type="button"
          class="rail-arrow rail-arrow--next"
          aria-label="下一組推廣"
          @click="scrollTrack(promoEl, 1)"
        >
          <UIcon name="i-lucide-chevron-right" />
        </button>
      </div>
    </section>

    <!-- 旅遊360 推薦 -->
    <section class="rail-section">
      <div class="container">
        <h2 class="rail-section__title">旅遊360 推薦</h2>
      </div>

      <div class="container rail-viewport">
        <div ref="tourEl" class="rail-track rail-track--tour" @scroll.passive="updateBounds">
          <NuxtLink
            v-for="tour in railTours"
            :key="tour.id"
            :to="`/tour/${tour.id}`"
            class="rail-card"
          >
            <div class="rail-card__cover">
              <NuxtImg
                :src="tour.imageUrl"
                :alt="tour.title"
                width="640"
                height="473"
                sizes="xs:80vw sm:50vw md:33vw lg:320px"
                loading="lazy"
              />
            </div>

            <div class="rail-card__body">
              <p class="rail-card__status" :class="statusClass(tour.status)">
                <span class="rail-card__dot" aria-hidden="true" />
                {{ tour.status }}
                <span class="rail-card__date">{{ tour.nextDeparture }}</span>
              </p>

              <h3 class="rail-card__title">{{ tour.title }}</h3>

              <div class="rail-card__foot">
                <span class="rail-card__badge">{{ tour.badge }}</span>
                <p class="rail-card__price">
                  <strong>HK${{ tour.price.toLocaleString() }}</strong>
                  <span>起</span>
                </p>
              </div>
            </div>
          </NuxtLink>
        </div>

        <button
          v-show="!tourBounds.start"
          type="button"
          class="rail-arrow rail-arrow--prev"
          aria-label="上一組高鐵線路"
          @click="scrollTrack(tourEl, -1)"
        >
          <UIcon name="i-lucide-chevron-left" />
        </button>
        <button
          v-show="!tourBounds.end"
          type="button"
          class="rail-arrow rail-arrow--next"
          aria-label="下一組高鐵線路"
          @click="scrollTrack(tourEl, 1)"
        >
          <UIcon name="i-lucide-chevron-right" />
        </button>
      </div>
    </section>

    <!-- 常見問題（複用專案共用元件 FaqSection） -->
    <FaqSection class="rail-faq" title="常見問題" :groups="railFaqList" />
  </div>
</template>

<script setup lang="ts">
import { railPromos, railTours } from '~/data/tours'
import { railFaqGroups } from '~/data/faqs'

// 內容優先取 CMS 已發佈的 FAQ 分組（scope=rail），未初始化時回退內建問答
const { groups: railFaqList } = useCmsFaq('rail', railFaqGroups)

const siteUrl = String(useRuntimeConfig().public.siteUrl)

// ===== 橫向滾動軌道：箭頭翻頁 + 首尾自動隱藏 =====
const promoEl = ref<HTMLElement | null>(null)
const tourEl = ref<HTMLElement | null>(null)
const promoBounds = reactive({ start: true, end: false })
const tourBounds = reactive({ start: true, end: false })

function setBounds(el: HTMLElement | null, bounds: { start: boolean; end: boolean }) {
  if (!el) return
  bounds.start = el.scrollLeft <= 1
  bounds.end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
}

function updateBounds() {
  setBounds(promoEl.value, promoBounds)
  setBounds(tourEl.value, tourBounds)
}

function scrollTrack(el: HTMLElement | null, direction: 1 | -1) {
  if (!el) return
  el.scrollBy({ left: direction * el.clientWidth * 0.92, behavior: 'smooth' })
}

// 出發狀態配色：已成團（綠）／快將成團（橙）／尚餘少量（紅）
function statusClass(status: string) {
  if (status.includes('已成團')) return 'is-confirmed'
  if (status.includes('尚餘')) return 'is-limited'
  return 'is-pending'
}

onMounted(() => {
  nextTick(updateBounds)
  window.addEventListener('resize', updateBounds)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateBounds)
})

useHead({
  title: '高鐵系列 | 中國高鐵旅行團、純玩跨省線路 — 旅遊360',
  meta: [
    {
      name: 'description',
      content: '旅遊360 高鐵系列：西九龍直達桂林、貴州、重慶、長江三峽及越南下龍灣等高鐵旅行團，純玩不設自費，附出發日期與成團狀態，可即時 WhatsApp 報名。'
    }
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: jsonLdGraph([
        tourItemListSchema(siteUrl, '高鐵系列', railTours)
      ])
    }
  ]
})
</script>

<style scoped>
.rail-page {
  --rail-gap: 16px;

  background: var(--color-bg);
  padding-bottom: 64px;
}

/* ===== 頂部橫幅 ===== */
.rail-hero {
  position: relative;
  overflow: hidden;
  background: #10233d;
}

.rail-hero__bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 62%;
}

.rail-hero__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(6, 18, 36, 0.62) 0%,
    rgba(6, 18, 36, 0.28) 42%,
    rgba(6, 18, 36, 0.72) 100%
  );
}

.rail-hero__inner {
  position: relative;
  z-index: 1;
  padding: 104px 0 64px;
}

.rail-hero__content {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.rail-hero__title {
  font-size: 2.75rem;
  font-weight: 700;
  line-height: 1.25;
  color: #fff;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.35);
}

.rail-hero__subtitle {
  font-size: 1.0625rem;
  color: rgba(255, 255, 255, 0.85);
}

.rail-hero__search {
  margin-top: 24px;
}

/* ===== 區塊共用 ===== */
.rail-section {
  margin-top: 32px;
}

/* 常見問題區塊與上方推薦列表的間距 */
.rail-faq {
  margin-top: 48px;
}

.rail-section__title {
  margin-bottom: 20px;
  font-size: 1.625rem;
  font-weight: 700;
  color: var(--color-text);
}

.rail-viewport {
  position: relative;
}

.rail-track {
  display: flex;
  gap: var(--rail-gap);
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  padding-bottom: 4px;
  /* 隱藏原生滾動條，改用兩側箭頭翻頁 */
  scrollbar-width: none;
}

.rail-track::-webkit-scrollbar {
  display: none;
}

/* ===== 推廣輪播 ===== */
.rail-track--promo {
  aspect-ratio: auto;
}

.promo-card {
  flex: 0 0 calc((100% - var(--rail-gap)) / 2);
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: var(--radius-md);
  background: #eef1f5;
  scroll-snap-align: start;
}

.promo-card img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* ===== 推薦產品 ===== */
.rail-track--tour {
  align-items: stretch;
}

.rail-card {
  flex: 0 0 calc((100% - 3 * var(--rail-gap)) / 4);
  display: flex;
  flex-direction: column;
  scroll-snap-align: start;
  overflow: hidden;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  color: inherit;
  transition: var(--transition);
}

.rail-card:hover {
  border-color: #c4cbd6;
  box-shadow: var(--shadow-md);
}

.rail-card__cover {
  /* 封面圖沿用 1600×1183 的產品海報比例，不裁切圖上的團號與價格 */
  aspect-ratio: 1600 / 1183;
  background: #eef1f5;
}

.rail-card__cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.rail-card__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: 16px 18px 18px;
}

.rail-card__status {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
  font-size: 0.875rem;
  font-weight: 600;
}

.rail-card__dot {
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
}

.rail-card__status.is-confirmed {
  color: #15803d;
}

.rail-card__status.is-pending {
  color: #b45309;
}

.rail-card__status.is-limited {
  color: #c2410c;
}

.rail-card__date {
  font-weight: 400;
  color: var(--color-text-muted);
}

.rail-card__title {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-bottom: 14px;
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.55;
  color: var(--color-text);
}

.rail-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid var(--color-border-light);
}

.rail-card__badge {
  padding: 3px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-size: 0.8125rem;
  color: var(--color-text-light);
  white-space: nowrap;
}

.rail-card__price {
  display: flex;
  align-items: baseline;
  gap: 2px;
}

.rail-card__price strong {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-accent);
}

.rail-card__price span {
  font-size: 0.8125rem;
  color: var(--color-text-muted);
}

/* ===== 兩側翻頁箭頭 ===== */
.rail-arrow {
  position: absolute;
  top: 50%;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.96);
  color: var(--color-text);
  font-size: 1.25rem;
  box-shadow: var(--shadow-md);
  cursor: pointer;
  transform: translateY(-50%);
  transition: var(--transition);
}

.rail-arrow:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

/* Nuxt Icon 以 Iconify CSS（span.iconify）渲染，尺寸需直接設定在 span 上 */
.rail-arrow :deep(.iconify) {
  width: 1.25rem;
  height: 1.25rem;
}

.rail-arrow--prev {
  left: -20px;
}

.rail-arrow--next {
  right: -20px;
}

/* ===== 響應式 ===== */
@media (max-width: 1024px) {
  .rail-card {
    flex-basis: calc((100% - 2 * var(--rail-gap)) / 3);
  }

  .rail-arrow--prev {
    left: 4px;
  }

  .rail-arrow--next {
    right: 4px;
  }
}

@media (max-width: 960px) {
  .rail-hero__title {
    font-size: 2.25rem;
  }

  .rail-section__title {
    font-size: 1.5rem;
  }
}

@media (max-width: 768px) {
  .rail-page {
    padding-bottom: 40px;
  }

  .rail-hero__inner {
    padding: 56px 0 36px;
  }

  .rail-hero__title {
    font-size: 2rem;
  }

  .rail-hero__subtitle {
    font-size: 1rem;
  }

  .rail-hero__search {
    margin-top: 18px;
  }

  .rail-section {
    margin-top: 24px;
  }

  .rail-faq {
    margin-top: 32px;
  }

  .rail-section__title {
    margin-bottom: 14px;
    font-size: 1.375rem;
  }

  /* 移動端改為觸屏滑動，隱藏箭頭 */
  .rail-arrow {
    display: none;
  }

  .promo-card {
    flex-basis: 78%;
  }

  .rail-card {
    flex-basis: 68%;
  }
}

@media (max-width: 640px) {
  .rail-hero__inner {
    padding: 36px 0 28px;
  }

  .rail-card {
    flex-basis: 78%;
  }
}

@media (max-width: 480px) {
  .promo-card {
    flex-basis: 86%;
  }

  .rail-card {
    flex-basis: 84%;
  }
}
</style>
