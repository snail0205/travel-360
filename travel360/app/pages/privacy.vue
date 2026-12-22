<template>
  <div class="legal-page">
    <!-- 頁面標題：背景圖 + 深色遮罩，沿用站點 Hero 樣式 -->
    <section class="page-hero">
      <NuxtImg
        class="page-hero__bg"
        src="/images/carousel-5.webp"
        alt="旅遊360 隱私政策"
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
        <h1 class="page-title">隱私政策</h1>
        <p class="page-subtitle">我們如何收集、使用及保護您的個人資料</p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <UBreadcrumb :items="breadcrumbItems" class="crumbs" />

        <article class="legal">
          <p class="legal__meta">最後更新：2026 年 12 月 22 日</p>

          <section v-for="section in sections" :key="section.title" class="legal__block">
            <h2 class="legal__h2">{{ section.title }}</h2>
            <p v-for="(text, i) in section.paragraphs" :key="`p-${i}`" class="legal__p">
              {{ text }}
            </p>
            <ul v-if="section.list" class="legal__list">
              <li v-for="(item, i) in section.list" :key="`l-${i}`">{{ item }}</li>
            </ul>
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
const siteUrl = String(useRuntimeConfig().public.siteUrl)

const breadcrumbItems = [
  { label: '首頁', to: '/' },
  { label: '隱私政策', to: '/privacy' }
]

const sections = [
  {
    title: '一、引言',
    paragraphs: [
      '旅遊360（以下簡稱「本公司」、「我們」）重視閣下的個人資料私隱。本隱私政策說明我們如何收集、使用、儲存、分享及保護閣下的個人資料，以及閣下就個人資料所享有的權利。',
      '本政策依據香港《個人資料（私隱）條例》（香港法例第 486 章）及相關指引編製。閣下使用本網站及我們的旅遊服務，即表示同意本政策所述之資料處理方式。'
    ]
  },
  {
    title: '二、我們收集的個人資料',
    list: [
      '身份及聯絡資料：姓名、性別、出生日期、身份證／護照號碼、電話、電郵及通訊地址。',
      '旅遊及交易資料：預訂紀錄、行程及出發日期、同行旅客資料、付款及賬單資料。',
      '特殊需要資料：飲食偏好、醫療或無障礙支援需要（僅於閣下自願提供時收集）。',
      '網站使用資料：IP 位址、瀏覽器及裝置資訊、瀏覽紀錄等。'
    ]
  },
  {
    title: '三、收集個人資料的方式',
    paragraphs: [
      '我們可能透過以下途徑收集閣下的個人資料：本網站或應用程式的表格、客戶服務熱線、門市、WhatsApp 或電郵查詢、參與推廣活動或問卷調查，以及與本公司合作的供應商及代理。'
    ]
  },
  {
    title: '四、使用個人資料的目的',
    list: [
      '處理及確認預訂、出票、行程安排及相關通知。',
      '提供客戶服務、回應查詢及處理投訴。',
      '辦理簽證、保險及與供應商之必要安排。',
      '進行市場分析、服務優化及網站體驗改善。',
      '在取得閣下同意之情況下，發送推廣資訊。',
      '遵守法律、法規及監管要求。'
    ]
  },
  {
    title: '五、Cookies 及類似技術',
    paragraphs: [
      '本網站使用 Cookies 及類似技術，以維持登入狀態、記住偏好、分析網站流量及提供更適切的內容。',
      '閣下可透過瀏覽器設定管理或拒絕 Cookies，但部分功能可能因而無法正常運作。'
    ]
  },
  {
    title: '六、個人資料的分享與披露',
    paragraphs: [
      '我們不會出售閣下的個人資料。為完成旅遊服務，我們可能與下列人士分享必要的資料：'
    ],
    list: [
      '航空公司、酒店、交通及當地接待單位等供應商。',
      '處理付款的銀行及第三方支付平台。',
      '保險公司及簽證代辦機構。',
      '本公司之關聯公司（包括股東華欽科技 CLPS）。',
      '在法律要求下，向執法或監管機構披露。'
    ]
  },
  {
    title: '七、跨境資料轉移',
    paragraphs: [
      '因旅遊服務涉及不同地區，閣下的個人資料可能被轉移至香港以外的地方（例如行程目的地之供應商）。我們會採取合理措施，確保有關資料獲得適當保護。'
    ]
  },
  {
    title: '八、資料保安',
    paragraphs: [
      '我們採用合理之技術及管理措施（如存取控制、加密及權限管理）保護閣下的個人資料，防止未經授權或意外的存取、遺失、披露、修改或破壞。'
    ]
  },
  {
    title: '九、資料保留',
    paragraphs: [
      '我們僅在達成收集目的所需期間內保留閣下的個人資料，或按法律、會計及監管要求保留。當不再需要時，我們會安全地刪除或匿名化有關資料。'
    ]
  },
  {
    title: '十、查閱及更正個人資料的權利',
    paragraphs: [
      '根據《個人資料（私隱）條例》，閣下有權查閱、更正或要求刪除我們所持有有關閣下的個人資料，並可要求我們停止使用或提供資料副本。',
      '閣下可透過本政策末段之聯絡方式提出要求，我們會於合理時間內處理。'
    ]
  },
  {
    title: '十一、直接促銷',
    paragraphs: [
      '在未取得閣下同意前，我們不會將閣下的個人資料用於直接促銷。如閣下已同意接收推廣資訊，並希望日後停止接收，可隨時透過電郵或客戶服務熱線通知我們退出。'
    ]
  },
  {
    title: '十二、未成年人',
    paragraphs: [
      '本網站及服務主要面向成年人。如閣下未滿 18 歲，請在父母或監護人的同意及陪同下提供個人資料及使用我們的服務。'
    ]
  },
  {
    title: '十三、政策更新',
    paragraphs: [
      '我們可能不時修訂本隱私政策，最新版本將於本網站公布，並註明更新日期。'
    ]
  }
]

useHead({
  title: '隱私政策 | 旅遊360',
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
  description: '旅遊360 隱私政策：說明我們如何收集、使用、分享及保護您的個人資料，以及您查閱、更正及刪除個人資料的權利。'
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
  .legal__list {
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
