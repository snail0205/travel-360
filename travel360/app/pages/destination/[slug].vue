<template>
  <div v-if="destination" class="dest-detail">
    <!-- 刊頭：文字在上、大圖在下 -->
    <header class="dest-head">
      <div class="container">
        <UBreadcrumb :items="breadcrumbItems" class="dest-crumbs" />

        <div class="dest-head__content">
          <p class="dest-head__eyebrow">
            <span class="dest-head__eyebrow-line" aria-hidden="true" />
            {{ destinationCategoryNames[destination.category] }}
          </p>

          <h1 class="dest-head__title">
            {{ destination.name }}旅行團
            <span class="dest-head__title-en">{{ destination.nameEn }}</span>
          </h1>

          <p class="dest-head__tagline">{{ destination.tagline }}</p>

          <div class="dest-head__actions">
            <NuxtLink :to="`/category?cat=${destination.category}`" class="btn btn-primary">
              查看同類行程
              <UIcon name="i-lucide-arrow-right" />
            </NuxtLink>
            <a :href="whatsappHref" target="_blank" rel="noopener" class="dest-head__wa">
              <NuxtImg src="/images/whatsapp.webp" alt="" width="40" height="40" sizes="22px" loading="lazy" />
              WhatsApp 查詢
            </a>
          </div>
        </div>

        <figure class="dest-head__media">
          <NuxtImg
            class="dest-head__img"
            :src="heroImage"
            :alt="`${destination.name}旅遊風景`"
            format="webp"
            width="1600"
            height="900"
            sizes="100vw"
            loading="eager"
            fetchpriority="high"
          />
        </figure>
      </div>
    </header>

    <!-- 快速資訊 -->
    <div class="dest-facts">
      <div class="container">
        <ul class="dest-facts__list">
          <li v-for="fact in destination.facts" :key="fact.label">
            <span class="dest-facts__label">{{ fact.label }}</span>
            <span class="dest-facts__value">{{ fact.value }}</span>
          </li>
        </ul>
      </div>
    </div>

    <!-- 區塊錨點導航 -->
    <nav class="dest-anchors" aria-label="頁內導航">
      <div class="container dest-anchors__inner">
        <a href="#intro">簡介</a>
        <a href="#highlights">必去亮點</a>
        <a v-if="tours.length" href="#tours">精選行程</a>
        <a v-if="destination.gallery?.length" href="#gallery">景點圖集</a>
        <a href="#info">出發前資訊</a>
        <a v-if="destination.faqs.length" href="#faq">常見問題</a>
      </div>
    </nav>

    <div class="container dest-main">
      <!-- 導語 -->
      <section id="intro" class="dest-section">
        <h2 class="dest-h2">{{ destination.name }}旅遊簡介</h2>
        <p v-for="(paragraph, i) in destination.intro" :key="i" class="dest-p">{{ paragraph }}</p>
      </section>

      <!-- 必去亮點 -->
      <section id="highlights" class="dest-section">
        <h2 class="dest-h2">{{ destination.name }}必去亮點</h2>
        <div class="dest-highlights">
          <article v-for="(highlight, i) in destination.highlights" :key="highlight.title" class="dest-highlight">
            <span class="dest-highlight__no">{{ String(i + 1).padStart(2, '0') }}</span>
            <div class="dest-highlight__body">
              <h3 class="dest-highlight__title">{{ highlight.title }}</h3>
              <p class="dest-highlight__desc">{{ highlight.desc }}</p>
            </div>
          </article>
        </div>
      </section>

      <!-- 精選行程 -->
      <section id="tours" class="dest-section">
        <h2 class="dest-h2">{{ destination.name }}精選行程</h2>
        <p class="dest-section__lead">以下行程均可在旅遊360 即時查詢及報名，價格為每位參考價。</p>

        <ul v-if="tours.length" class="tour-list">
          <li v-for="tour in tours" :key="tour.id">
            <NuxtLink :to="`/tour/${tour.id}`" class="tour-card">
              <div class="tour-card__cover">
                <NuxtImg
                  :src="tour.imageUrl"
                  :alt="tour.title"
                  width="400"
                  height="300"
                  sizes="(max-width: 640px) 90vw, 240px"
                  loading="lazy"
                />
              </div>
              <div class="tour-card__body">
                <h3 class="tour-card__title">{{ tour.title }}</h3>
                <p class="tour-card__meta">{{ tour.days }}天 · {{ tour.departureSchedule }}</p>
                <p class="tour-card__price">
                  <strong>HK${{ tour.price.toLocaleString() }}</strong>
                  <span>/位起</span>
                </p>
              </div>
            </NuxtLink>
          </li>
        </ul>

        <p v-else class="dest-empty">
          此目的地的行程陸續上架中，歡迎
          <a :href="whatsappHref" target="_blank" rel="noopener">WhatsApp 查詢</a>
          最新出發安排。
        </p>
      </section>

      <!-- 圖集 -->
      <section v-if="destination.gallery?.length" id="gallery" class="dest-section">
        <h2 class="dest-h2">{{ destination.name }}景點圖集</h2>
        <div class="dest-gallery">
          <NuxtImg
            v-for="(image, i) in destination.gallery"
            :key="image"
            :src="image"
            :alt="`${destination.name}旅遊景點 ${i + 1}`"
            width="600"
            height="450"
            sizes="(max-width: 640px) 78vw, 300px"
            loading="lazy"
          />
        </div>
      </section>

      <!-- 最佳季節 + 交通 -->
      <section id="info" class="dest-section">
        <h2 class="dest-h2">出發前資訊</h2>
        <div class="dest-info">
          <article class="dest-info__item">
            <h3 class="dest-info__title">
              <UIcon name="i-lucide-sun" />
              最佳旅遊季節
            </h3>
            <p class="dest-info__text">{{ destination.bestTime }}</p>
          </article>

          <article class="dest-info__item">
            <h3 class="dest-info__title">
              <UIcon name="i-lucide-train-front" />
              交通方式
            </h3>
            <ul class="dest-info__list">
              <li v-for="item in destination.transport" :key="item">{{ item }}</li>
            </ul>
          </article>
        </div>
      </section>

      <!-- 常見問題 -->
      <section v-if="destination.faqs.length" id="faq" class="dest-section">
        <h2 class="dest-h2">{{ destination.name }}旅行團常見問題</h2>
        <UAccordion
          :items="faqItems"
          :ui="{
            root: 'dest-accordion',
            item: 'dest-accordion__item',
            trigger: 'dest-accordion__trigger',
            label: 'dest-accordion__label',
            body: 'dest-accordion__body'
          }"
        />
      </section>

      <!-- 相關攻略 -->
      <section v-if="relatedGuides.length" class="dest-section">
        <h2 class="dest-h2">相關旅遊攻略</h2>
        <ul class="guide-list">
          <li v-for="guide in relatedGuides" :key="guide.id">
            <NuxtLink :to="`/guide/${guide.id}`" class="guide-card">
              <div class="guide-card__cover">
                <NuxtImg
                  :src="guide.imageUrl"
                  :alt="guide.title"
                  width="400"
                  height="260"
                  sizes="(max-width: 768px) 78vw, 320px"
                  loading="lazy"
                />
              </div>
              <div class="guide-card__body">
                <h3 class="guide-card__title">{{ guide.title }}</h3>
                <p class="guide-card__summary">{{ guide.summary }}</p>
              </div>
            </NuxtLink>
          </li>
        </ul>
      </section>

      <!-- 相關目的地 -->
      <section v-if="relatedDestinations.length" class="dest-section">
        <h2 class="dest-h2">同系列目的地</h2>
        <ul class="related-list">
          <li v-for="item in relatedDestinations" :key="item.slug">
            <NuxtLink :to="`/destination/${item.slug}`" class="related-card">
              <NuxtImg
                :src="item.image"
                :alt="`${item.name}旅行團`"
                width="300"
                height="200"
                sizes="(max-width: 768px) 78vw, 220px"
                loading="lazy"
              />
              <div class="related-card__body">
                <strong>{{ item.name }}</strong>
                <span>{{ item.nameEn }}</span>
              </div>
            </NuxtLink>
          </li>
        </ul>
      </section>
    </div>
  </div>

  <!-- 未找到 -->
  <div v-else class="dest-not-found">
    <div class="container">
      <h1>目的地不存在</h1>
      <p>你瀏覽的目的地專題可能已被移除或網址有誤。</p>
      <NuxtLink to="/destination" class="btn btn-primary">返回目的地專題</NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { BreadcrumbItem, AccordionItem } from '@nuxt/ui'
