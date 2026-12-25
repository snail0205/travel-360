<template>
  <div class="about-page">
    <!-- Hero：品牌扉頁（左側圖文 + 右側目的地照片） -->
    <section class="about-hero">
      <div class="container about-hero__inner">
        <div class="about-hero__content">

          <NuxtImg
            class="about-hero__logo"
            src="/images/travel-360-logo.webp"
            alt="旅遊360 Travel 360 · 灃順集團"
            width="808"
            height="441"
            sizes="220px"
            loading="eager"
            fetchpriority="high"
          />

          <h1 class="about-hero__title">{{ doc.hero.title }}</h1>
          <p class="about-hero__lead">{{ doc.hero.lead }}</p>

          <ul class="about-hero__facts">
            <li v-for="fact in doc.hero.facts" :key="fact.label">
              <strong>{{ fact.value }}</strong>
              <span>{{ fact.label }}</span>
            </li>
          </ul>

          <div class="about-hero__actions">
            <NuxtLink :to="doc.hero.primary.to" class="btn btn-primary">
              {{ doc.hero.primary.label }}
              <UIcon name="i-lucide-arrow-right" />
            </NuxtLink>
            <NuxtLink :to="doc.hero.secondary.to" class="about-hero__link">
              {{ doc.hero.secondary.label }}
              <UIcon name="i-lucide-chevron-right" />
            </NuxtLink>
          </div>
        </div>

        <figure class="about-hero__media">
          <NuxtImg
            class="about-hero__img"
            :src="doc.hero.image"
            :alt="doc.hero.imageAlt"
            format="webp"
            width="3840"
            height="2484"
            sizes="(max-width: 1024px) 100vw, 540px"
            loading="eager"
            fetchpriority="high"
          />
          <figcaption class="about-hero__caption">
            <span aria-hidden="true">—</span>
            {{ doc.hero.caption }}
          </figcaption>
        </figure>
      </div>
    </section>

    <!-- 公司介紹 -->
    <section class="section">
      <div class="container">
        <UBreadcrumb :items="breadcrumbItems" class="crumbs" />

        <div class="intro">
          <div class="intro__text">
            <h2 class="about-h2">{{ doc.intro.heading }}</h2>
            <p v-for="(text, i) in doc.intro.paragraphs" :key="`p-${i}`">{{ text }}</p>

            <ul class="intro__points">
              <li v-for="point in doc.intro.points" :key="point">
                <UIcon name="i-lucide-badge-check" class="intro__point-icon" />
                <span>{{ point }}</span>
              </li>
            </ul>
          </div>

          <figure class="intro__media">
            <NuxtImg
              class="intro__image"
              :src="doc.intro.image"
              :alt="doc.intro.imageAlt"
              width="1536"
              height="2048"
              sizes="(max-width: 1024px) 100vw, 420px"
              format="webp"
              loading="lazy"
            />
            <figcaption class="intro__caption">{{ doc.intro.caption }}</figcaption>
          </figure>
        </div>
      </div>
    </section>

    

    <!-- 發展里程碑 -->
    <section class="section">
      <div class="container">
        <h2 class="about-h2 about-h2--center">{{ doc.milestones.heading }}</h2>
        <p class="about-lead">{{ doc.milestones.lead }}</p>

        <ol class="timeline">
          <li v-for="(item, idx) in doc.milestones.items" :key="item.title" class="timeline__item">
            <span class="timeline__dot">{{ String(idx + 1).padStart(2, '0') }}</span>
            <div class="timeline__body">
              <span class="timeline__tag">{{ item.tag }}</span>
              <h3 class="timeline__title">{{ item.title }}</h3>
              <p class="timeline__desc">{{ item.desc }}</p>
            </div>
          </li>
        </ol>
      </div>
    </section>

    <!-- 回顧及展望 -->
    <section class="section section-alt">
      <div class="container">
        <div class="journey">
          <h2 class="journey__title">
            {{ doc.journey.title }}
            <span class="journey__en" aria-hidden="true">{{ doc.journey.titleEn }}</span>
          </h2>

          <div class="journey__body">
            <p v-for="(text, i) in doc.journey.paragraphs" :key="`j-${i}`">{{ text }}</p>
            <p>
              {{ doc.journey.contactNote }}<br>
              電郵：<a class="journey__mail" :href="`mailto:${doc.journey.email}`">{{ doc.journey.email }}</a>
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- 分行網絡 + 聯絡我們 -->
    <section class="section section-alt">
      <div class="container">
        <div class="cta">
          <div class="cta__text">
            <h2 class="about-h2">{{ doc.cta.heading }}</h2>
            <p>{{ doc.cta.text }}</p>

            <div class="cta__actions">
              <NuxtLink :to="doc.cta.primary.to" class="btn btn-primary">
                <UIcon name="i-lucide-map-pin" />
                {{ doc.cta.primary.label }}
              </NuxtLink>
              <a :href="`tel:${doc.cta.hotlineTel}`" class="btn btn-outline" data-track-placement="about-hotline">
                <UIcon name="i-lucide-phone" />
                {{ doc.cta.hotlineLabel }}
              </a>
            </div>
          </div>

          <a
            class="cta__whatsapp"
            :href="whatsappHref"
            target="_blank"
            rel="noopener noreferrer"
            data-track-placement="about-whatsapp"
          >
            <NuxtImg src="/images/whatsapp-link.webp" alt="WhatsApp 報名" width="48" height="48" sizes="40px" loading="lazy" />
            <span class="cta__whatsapp-text">
              {{ doc.cta.whatsappLabel }}
              <strong>{{ doc.cta.whatsappNumber }}</strong>
            </span>
          </a>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { AboutPageDoc } from '~~/shared/cms/pages'
