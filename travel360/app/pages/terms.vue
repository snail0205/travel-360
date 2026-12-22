<template>
  <div class="legal-page">
    <!-- 頁面標題：背景圖 + 深色遮罩，沿用站點 Hero 樣式 -->
    <section class="page-hero">
      <NuxtImg
        class="page-hero__bg"
        src="/images/carousel-5.webp"
        alt="旅遊360 用戶協議"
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
        <h1 class="page-title">用戶協議</h1>
        <p class="page-subtitle">使用旅遊360 網站及旅遊服務前，請先細閱以下條款</p>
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
              如閣下對本用戶協議有任何疑問，歡迎透過以下方式與我們的客戶服務部聯絡。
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
  { label: '用戶協議', to: '/terms' }
]

const sections = [
  {
    title: '一、總則',
    paragraphs: [
      '本用戶協議（以下簡稱「本協議」）由旅遊360（以下簡稱「本公司」、「我們」）訂立，適用於閣下使用本公司網站、應用程式及相關旅遊服務。',
      '閣下瀏覽本網站或使用我們的服務，即表示已閱讀、理解並同意受本協議約束。如閣下不同意本協議的任何內容，請停止使用本網站及相關服務。本公司為香港註冊的持牌旅行代理商（旅行代理商牌照號碼：354516）。'
    ]
  },
  {
    title: '二、服務範圍',
    paragraphs: [
      '本公司提供旅遊相關的綜合服務，包括但不限於旅行團、自由行套票、景點門票、交通票務、簽證代辦、企業獎勵旅遊及研學行程等。',
      '具體服務內容、價格及出發安排，一概以本公司網站、宣傳品或客戶服務人員之最終確認為準。'
    ]
  },
  {
    title: '三、帳戶與資料',
    paragraphs: [
      '部分服務可能需要閣下註冊帳戶或提供個人資料。閣下須確保所提供的資料真實、準確、完整及最新，並妥善保管帳戶及密碼，就經由閣下帳戶所進行的一切活動負責。',
      '我們如何收集、使用及保護閣下的個人資料，詳見我們的《隱私政策》。'
    ]
  },
  {
    title: '四、預訂、付款與確認',
    list: [
      '閣下透過本網站或客戶服務提交的預訂，須待本公司確認並收到全數或指定金額之付款後方為生效。',
      '本公司接受之付款方式以網站或職員所示為準；任何銀行或第三方支付平台之手續費由閣下承擔。',
      '預訂一經確認，恕不接受隨意更改或轉讓；如需更改，須視乎供應商政策並可能收取額外費用。'
    ]
  },
  {
    title: '五、價格、稅費與匯率',
    paragraphs: [
      '本網站所示價格一般以港幣計算，並可能因供應商調整、匯率波動、燃油附加費或稅項變動而更改。價格以預訂確認時之最終報價為準。',
      '如因系統或人為錯誤導致價格或資料顯示不準確，本公司保留更正或取消相關訂單之權利。'
    ]
  },
  {
    title: '六、行程變更、取消與退款',
    list: [
      '行程、航班、酒店及交通安排可能因供應商、天氣、交通或其他不可控因素而調整，本公司會盡早通知並作出合理替代安排。',
      '取消及退款須依相關產品之條款及供應商政策處理；部分特價或即時確認產品可能不設退款。',
      '已產生之簽證費、門票、酒店訂金等不可退還費用，於取消時不予退還。'
    ]
  },
  {
    title: '七、旅遊證件、簽證與健康要求',
    paragraphs: [
      '閣下須自行確保持有有效之旅遊證件（如護照、身份證、回鄉證等）、所需簽證，並符合目的地之入境、健康及防疫要求。',
      '因證件或簽證問題，或未符合入境要求而被拒登機或拒絕入境，所引致之損失及費用，本公司概不負責。'
    ]
  },
  {
    title: '八、旅遊保險',
    paragraphs: [
      '本公司強烈建議閣下於出發前自行購買合適的旅遊保險，以涵蓋醫療、行李、航班延誤、行程取消等風險。',
      '本公司可就特定行程提供保險資訊或協助，惟保險保障範圍及理賠責任由保險公司承擔。'
    ]
  },
  {
    title: '九、客戶責任與行為守則',
    list: [
      '閣下應遵守目的地之法律法規、當地習俗及領隊／導遊之合理指示。',
      '閣下不得利用本網站或服務從事任何違法、侵權、欺詐或干擾他人之行為。',
      '閣下須就因其個人行為對本公司或第三方造成之損失承擔責任。'
    ]
  },
  {
    title: '十、知識產權',
    paragraphs: [
      '本網站所載之文字、圖片、標誌、版面設計及資料，均屬本公司或相關權利人所有，受版權及商標法保護。未經事先書面同意，不得複製、轉載、修改或作商業用途。'
    ]
  },
  {
    title: '十一、責任限制與免責',
    list: [
      '本網站及服務按「現況」提供，本公司不保證網站運作不受干擾或全無錯誤。',
      '對於因航空公司、酒店、交通營運商、供應商或其他第三方之行為或疏忽所引致之損失，本公司僅在作為旅行代理商之合理責任範圍內協助處理。',
      '在法律允許的最大範圍內，本公司就任何間接、附帶或衍生性損失不承擔責任。'
    ]
  },
  {
    title: '十二、不可抗力',
    paragraphs: [
      '因天災、戰爭、恐怖襲擊、疫情、政府行為、罷工或其他超出本公司合理控制之事件（不可抗力）導致服務延誤、更改或無法履行，本公司不承擔違約責任，並會盡力協助閣下減低影響。'
    ]
  },
  {
    title: '十三、第三方連結與服務',
    paragraphs: [
      '本網站可能載有第三方網站或服務之連結，該等內容由第三方提供及負責，本公司不對其內容、準確性及安全性負責。'
    ]
  },
  {
    title: '十四、服務終止與變更',
    paragraphs: [
      '本公司保留隨時新增、修改、暫停或終止任何服務之權利，並會於網站作出合理通知（如適用）。'
    ]
  },
  {
    title: '十五、適用法律與爭議解決',
    paragraphs: [
      '本協議受香港特別行政區法律管轄並據此解釋。因本協議或服務所產生之爭議，雙方應先友好協商解決；協商不果者，提交香港有管轄權之法院處理。'
    ]
  },
  {
    title: '十六、協議更新',
    paragraphs: [
      '本公司可不時更新本協議，更新後之版本將於本網站公布並即時生效。閣下於更新後繼續使用本網站或服務，即視為接受經修訂之協議。'
    ]
  }
]

useHead({
  title: '用戶協議 | 旅遊360',
  script: [
    {
      type: 'application/ld+json',
      innerHTML: jsonLdGraph([
        breadcrumbSchema(siteUrl, [
          { label: '首頁', to: '/' },
          { label: '用戶協議' }
        ])
      ])
    }
  ]
})

useSeoMeta({
  description: '旅遊360 用戶協議：說明使用本公司網站及旅遊服務時的預訂、付款、行程變更、取消退款、責任限制及適用法律等條款。'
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

/* ===== 條款內文 ===== */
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
