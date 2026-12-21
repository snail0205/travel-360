<template>
  <div class="faq-page">
    <!-- 頁面標題 -->
    <div class="page-hero">
      <div class="container">
        <h1 class="page-title">常見問題</h1>
        <p class="page-subtitle">報名預訂、付款安排、行程變動、證件保險與售後服務，一次看清</p>
        <p class="page-note">本頁為示範內容，實際報名、付款及行程安排以客服確認為準。</p>
      </div>
    </div>

    <FaqSection class="section" :groups="faqGroups" />
  </div>
</template>

<script setup lang="ts">
import { faqGroups, faqs } from '~/data/faqs'

const siteUrl = String(useRuntimeConfig().public.siteUrl)

// 結構化資料：FAQPage（Google 富媒體搜尋結果）＋ BreadcrumbList（首頁 > 常見問題）
// 後期要擴充欄位（如 dateModified、author）時，直接改這個物件即可
const faqPageSchema = {
  '@type': 'FAQPage',
  mainEntity: faqs.map(faq => ({
    '@type': 'Question',
    name: faq.q,
    acceptedAnswer: {
      '@type': 'Answer',
      text: faq.a.join('\n')
    }
  }))
}

useHead({
  title: '常見問題 | 旅遊360',
  script: [
    {
      type: 'application/ld+json',
      innerHTML: jsonLdGraph([
        faqPageSchema,
        breadcrumbSchema(siteUrl, [
          { label: '首頁', to: '/' },
          { label: '常見問題' }
        ])
      ])
    }
  ]
})

useSeoMeta({
  description: '旅遊360 常見問題：報名及預訂流程、付款安排、出團通知、更改轉名與退款、颱風及黑雨安排、旅遊保險、證件要求，以及企業學校私人包團查詢。'
})
</script>

<style scoped>
.page-hero {
  background: linear-gradient(135deg, var(--color-primary), var(--color-primary-dark));
  color: #fff;
  padding: 48px 0;
}

.page-title {
  font-size: 2.25rem;
  font-weight: 800;
  margin-bottom: 8px;
  text-align: center;
}

.page-subtitle {
  font-size: 1rem;
  opacity: 0.9;
}

.page-note {
  margin-top: 8px;
  font-size: 0.8125rem;
  opacity: 0.82;
}

@media (max-width: 768px) {
  .page-title {
    font-size: 1.625rem;
  }
}
</style>
