<template>
  <div class="faq-page">
    <!-- 頁面標題 -->
    <div class="page-hero">
      <div class="container">
        <h1 class="page-title">常見問題</h1>
        <p class="page-subtitle">報名預訂、付款方式、行程變動、證件保險與售後服務，一次看清</p>
      </div>
    </div>

    <FaqSection class="section" :groups="faqGroups" />
  </div>
</template>

<script setup lang="ts">
import { faqGroups, faqs } from '~/data/faqs'

// FAQPage 結構化資料（Google 富媒體搜尋結果）
// 後期要擴充欄位（如 dateModified、author）時，直接改這個物件即可
const faqSchema = {
  '@context': 'https://schema.org',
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
      innerHTML: JSON.stringify(faqSchema)
    }
  ]
})

useSeoMeta({
  description: '旅遊360 常見問題：報名及預訂流程、付款方式（FPS／PayMe／信用卡）、出團通知、更改轉名與退款、颱風及黑雨安排、旅遊保險、證件要求，以及企業學校私人包團客製化服務。'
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

@media (max-width: 768px) {
  .page-title {
    font-size: 1.625rem;
  }
}
</style>