import {
  destinations,
  destinationCategoryNames,
  getDestinationBySlug,
  getDestinationTours,
  getDestinationGuides
} from '~/data/destinations'

const siteUrl = String(useRuntimeConfig().public.siteUrl)

const whatsappHref =
  'https://api.whatsapp.com/send/?phone=85267374688&text=%E4%BD%A0%E5%A5%BD%EF%BC%8C%E6%88%91%E8%A6%81%E8%AB%AE%E8%A9%A2&type=phone_number&app_absent=0'

const route = useRoute()
const slug = computed(() => route.params.slug as string)
const destination = computed(() => getDestinationBySlug(slug.value))

const heroImage = computed(() =>
  destination.value ? destination.value.hero ?? destination.value.image : ''
)

const tours = computed(() => (destination.value ? getDestinationTours(destination.value) : []))
const relatedGuides = computed(() => (destination.value ? getDestinationGuides(destination.value) : []))

const relatedDestinations = computed(() => {
  if (!destination.value) return []
  return destinations
    .filter(item => item.category === destination.value!.category && item.slug !== destination.value!.slug)
    .slice(0, 4)
})

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
  { label: '首頁', to: '/' },
  { label: '目的地專題', to: '/destination' },
  { label: destination.value ? `${destination.value.name}旅行團` : '目的地詳情' }
])