import { aboutPage } from '~/data/pages'

const siteUrl = String(useRuntimeConfig().public.siteUrl)

// 內容優先取 CMS 已發佈文檔，未初始化時回退 app/data/pages.ts 的內建文案
const { page } = useCmsPage('about-us')
const doc = computed<AboutPageDoc>(() => (page.value?.template === 'about' ? page.value : aboutPage))

// WhatsApp 報名連結：號碼與招呼語可在後台維護
const whatsappHref = computed(() => {
  const digits = doc.value.cta.whatsappNumber.replace(/\D/g, '')
  if (!digits) return ''
  const greeting = doc.value.cta.whatsappGreeting
  return greeting ? `https://wa.me/${digits}?text=${encodeURIComponent(greeting)}` : `https://wa.me/${digits}`
})

const breadcrumbItems = [
  { label: '首頁', to: '/' },
  { label: '關於我們', to: '/about-us' }
]

useHead({
  title: () => doc.value.seo.title || '關於我們 | 旅遊360',
  // 結構化資料：麵包屑 + 旅行社品牌實體（與首頁共用同一 @id）
  script: [
    {
      type: 'application/ld+json',
      innerHTML: jsonLdGraph([
        breadcrumbSchema(siteUrl, [
          { label: '首頁', to: '/' },
          { label: '關於我們' }
        ]),
        travelAgencySchema(siteUrl)
      ])
    }
  ]
})

useSeoMeta({
  description: () => doc.value.seo.description
})
</script>

<style scoped>
/* ===== Hero：品牌扉頁 ===== */
.about-hero {
  background: var(--color-bg-white);
  border-bottom: 1px solid var(--color-border);
}

.about-hero__inner {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 500px;
  align-items: center;
  gap: 64px;
  padding-top: 56px;
  padding-bottom: 56px;
}

.about-hero__eyebrow {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: var(--color-text-light);
}

.about-hero__eyebrow-line {
  width: 32px;
  height: 2px;
  background: var(--color-primary);
}

.about-hero__logo {
  display: block;
  width: 200px;
  height: auto;
  margin-top: 22px;
}

.about-hero__title {
  margin-top: 18px;
  font-size: clamp(2.25rem, 3.4vw, 3rem);
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.02em;
  color: var(--color-text);
}

