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

          <h1 class="about-hero__title">關於旅遊360</h1>
          <p class="about-hero__lead">
            由香港出發，深耕本地、連繫全國。作為持牌旅行代理商，
            我們為個人及團體客戶安排每一段安心、值得回味的旅程。
          </p>

          <ul class="about-hero__facts">
            <li>
              <strong>2020</strong>
              <span>香港註冊成立</span>
            </li>
            <li>
              <strong>354516</strong>
              <span>旅行代理商牌照</span>
            </li>
            <li>
              <strong>12</strong>
              <span>全港分行網絡</span>
            </li>
          </ul>

          <div class="about-hero__actions">
            <NuxtLink to="/category" class="btn btn-primary">
              探索旅行團
              <UIcon name="i-lucide-arrow-right" />
            </NuxtLink>
            <NuxtLink to="/branches" class="about-hero__link">
              查看分行地址
              <UIcon name="i-lucide-chevron-right" />
            </NuxtLink>
          </div>
        </div>

        <figure class="about-hero__media">
          <NuxtImg
            class="about-hero__img"
            src="/images/beijing.webp"
            alt="旅遊360 中國長線 · 萬里長城"
            format="webp"
            width="3840"
            height="2484"
            sizes="(max-width: 1024px) 100vw, 540px"
            loading="eager"
            fetchpriority="high"
          />
          <figcaption class="about-hero__caption">
            <span aria-hidden="true">—</span>
            中國長線 · 萬里長城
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
            <h2 class="about-h2">公司介紹</h2>
            <p>
              旅遊360 是一家專業從事旅遊綜合服務的企業，於 2020 年 8 月在香港註冊成立，
              持有香港特別行政區頒發的合法旅行社牌照。公司總部設於香港，
              依托粵港澳大灣區的區位優勢，已在上海及全國多個重點城市設立分支機構，
              形成輻射內地與港澳的服務網絡。
            </p>
            <p>
              自成立以來，旅遊360 始終堅持以客戶為中心，秉承「讓旅遊回歸快樂的本質」的服務使命，
              為來自不同地區的個人及團體客戶提供一站式旅遊解決方案。作為華欽科技（納斯達克：CLPS）
              持股 35% 的參股公司，我們在數字化運營、智能管理及客戶數據分析等方面獲得強而有力的技術支持，
              持續提升服務效率與客戶體驗。
            </p>

            <ul class="intro__points">
              <li v-for="point in highlights" :key="point">
                <UIcon name="i-lucide-badge-check" class="intro__point-icon" />
                <span>{{ point }}</span>
              </li>
            </ul>
          </div>

          <figure class="intro__media">
            <NuxtImg
              class="intro__image"
              src="/images/travel360-group-photo.webp"
              alt="旅遊360 旅行團與團友出發合照"
              width="1536"
              height="2048"
              sizes="(max-width: 1024px) 100vw, 420px"
              format="webp"
              loading="lazy"
            />
            <figcaption class="intro__caption">旅遊360 旅行團實況 · 與團友同行的足跡</figcaption>
          </figure>
        </div>
      </div>
    </section>

    

    <!-- 發展里程碑 -->
    <section class="section">
      <div class="container">
        <h2 class="about-h2 about-h2--center">發展里程碑</h2>
        <p class="about-lead">由香港出發，連繫全國，一步步擴展服務版圖。</p>

        <ol class="timeline">
          <li v-for="(item, idx) in milestones" :key="item.title" class="timeline__item">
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
            回顧及展望
            <span class="journey__en" aria-hidden="true">OUR JOURNEY FORWARD</span>
          </h2>

          <div class="journey__body">
            <p>
              自 2020 年 8 月在香港註冊成立以來，旅遊360 由本地短線團起步，一步步把服務版圖由香港延伸至中國內地，
              並在上海及全國多個重點城市設立分支機構，形成輻射內地與港澳的服務網絡。一路走來，我們陪伴不同家庭與
              團體走過一段段旅程，每一張滿意的笑臉，都是我們繼續向前的動力。
            </p>
            <p>
              成為華欽科技我們在數字化運營、智能管理及客戶數據分析方面
              獲得強而有力的支持，將科技融入預訂、行程管理與客戶服務的每一個環節，持續提升服務效率與客戶體驗。
            </p>
            <p>
              展望未來，我們將繼續深耕香港市場，同時拓展內地與港澳的旅遊版圖，深化特色主題線路、私人包團，
              以及企業會獎與研學等項目，並不斷優化官方網站與會員服務，為客戶帶來更便捷、更貼心的旅遊體驗。
            </p>
            <p>
              旅遊360 將一如既往，秉持「讓旅遊回歸快樂的本質」的服務使命，用心做好旅程中的每個細節，
              與您一同探索世界，創造更多值得回味的旅程。
            </p>
            <p>
              我們誠邀各界有意推廣合作的公司或機構，與我們的推廣部洽談合作，攜手共創精彩旅程。<br>
              電郵：<a class="journey__mail" href="mailto:info@t360.com.hk">info@t360.com.hk</a>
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
            <h2 class="about-h2">全港分行網絡</h2>
            <p>
              旅遊360 於旺角、銅鑼灣、荃灣、屯門、大埔、觀塘、柴灣、天水圍、元朗、上水及石門等地
              設有 12 間分行，歡迎親臨門市或致電查詢報名。
            </p>

            <div class="cta__actions">
              <NuxtLink to="/branches" class="btn btn-primary">
                <UIcon name="i-lucide-map-pin" />
                查看分行地址
              </NuxtLink>
              <a href="tel:21277577" class="btn btn-outline" data-track-placement="about-hotline">
                <UIcon name="i-lucide-phone" />
                報名熱線 2127 7577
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
              WhatsApp 報名查詢
              <strong>85267374688</strong>
            </span>
          </a>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