const faqItems = computed<AccordionItem[]>(() =>
  (destination.value?.faqs ?? []).map(faq => ({ label: faq.q, content: faq.a }))
)

// 結構化資料：麵包屑 + 行程清單 + 目的地 + 常見問題
const faqPageSchema = computed(() => ({
  '@type': 'FAQPage',
  mainEntity: (destination.value?.faqs ?? []).map(faq => ({
    '@type': 'Question',
    name: faq.q,
    acceptedAnswer: { '@type': 'Answer', text: faq.a }
  }))
}))

const touristDestinationSchema = computed(() => {
  const item = destination.value
  if (!item) return {}
  return {
    '@type': 'TouristDestination',
    name: `${item.name}旅行團`,
    description: item.summary,
    url: absoluteUrl(siteUrl, `/destination/${item.slug}`),
    image: absoluteUrl(siteUrl, heroImage.value),
    touristType: item.keywords,
    includesAttraction: item.highlights.map(highlight => ({
      '@type': 'TouristAttraction',
      name: highlight.title,
      description: highlight.desc
    }))
  }
})

useHead(() => {
  const item = destination.value
  return {
    title: item
      ? `${item.name}旅行團 | 旅遊360 目的地專題`
      : '目的地不存在 | 旅遊360',
    meta: [
      {
        name: 'description',
        content: item?.summary ?? '旅遊360 目的地專題。'
      },
      ...(item ? [{ name: 'keywords', content: item.keywords.join(',') }] : [])
    ],
    script: [
      {
        type: 'application/ld+json',
        innerHTML: jsonLdGraph([
          breadcrumbSchema(siteUrl, breadcrumbItems.value),
          touristDestinationSchema.value,
          ...(tours.value.length ? [tourItemListSchema(siteUrl, `${item?.name ?? ''}精選行程`, tours.value)] : []),
          ...(item?.faqs.length ? [faqPageSchema.value] : [])
        ])
      }
    ]
  }
})
</script>

<style scoped>
.dest-detail {
  background: var(--color-bg-white);
}

/* 頁尾上方 80px 外距會露出 body 灰底，這裡補白底與頁尾無縫銜接 */
.dest-detail::after {
  content: '';
  display: block;
  height: 80px;
  margin-bottom: -80px;
  background: var(--color-bg-white);
}

/* ===== 刊頭 ===== */
.dest-crumbs {
  padding-top: 28px;
}

.dest-head__content {
  max-width: 880px;
  padding: 28px 0 34px;
}