.about-hero__lead {
  max-width: 480px;
  margin-top: 18px;
  font-size: 1rem;
  line-height: 1.9;
  color: var(--color-text-light);
}

.about-hero__facts {
  display: flex;
  gap: 40px;
  margin-top: 28px;
  padding-top: 22px;
  border-top: 1px solid var(--color-border);
}

.about-hero__facts li {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.about-hero__facts strong {
  font-size: 1.375rem;
  font-weight: 800;
  line-height: 1.2;
  color: var(--color-primary);
}

.about-hero__facts span {
  font-size: 0.75rem;
  color: var(--color-text-light);
}

.about-hero__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 24px;
  margin-top: 30px;
}

.about-hero__actions .btn :deep(.iconify) {
  width: 1.1em;
  height: 1.1em;
}

.about-hero__link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-primary);
  transition: var(--transition);
}

.about-hero__link:hover {
  gap: 8px;
}

.about-hero__media {
  margin: 0;
}

.about-hero__img {
  display: block;
  width: 100%;
  height: 440px;
  object-fit: cover;
  border-radius: var(--radius-lg);
}

.about-hero__caption {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  color: var(--color-text-light);
}

.about-hero__caption span {
  color: var(--color-primary);
}

.section-alt {
  background: #fff;
}

/* 頁尾上方有 80px 外距（AppFooter 的 margin-top）會露出 body 灰底，
   這裡補一段等高的白底，讓頁面與頁尾無縫銜接 */
.about-page::after {
  content: '';
  display: block;
  height: 80px;
  margin-bottom: -80px;
  background: var(--color-bg-white);
}

.crumbs {
  margin-bottom: 28px;
}

/* ===== 共用標題 ===== */
.about-h2 {
  font-size: 1.625rem;
  font-weight: 700;
  line-height: 1.4;
  color: var(--color-text);
}

.about-h2--center {
  text-align: center;
}

.about-lead {
  max-width: 660px;
  margin: 12px auto 0;
  text-align: center;
  font-size: 0.9375rem;
  line-height: 1.8;
  color: var(--color-text-light);
}

/* ===== 公司介紹 ===== */
.intro {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 44px;
  align-items: start;
}

.intro__text p {
  margin-top: 16px;
  font-size: 0.9375rem;
  line-height: 2;
  color: var(--color-text-light);
  text-align: justify;
}

.intro__points {
  margin-top: 22px;
  display: grid;
  gap: 10px;
}

.intro__points li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 0.9375rem;
  line-height: 1.7;
  color: var(--color-text);
}

.intro__point-icon {
  flex-shrink: 0;
  width: 1em;
  height: 1em;
  margin-top: 0.35em;
  color: var(--color-success);
}

.intro__media {
  position: relative;
  margin: 0;
  border-radius: var(--radius-lg);
  overflow: hidden;
  box-shadow: var(--shadow-md);
}

.intro__image {
  display: block;
  width: 100%;
  aspect-ratio: 3 / 4;
  object-fit: cover;
}

.intro__caption {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 28px 18px 14px;
  font-size: 0.8125rem;
  color: #fff;
  background: linear-gradient(180deg, rgba(6, 18, 36, 0), rgba(6, 18, 36, 0.78));
}

/* ===== 發展里程碑（中軸奇偶交錯時間軸） ===== */
.timeline {
  position: relative;
  max-width: 900px;
  margin: 48px auto 0;
  list-style: none;
}

/* 貫穿的中軸線 */
.timeline::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 6px;
  bottom: 6px;
  width: 2px;
  transform: translateX(-50%);
  background: var(--color-border);
}

.timeline__item {
  position: relative;
  width: 50%;
  padding-right: 56px;
  padding-bottom: 48px;
  text-align: right;
}

.timeline__item:last-child {
  padding-bottom: 0;
}

/* 偶數項置於右側 */
.timeline__item:nth-child(even) {
  margin-left: 50%;
  padding-right: 0;
  padding-left: 56px;
  text-align: left;
}