const siteUrl = String(useRuntimeConfig().public.siteUrl)

// WhatsApp 報名連結：沿用頁尾既有參數
const whatsappHref =
  'https://api.whatsapp.com/send/?phone=85267374688&text=%E4%BD%A0%E5%A5%BD%EF%BC%8C%E6%88%91%E8%A6%81%E8%AB%AE%E8%A9%A2&type=phone_number&app_absent=0'

const breadcrumbItems = [
  { label: '首頁', to: '/' },
  { label: '關於我們', to: '/about-us' }
]

// 內容取自母公司（華欽科技 CLPS）對旅遊360 的官方介紹
const highlights = [
  '於 2020 年 8 月在香港註冊成立，持有香港合法旅行社牌照',
  '總部設於香港，依托粵港澳大灣區的區位優勢',
  '已在上海及全國多個重點城市設立分支機構',
]

const milestones = [
  { tag: '2020年8月', title: '植根香港', desc: '於香港註冊成立並取得旅行社牌照，公司總部設於香港。' },
  { tag: '資本賦能', title: '股東入股', desc: '成為華欽科技（納斯達克：CLPS）持股 35% 的參股公司，獲數字化運營與技術支持。' },
  { tag: '全國佈局', title: '網絡拓展', desc: '於上海及全國多個重點城市設立分支機構，形成輻射內地與港澳的服務網絡。' },
  { tag: '深耕本地', title: '全港分行', desc: '於全港設有 12 間分行，遍佈港九新界，服務個人及團體客戶。' }
]

useHead({
  title: '關於我們 | 旅遊360',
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
  description: '旅遊360 是一家專業從事旅遊綜合服務的企業，於 2020 年 8 月在香港註冊成立，持有香港合法旅行社牌照，為華欽科技（納斯達克：CLPS）持股 35% 的參股公司，提供出境遊、入境遊、港澳居民內地遊、會獎研學及交通票務等一站式服務。'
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