.dest-head__eyebrow {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: var(--color-text-light);
}

.dest-head__eyebrow-line {
  width: 32px;
  height: 2px;
  background: var(--color-primary);
}

.dest-head__title {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 16px;
  font-size: clamp(2.25rem, 3.6vw, 3rem);
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.02em;
  color: var(--color-text);
}

.dest-head__title-en {
  font-size: 1rem;
  font-weight: 500;
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
}

.dest-head__tagline {
  margin-top: 16px;
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 1.7;
  color: var(--color-text-light);
}

.dest-head__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 20px;
  margin-top: 26px;
}

.dest-head__actions .btn :deep(.iconify) {
  width: 1.1em;
  height: 1.1em;
}

.dest-head__wa {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-text);
  transition: var(--transition);
}

.dest-head__wa:hover {
  color: var(--color-success);
}

.dest-head__wa img {
  width: 22px;
  height: 22px;
  object-fit: contain;
}

.dest-head__media {
  margin: 0;
}

.dest-head__img {
  display: block;
  width: 100%;
  height: 480px;
  object-fit: cover;
  border-radius: var(--radius-sm);
  background: #eceeed;
}

/* ===== 快速資訊 ===== */
.dest-facts {
  margin-top: 32px;
  border-bottom: 1px solid var(--color-border);
}

.dest-facts__list {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  padding-bottom: 26px;
}

.dest-facts__list li {
  padding: 0 26px;
  border-left: 1px solid var(--color-border-light);
}

.dest-facts__list li:first-child {
  padding-left: 0;
  border-left: 0;
}

.dest-facts__label {
  display: block;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--color-text-muted);
}

.dest-facts__value {
  display: block;
  margin-top: 8px;
  font-size: 0.9375rem;
  font-weight: 700;
  line-height: 1.5;
  color: var(--color-text);
}

/* ===== 錨點導航（底線頁籤） ===== */
.dest-anchors {
  position: sticky;
  top: var(--header-height);
  z-index: 20;
  background: var(--color-bg-white);
  border-bottom: 1px solid var(--color-border);
}

.dest-anchors__inner {
  display: flex;
  align-items: stretch;
  gap: 32px;
  height: 56px;
}

.dest-anchors a {
  position: relative;
  display: inline-flex;
  align-items: center;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-text-light);
  white-space: nowrap;
  transition: color 0.25s ease;
}

.dest-anchors a::after {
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

.dest-anchors a:hover {
  color: var(--color-text);
}

.dest-anchors a:hover::after {
  transform: scaleX(1);
}

/* ===== 主體 ===== */
.dest-main {
  padding-bottom: 56px;
}

.dest-section {
  margin-top: 44px;
  padding-top: 32px;
  border-top: 1px solid var(--color-border-light);
  scroll-margin-top: calc(var(--header-height) + 68px);
}

.dest-section:first-child {
  border-top: 0;
}

.dest-h2 {
  font-size: 1.375rem;
  font-weight: 700;
  line-height: 1.5;
  color: var(--color-text);
}

.dest-section__lead {
  margin-top: 10px;
  font-size: 0.8125rem;
  color: var(--color-text-muted);
}

.dest-p {
  max-width: 960px;
  margin-top: 14px;
  font-size: 0.9375rem;
  line-height: 1.95;
  color: var(--color-text);
  text-align: justify;
}

.dest-empty {
  margin-top: 16px;
  font-size: 0.875rem;
  color: var(--color-text-muted);
}

.dest-empty a {
  color: var(--color-primary);
  font-weight: 600;
}

/* ===== 亮點（細線分隔的編輯式列表） ===== */
.dest-highlights {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 40px;
  margin-top: 16px;
}

.dest-highlight {
  display: flex;
  gap: 18px;
  padding: 22px 0;
  border-top: 1px solid var(--color-border);
}

.dest-highlight__no {
  flex-shrink: 0;
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  line-height: 1.6;
  color: var(--color-primary);
}

.dest-highlight__title {
  font-size: 0.9375rem;
  font-weight: 700;
  line-height: 1.5;
  color: var(--color-text);
}

.dest-highlight__desc {
  margin-top: 8px;
  font-size: 0.8125rem;
  line-height: 1.85;
  color: var(--color-text-light);
}

/* ===== 行程列表 ===== */
.tour-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  margin-top: 18px;
}