/* 編號節點：落在中軸線上 */
.timeline__dot {
  position: absolute;
  top: 2px;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--color-primary);
  color: #fff;
  font-size: 0.8125rem;
  font-weight: 700;
  box-shadow: 0 0 0 4px var(--color-primary-light);
}

.timeline__item:nth-child(odd) .timeline__dot {
  right: -15px;
}

.timeline__item:nth-child(even) .timeline__dot {
  left: -15px;
}

/* 內容：去掉白底卡片，直接呈現文字 */
.timeline__body {
  padding-top: 4px;
}

.timeline__tag {
  display: inline-block;
  padding: 3px 10px;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--color-primary);
  background: var(--color-primary-light);
  border-radius: 999px;
}

.timeline__title {
  margin-top: 10px;
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--color-text);
}

.timeline__desc {
  margin-top: 6px;
  font-size: 0.875rem;
  line-height: 1.8;
  color: var(--color-text-light);
}

/* ===== 回顧及展望 ===== */
.journey {
  max-width: 880px;
  margin: 0 auto;
}

.journey__title {
  text-align: center;
  font-size: 1.75rem;
  font-weight: 700;
  line-height: 1.3;
  color: var(--color-primary);
}

.journey__en {
  display: block;
  margin-top: 8px;
  font-size: 1.0625rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--color-border);
}

.journey__body {
  margin-top: 30px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  font-size: 1rem;
  line-height: 2;
  color: var(--color-text);
}

