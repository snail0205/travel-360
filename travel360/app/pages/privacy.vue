<template>
  <div class="legal-page">
    <!-- 頁面標題：背景圖 + 深色遮罩，沿用站點 Hero 樣式 -->
    <section class="page-hero">
      <NuxtImg
        class="page-hero__bg"
        :src="doc.heroImage"
        :alt="doc.heroImageAlt"
        format="webp"
        :width="1536"
        :height="414"
        sizes="xs:100vw sm:100vw md:100vw lg:100vw xl:100vw xxl:100vw"
        loading="eager"
        fetchpriority="high"
        :preload="{ fetchPriority: 'high' }"
      />
      <div class="page-hero__shade" aria-hidden="true" />

      <div class="page-hero__inner container">
        <h1 class="page-title">{{ doc.title }}</h1>
        <p class="page-subtitle">{{ doc.subtitle }}</p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <UBreadcrumb :items="breadcrumbItems" class="crumbs" />

        <article class="legal">
          <p class="legal__meta">最後更新：{{ updatedLabel }}</p>

          <section v-for="(section, i) in doc.sections" :key="`s-${i}`" class="legal__block">
            <h2 class="legal__h2">{{ section.heading }}</h2>
            <!-- 受控富文本：後台入庫前已經 sanitize-html 白名單清洗 -->
            <div class="legal__html" v-html="section.html" />
          </section>

          <div class="legal__contact">
            <h2 class="legal__h2">聯絡我們</h2>
            <p class="legal__p">
              如閣下希望查閱、更正或刪除個人資料，或對本隱私政策有任何疑問，歡迎透過以下方式聯絡我們。
            </p>
            <ul class="legal__contact-list">
              <li>
                <UIcon name="i-lucide-mail" class="legal__contact-icon" />
                <span>電郵：<a href="mailto:info@t360.com.hk">info@t360.com.hk</a></span>
              </li>
              <li>
                <UIcon name="i-lucide-phone" class="legal__contact-icon" />
                <span>報名熱線：<a href="tel:21277577">2127 7577</a></span>
              </li>
              <li>
                <UIcon name="i-lucide-message-circle" class="legal__contact-icon" />
                <span>WhatsApp 報名查詢：852 6737 4688</span>
              </li>
            </ul>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { LegalPageDoc } from '~~/shared/cms/pages'
import { formatLegalDate } from '~~/shared/cms/pages'
import { privacyPage } from '~/data/pages'

const siteUrl = String(useRuntimeConfig().public.siteUrl)

// 內容優先取 CMS 已發佈文檔，未初始化時回退 app/data/pages.ts 的內建文案
const { page } = useCmsPage('privacy')
const doc = computed<LegalPageDoc>(() => (page.value?.template === 'legal' ? page.value : privacyPage))
const updatedLabel = computed(() => formatLegalDate(doc.value.updateDate))

const breadcrumbItems = [
  { label: '首頁', to: '/' },
  { label: '隱私政策', to: '/privacy' }
]

useHead({
  title: () => doc.value.seo.title || '隱私政策 | 旅遊360',
  script: [
    {
      type: 'application/ld+json',
      innerHTML: jsonLdGraph([
        breadcrumbSchema(siteUrl, [
          { label: '首頁', to: '/' },
          { label: '隱私政策' }
        ])
      ])
    }
  ]
})

useSeoMeta({
  description: () => doc.value.seo.description
})
</script>

<style scoped>
.page-hero {
  position: relative;
  overflow: hidden;
  color: #fff;
  padding: 72px 0 48px;
  background: #10233d;
}

.page-hero__bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 15%;
}

.page-hero__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(6, 18, 36, 0.58) 0%,
    rgba(6, 18, 36, 0.32) 45%,
    rgba(6, 18, 36, 0.68) 100%
  );
}

.page-hero__inner {
  position: relative;
  z-index: 1;
}

.page-title {
  font-size: 2.25rem;
  font-weight: 800;
  margin-bottom: 8px;
  text-align: center;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.35);
}

.page-subtitle {
  font-size: 1rem;
  color: rgba(255, 255, 255, 0.88);
  text-align: center;
}

.crumbs {
  margin-bottom: 24px;
}

/* ===== 政策內文 ===== */
.legal {
  max-width: 900px;
  margin: 0 auto;
  padding: 40px 44px;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.legal__meta {
  padding-bottom: 20px;
  border-bottom: 1px solid var(--color-border);
  font-size: 0.8125rem;
  color: var(--color-text-light);
}

.legal__block {
  margin-top: 28px;
}

.legal__h2 {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--color-text);
}

.legal__p {
  margin-top: 10px;
  font-size: 0.9375rem;
  line-height: 1.9;
  color: var(--color-text-light);
}

.legal__list {
  margin-top: 10px;
  padding-left: 22px;
  list-style: disc;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.9375rem;
  line-height: 1.9;
  color: var(--color-text-light);
}

/* 受控富文本正文（v-html 內容不帶 scoped 屬性，需用 :deep 命中） */
.legal__html :deep(p) {
  margin-top: 10px;
  font-size: 0.9375rem;
  line-height: 1.9;
  color: var(--color-text-light);
}

.legal__html :deep(ul),
.legal__html :deep(ol) {
  margin-top: 10px;
  padding-left: 22px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.9375rem;
  line-height: 1.9;
  color: var(--color-text-light);
}

.legal__html :deep(ul) {
  list-style: disc;
}

.legal__html :deep(ol) {
  list-style: decimal;
}

.legal__html :deep(a) {
  font-weight: 700;
  color: var(--color-primary);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.legal__html :deep(h3) {
  margin-top: 16px;
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-text);
}

.legal__contact {
  margin-top: 36px;
  padding-top: 24px;
  border-top: 1px solid var(--color-border);
}

.legal__contact-list {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 0.9375rem;
  color: var(--color-text-light);
}

.legal__contact-list li {
  display: flex;
  align-items: center;
  gap: 8px;
}

.legal__contact-icon {
  flex-shrink: 0;
  width: 1em;
  height: 1em;
  color: var(--color-primary);
}

.legal__contact-list a {
  font-weight: 700;
  color: var(--color-primary);
}

@media (max-width: 768px) {
  .page-hero {
    padding: 40px 0 30px;
  }

  .page-title {
    font-size: 1.625rem;
  }

  .page-subtitle {
    font-size: 0.875rem;
  }

  .crumbs {
    margin-bottom: 18px;
  }

  .section {
    padding: 36px 0;
  }

  .legal {
    padding: 26px 20px;
  }

  .legal__meta {
    padding-bottom: 16px;
  }

  .legal__block {
    margin-top: 22px;
  }

  .legal__h2 {
    font-size: 1.0625rem;
  }

  .legal__p,
  .legal__list,
  .legal__html :deep(p),
  .legal__html :deep(ul),
  .legal__html :deep(ol) {
    font-size: 0.875rem;
    line-height: 1.9;
  }

  .legal__contact {
    margin-top: 28px;
    padding-top: 20px;
  }

  .legal__contact-list {
    font-size: 0.875rem;
  }
}

@media (max-width: 480px) {
  .page-hero {
    padding: 32px 0 26px;
  }

  .page-title {
    font-size: 1.5rem;
  }

  .section {
    padding: 28px 0;
  }

  .legal {
    padding: 22px 16px;
    border-radius: var(--radius-md);
  }

  .legal__list {
    padding-left: 18px;
  }

  /* 圖示與多行文字對齊 */
  .legal__contact-list li {
    align-items: flex-start;
  }

  .legal__contact-icon {
    margin-top: 0.35em;
  }
}
</style>