.tour-card {
  display: flex;
  gap: 16px;
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-bg-white);
  color: inherit;
  transition: var(--transition);
}

.tour-card:hover {
  border-color: var(--color-primary);
}

.tour-card__cover {
  flex-shrink: 0;
  width: 132px;
  aspect-ratio: 4 / 3;
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: #eef1f5;
}

.tour-card__cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.6s cubic-bezier(0.2, 0.6, 0.2, 1);
}

.tour-card:hover .tour-card__cover img {
  transform: scale(1.04);
}

.tour-card__body {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.tour-card__title {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.5;
  color: var(--color-text);
  transition: color 0.25s ease;
}

.tour-card:hover .tour-card__title {
  color: var(--color-primary);
}

.tour-card__meta {
  margin-top: 6px;
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.tour-card__price {
  display: flex;
  align-items: baseline;
  gap: 2px;
  margin-top: auto;
  padding-top: 8px;
}

.tour-card__price strong {
  font-size: 1.125rem;
  font-weight: 800;
  color: var(--color-accent);
}

.tour-card__price span {
  font-size: 0.6875rem;
  color: var(--color-text-muted);
}

/* ===== 圖集 ===== */
.dest-gallery {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-top: 18px;
}

.dest-gallery img {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  border-radius: var(--radius-sm);
  background: #eef1f5;
}

/* ===== 出發前資訊 ===== */
.dest-info {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 40px;
  margin-top: 16px;
}

.dest-info__item {
  padding-top: 22px;
  border-top: 1px solid var(--color-border);
}

.dest-info__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--color-text);
}

.dest-info__title :deep(svg) {
  width: 1.1em;
  height: 1.1em;
  color: var(--color-primary);
}

.dest-info__text {
  margin-top: 10px;
  font-size: 0.875rem;
  line-height: 1.9;
  color: var(--color-text-light);
}

.dest-info__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 10px;
}

.dest-info__list li {
  position: relative;
  padding-left: 18px;
  font-size: 0.875rem;
  line-height: 1.85;
  color: var(--color-text-light);
}

.dest-info__list li::before {
  content: '';
  position: absolute;
  left: 2px;
  top: 11px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color-primary);
}

/* ===== 常見問題 ===== */
.dest-accordion {
  margin-top: 8px;
}

.dest-accordion :deep(.dest-accordion__item) {
  border-bottom: 1px solid var(--color-border);
}

.dest-accordion :deep(.dest-accordion__trigger) {
  padding: 18px 0;
}

.dest-accordion :deep(.dest-accordion__label) {
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.6;
  color: var(--color-text);
}

.dest-accordion :deep(.dest-accordion__body) {
  padding: 0 0 18px;
  font-size: 0.8125rem;
  line-height: 1.85;
  color: var(--color-text-light);
}

/* ===== 相關攻略 ===== */
.guide-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  column-gap: 28px;
  row-gap: 32px;
  margin-top: 18px;
}

.guide-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  color: inherit;
}

.guide-card__cover {
  aspect-ratio: 16 / 10;
  border-radius: var(--radius-sm);
  background: #eef1f5;
  overflow: hidden;
}

.guide-card__cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.6s cubic-bezier(0.2, 0.6, 0.2, 1);
}

.guide-card:hover .guide-card__cover img {
  transform: scale(1.04);
}

.guide-card__body {
  padding-top: 14px;
}

.guide-card__title {
  font-size: 0.9375rem;
  font-weight: 700;
  line-height: 1.5;
  color: var(--color-text);
  transition: color 0.25s ease;
}

.guide-card:hover .guide-card__title {
  color: var(--color-primary);
}

.guide-card__summary {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-top: 8px;
  font-size: 0.75rem;
  line-height: 1.75;
  color: var(--color-text-muted);
}

/* ===== 相關目的地 ===== */
.related-list {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  column-gap: 22px;
  row-gap: 26px;
  margin-top: 18px;
}

.related-card {
  display: flex;
  flex-direction: column;
  color: inherit;
}