.journey__mail {
  font-weight: 700;
  color: var(--color-primary);
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* ===== 分行 + 聯絡 CTA ===== */
.cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 32px;
  padding: 40px;
  border-radius: var(--radius-xl);
  background: linear-gradient(135deg, var(--color-primary-light), #ffffff);
  border: 1px solid var(--color-border);
}

.cta__text {
  max-width: 640px;
}

.cta__text p {
  margin-top: 14px;
  font-size: 0.9375rem;
  line-height: 1.9;
  color: var(--color-text-light);
}

.cta__actions {
  margin-top: 22px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.cta__actions .btn :deep(.iconify) {
  width: 1.1em;
  height: 1.1em;
}

.cta__whatsapp {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px 24px;
  border-radius: var(--radius-lg);
  background: #fff;
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-sm);
  transition: var(--transition);
}

.cta__whatsapp:hover {
  box-shadow: var(--shadow-hover);
  transform: translateY(-2px);
}

.cta__whatsapp img {
  width: 40px;
  height: 40px;
  object-fit: contain;
}

.cta__whatsapp-text {
  display: flex;
  flex-direction: column;
  font-size: 0.8125rem;
  color: var(--color-text-light);
}

.cta__whatsapp-text strong {
  font-size: 1.125rem;
  font-weight: 800;
  color: #25d366;
}

/* ===== 響應式 ===== */
@media (max-width: 1024px) {
  .about-hero__inner {
    grid-template-columns: 1fr;
    gap: 28px;
    padding-top: 36px;
    padding-bottom: 36px;
  }

  .about-hero__media {
    max-width: 560px;
  }

  .about-hero__img {
    height: 280px;
  }

  .intro {
    grid-template-columns: 1fr;
    gap: 24px;
  }

  .intro__media {
    max-width: 460px;
  }

  .timeline__item {
    padding-bottom: 36px;
  }

  .cta {
    flex-direction: column;
    align-items: flex-start;
    padding: 26px;
  }

  .cta__whatsapp {
    width: 100%;
  }
}

@media (max-width: 768px) {
  /* 區塊上下留白收窄 */
  .section {
    padding: 36px 0;
  }

  .crumbs {
    margin-bottom: 20px;
  }

  /* Hero */
  .about-hero__eyebrow {
    gap: 10px;
    font-size: 0.6875rem;
    letter-spacing: 0.14em;
  }

  .about-hero__eyebrow-line {
    width: 24px;
  }

  .about-hero__logo {
    width: 148px;
    margin-top: 16px;
  }

  .about-hero__title {
    margin-top: 14px;
    font-size: 1.75rem;
  }

  .about-hero__lead {
    margin-top: 14px;
    font-size: 0.9375rem;
    line-height: 1.85;
  }

  .about-hero__facts {
    justify-content: space-between;
    gap: 12px;
    margin-top: 22px;
    padding-top: 18px;
  }

  .about-hero__facts strong {
    font-size: 1.125rem;
  }

  .about-hero__facts span {
    font-size: 0.6875rem;
  }

  .about-hero__actions {
    gap: 16px;
    margin-top: 24px;
  }

  .about-hero__actions .btn {
    width: 100%;
    justify-content: center;
  }

  .about-hero__img {
    height: 200px;
  }

  /* 共用標題 */
  .about-h2 {
    font-size: 1.375rem;
  }

  .about-lead {
    margin-top: 10px;
    font-size: 0.875rem;
  }

  /* 公司介紹 */
  .intro__text p {
    margin-top: 12px;
    font-size: 0.875rem;
    line-height: 1.9;
    /* 窄屏兩端對齊會產生過大間隙，改為靠左 */
    text-align: left;
  }

  .intro__points {
    margin-top: 18px;
  }

  .intro__points li {
    font-size: 0.875rem;
  }

  .intro__media {
    max-width: none;
  }

  /* 直幅照片改為 4:3，避免佔滿整個屏幕 */
  .intro__image {
    aspect-ratio: 4 / 3;
  }

  .intro__caption {
    padding: 22px 14px 12px;
    font-size: 0.75rem;
  }

  /* 里程碑：窄屏改為單側佈局，交錯排列難以閱讀 */
  .timeline {
    margin-top: 28px;
  }

  .timeline::before {
    left: 13px;
    transform: none;
  }

  .timeline__item,
  .timeline__item:nth-child(even) {
    width: 100%;
    margin-left: 0;
    padding-right: 0;
    padding-bottom: 28px;
    padding-left: 40px;
    text-align: left;
  }

  .timeline__item:nth-child(odd) .timeline__dot,
  .timeline__item:nth-child(even) .timeline__dot {
    left: 13px;
    right: auto;
    transform: translateX(-50%);
  }

  .timeline__dot {
    top: 0;
    width: 26px;
    height: 26px;
    font-size: 0.6875rem;
  }

  .timeline__title {
    margin-top: 8px;
    font-size: 1rem;
  }

  .timeline__desc {
    font-size: 0.8125rem;
  }

  /* 回顧及展望 */
  .journey__title {
    font-size: 1.5rem;
  }

  .journey__en {
    margin-top: 6px;
    font-size: 0.9375rem;
  }

  .journey__body {
    margin-top: 22px;
    gap: 12px;
    font-size: 0.875rem;
    line-height: 1.9;
  }

  /* 分行 CTA */
  .cta {
    padding: 22px 20px;
  }

  .cta__text p {
    margin-top: 10px;
    font-size: 0.875rem;
  }

  .cta__whatsapp {
    padding: 14px 16px;
  }
}

@media (max-width: 480px) {
  .about-hero__inner {
    padding-top: 28px;
    padding-bottom: 28px;
  }

  .about-hero__title {
    font-size: 1.5rem;
  }

  .about-hero__facts {
    flex-wrap: wrap;
    row-gap: 14px;
  }

  .about-hero__img {
    height: 168px;
  }

  .about-hero__caption {
    margin-top: 10px;
    font-size: 0.6875rem;
  }

  .timeline__item,
  .timeline__item:nth-child(even) {
    padding-left: 36px;
  }

  .timeline::before,
  .timeline__item:nth-child(odd) .timeline__dot,
  .timeline__item:nth-child(even) .timeline__dot {
    left: 11px;
  }

  /* 兩個行動入口改為上下堆疊、滿寬 */
  .cta__actions .btn {
    flex: 1 1 100%;
  }
}
</style>