.related-card img {
  display: block;
  width: 100%;
  aspect-ratio: 3 / 2;
  object-fit: cover;
  border-radius: var(--radius-sm);
  background: #eef1f5;
  transition: transform 0.6s cubic-bezier(0.2, 0.6, 0.2, 1);
}

.related-card:hover img {
  transform: scale(1.04);
}

.related-card__body {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding-top: 12px;
}

.related-card__body strong {
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-text);
  transition: color 0.25s ease;
}

.related-card:hover .related-card__body strong {
  color: var(--color-primary);
}

.related-card__body span {
  font-size: 0.6875rem;
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
}

/* ===== 關鍵詞 ===== */
.keyword-list {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  margin-top: 14px;
}

.keyword-list li {
  font-size: 0.8125rem;
  line-height: 1.9;
  color: var(--color-text-light);
}

.keyword-list li + li::before {
  content: '·';
  margin: 0 10px;
  color: #c5cdd6;
}

/* ===== 未找到 ===== */
.dest-not-found {
  padding: 120px 0;
  text-align: center;
}

.dest-not-found h1 {
  font-size: 2rem;
  margin-bottom: 12px;
}

.dest-not-found p {
  margin-bottom: 24px;
  color: var(--color-text-muted);
}

/* ===== 響應式 ===== */
@media (max-width: 1024px) {
  .dest-head__img {
    height: 360px;
  }

  .dest-facts__list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: 22px;
  }

  .dest-facts__list li {
    padding: 0 20px;
  }

  /* 每列第一項（第 1、3 個）不帶左分隔線 */
  .dest-facts__list li:nth-child(odd) {
    padding-left: 0;
    border-left: 0;
  }

  .guide-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .related-list {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .dest-crumbs {
    padding-top: 20px;
  }

  .dest-head__content {
    padding: 20px 0 24px;
  }

  .dest-head__eyebrow {
    gap: 10px;
    font-size: 0.6875rem;
    letter-spacing: 0.14em;
  }

  .dest-head__eyebrow-line {
    width: 24px;
  }

  .dest-head__title {
    margin-top: 14px;
    font-size: 1.875rem;
  }

  .dest-head__title-en {
    font-size: 0.8125rem;
  }

  .dest-head__tagline {
    margin-top: 12px;
    font-size: 0.9375rem;
  }

  .dest-head__img {
    height: 220px;
  }

  .dest-facts {
    margin-top: 24px;
  }

  .dest-anchors {
    top: var(--header-height-mobile);
  }

  .dest-anchors__inner {
    gap: 24px;
    height: 52px;
    margin-inline: -16px;
    padding: 0 16px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .dest-anchors__inner::-webkit-scrollbar {
    display: none;
  }

  .dest-section {
    margin-top: 34px;
    padding-top: 24px;
    scroll-margin-top: calc(var(--header-height-mobile) + 56px);
  }

  .dest-h2 {
    font-size: 1.1875rem;
  }

  .dest-p {
    font-size: 0.875rem;
  }

  .tour-list,
  .dest-highlights,
  .dest-info {
    grid-template-columns: minmax(0, 1fr);
  }

  .tour-card__cover {
    width: 108px;
  }

  /* 移動端：圖集 / 攻略 / 相關目的地改為橫向滑動列表 */
  .dest-gallery,
  .guide-list,
  .related-list {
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

  .dest-gallery::-webkit-scrollbar,
  .guide-list::-webkit-scrollbar,
  .related-list::-webkit-scrollbar {
    display: none;
  }

  .guide-list > li,
  .related-list > li {
    flex: 0 0 78%;
    scroll-snap-align: start;
  }

  .dest-gallery img {
    flex: 0 0 78%;
    width: 78%;
    scroll-snap-align: start;
  }
}

@media (max-width: 480px) {
  .dest-head__actions {
    gap: 14px;
  }

  .dest-head__actions .btn {
    width: 100%;
    justify-content: center;
  }
}

/* 大螢幕（75% 視口 > 容器上限 1280px 時）：內容區與頂部導航同寬 */
@media (min-width: 1707px) {
  .dest-detail .container {
    width: 75%;
    max-width: none;
    padding: 0;
  }
}
</style>
