<template>
  <footer class="footer" :class="{ 'footer--tour-detail': isTourDetail }">
    <div class="container">
      <!-- 上半部：左側導航分欄 + 右側聯絡／社交 -->
      <div class="footer-main">
        <nav class="footer-nav" aria-label="頁尾導航">
          <div v-for="group in navGroups" :key="group.title" class="footer-col">
            <h4>{{ group.title }}</h4>
            <NuxtLink
              v-for="item in group.items"
              :key="item.label"
              :to="item.to"
              class="footer-link"
            >
              {{ item.label }}
            </NuxtLink>
          </div>
        </nav>

        <div class="footer-contact">
          <a
            v-for="c in contacts"
            :key="c.label"
            :href="c.href"
            class="contact-row"
            :data-track-placement="c.placement"
            v-bind="c.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {}"
          >
            <span class="contact-row__icon">
              <NuxtImg v-if="c.img" :src="c.img" :alt="c.label" width="40" height="40" sizes="28px" loading="lazy" />
              <UIcon v-else :name="c.icon ?? 'i-lucide-phone'" />
            </span>
            <span class="contact-row__label">{{ c.label }}</span>
            <span class="contact-row__value">{{ c.value }}</span>
          </a>

          <div class="footer-socials">
            <a
              v-for="social in socials"
              :key="social.name"
              :href="social.href"
              class="social"
              :aria-label="social.name"
              target="_blank"
              rel="noopener noreferrer"
            >
              <NuxtImg :src="social.icon" :alt="social.name" width="48" height="48" sizes="24px" loading="lazy" />
            </a>
          </div>
        </div>
      </div>

      <!-- 下半部：牌照／版權 · 品牌 Logo · 條款 -->
      <div class="footer-bottom">
        <div class="footer-bottom__legal">
          <p v-if="licenceNo">旅行代理商牌照號碼：{{ licenceNo }}</p>
          <p>{{ copyright }}</p>
          <p v-if="priceDisclaimer" class="footer-disclaimer">{{ priceDisclaimer }}</p>
        </div>

        <NuxtLink to="/" class="footer-bottom__logo" aria-label="旅遊360 首頁">
          <NuxtImg
            :src="logo"
            :alt="logoAlt"
            width="150"
            height="82"
            sizes="150px"
            loading="lazy"
          />
        </NuxtLink>

        <div class="footer-bottom__links">
          <NuxtLink to="/terms">《用戶協議》</NuxtLink>
          <NuxtLink to="/privacy">《隱私政策》</NuxtLink>
        </div>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
const route = useRoute()
const isTourDetail = computed(() => route.path.startsWith('/tour/'))

interface Contact {
  label: string
  value: string
  href: string
  /** 埋點入口位置標記 */
  placement: string
  img?: string
  icon?: string
}

const { global, footer } = useCmsChrome()

// 品牌資訊（CMS global；為空時回退內建）
const brand = computed(
  () =>
    (global.value?.brand ?? null) as
      | { copyright?: string; logo?: string; logoAlt?: string; footerLogo?: string; footerLogoAlt?: string; licenceNo?: string }
      | null
)
const copyright = computed(() => brand.value?.copyright || '© 2026 旅遊360 灃順集團 版權所有')
// 頁腳可單獨設定 Logo；留空時沿用桌面版 Logo
const logo = computed(
  () => brand.value?.footerLogo?.trim() || brand.value?.logo?.trim() || '/images/travel-360-logo.webp'
)
const logoAlt = computed(
  () =>
    brand.value?.footerLogoAlt?.trim() ||
    brand.value?.logoAlt?.trim() ||
    '旅遊360 Travel 360 · 灃順集團'
)
// 旅行社牌照號碼：獨立欄位（CMS 未填時回退既有牌照號）
const licenceNo = computed(() => brand.value?.licenceNo?.trim() || '354516')

// WhatsApp 報名連結沿用側邊欄既有參數
const whatsappHref =
  'https://api.whatsapp.com/send/?phone=85267374688&text=%E4%BD%A0%E5%A5%BD%EF%BC%8C%E6%88%91%E8%A6%81%E8%AB%AE%E8%A9%A2&type=phone_number&app_absent=0'

const fallbackContacts: Contact[] = [
  { label: 'WhatsApp 報名', value: '85267374688', href: whatsappHref, placement: 'footer-whatsapp', img: '/images/whatsapp-link.webp' },
  { label: '報名熱線', value: '2127 7577', href: 'tel:21277577', placement: 'footer-hotline', icon: 'i-lucide-phone' }
]

// 聯絡方式改讀 CMS global（WhatsApp → 圖示，其餘用圖標）
const contacts = computed<Contact[]>(() => {
  const list = global.value?.contacts ?? []
  if (!list.length) return fallbackContacts
  return list.map(c => ({
    label: c.name || c.label,
    value: c.label || c.number,
    href: c.href || '#',
    placement: `footer-${c.type}`,
    img: c.icon ?? undefined,
    icon: c.icon ? undefined : 'i-lucide-phone'
  }))
})

const fallbackSocials = [
  { name: 'Facebook', href: 'https://www.facebook.com/trave360', icon: '/images/facebook-icon.webp' },
  { name: 'YouTube', href: 'https://www.youtube.com/@360Travel-e1q', icon: '/images/youtube-icon.webp' },
  { name: 'Instagram', href: 'https://www.instagram.com/fusongroup360', icon: '/images/instagram-icon.webp' },
  // 舊站 WeChat 只有 '#'：佔位入口自動隱藏，不渲染
  { name: 'WeChat', href: '', icon: '/images/wechat-icon.webp' }
]

/** 只保留可用的外部連結（空值 / '#' 佔位一律隱藏） */
function isUsableSocialHref(href: string | undefined | null): boolean {
  const value = String(href ?? '').trim()
  return /^https?:\/\//i.test(value)
}

const socials = computed(() => {
  const list = global.value?.social ?? []
  const source = list.length
    ? list.map(s => ({ name: s.name, href: s.url, icon: s.icon }))
    : fallbackSocials
  return source.filter(s => isUsableSocialHref(s.href))
})

// 價格免責聲明：讀 CMS global.priceDisclaimer；後台未填時使用中性預設文案，避免無聲消失
const DEFAULT_PRICE_DISCLAIMER = '以上價格僅供參考，實際價格及團期以門店確認為準，如有調整恕不另行通知。'
const priceDisclaimer = computed(() => global.value?.priceDisclaimer?.trim() || DEFAULT_PRICE_DISCLAIMER)

// 導航分欄：沿用站內既有連結與分類
const fallbackNavGroups = [
  {
    title: '產品與服務',
    items: [
      { label: '旅行團', to: '/category' },
      { label: '中國長線', to: '/category?cat=china-long' },
      { label: '廣東短線', to: '/category?cat=guangdong' },
      { label: '亞洲旅遊', to: '/category?cat=asia' },
      { label: '長線團', to: '/category?cat=long-haul' },
      { label: '目的地專題', to: '/destination' },
      { label: '高鐵', to: '/high-speed-rail' }
    ]
  },
  {
    title: '服務項目',
    items: [
      { label: '廣東短線', to: '/#guangdong' },
      { label: '景點門票', to: '/category?cat=ticket' },
      { label: '簽證服務', to: '/category?cat=visa' },
      { label: '私人包團', to: '#' },
      { label: '商務考察', to: '#' }
    ]
  },
  {
    title: '關於我們',
    items: [
      { label: '公司簡介', to: '/about-us' },
      { label: '分行地址', to: '/branches' },
      { label: '加盟合作', to: '#' },
      { label: '加入我們', to: '#' },
      { label: '常見問題', to: '/faq' },
      { label: '聯絡我們', to: '#' }
    ]
  }
]

// 分欄改讀 CMS footer 模組；為空時回退內建
const navGroups = computed(() => {
  const groups = footer.value?.groups ?? []
  if (!groups.length) return fallbackNavGroups
  return groups.map(group => ({
    title: group.title,
    items: group.links.map(link => ({ label: link.label, to: link.to }))
  }))
})
</script>

<style scoped>
.footer {
  margin-top: 80px;
  background: #fff;
  border-top: 1px solid var(--color-border);
  color: var(--color-text-light);
}

/* ===== 上半部 ===== */
.footer-main {
  display: flex;
  justify-content: space-between;
  gap: 48px;
  padding: 48px 0 40px;
}

.footer-nav {
  display: flex;
  flex: 1;
  gap: 56px;
  min-width: 0;
}

.footer-col h4 {
  margin-bottom: 16px;
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--color-text);
}

.footer-link {
  display: block;
  padding: 5px 0;
  font-size: 0.8125rem;
  color: var(--color-text-light);
  transition: var(--transition);
}

.footer-link:hover {
  color: var(--color-primary);
  transform: translateX(3px);
}

/* 聯絡方式：WhatsApp 報名 / 報名熱線 */
.footer-contact {
  flex-shrink: 0;
  width: 330px;
}

.contact-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  transition: var(--transition);
}

.contact-row:hover {
  color: var(--color-primary);
}

.contact-row__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  font-size: 1.125rem;
  color: #25d366;
}

.contact-row__icon img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.contact-row__label {
  font-size: 0.875rem;
}

.contact-row__value {
  margin-left: auto;
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--color-text);
  white-space: nowrap;
}

/* 社交媒體 */
.footer-socials {
  display: flex;
  gap: 12px;
  margin-top: 20px;
}

.social img {
  display: block;
  width: 34px;
  height: 34px;
  object-fit: contain;
}

.social {
  border-radius: 50%;
  transition: var(--transition);
}

.social:hover {
  transform: translateY(-2px);
}

/* ===== 下半部 ===== */
.footer-bottom {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 24px;
  padding: 20px 0 28px;
  border-top: 1px solid var(--color-border);
}

.footer-bottom__legal {
  min-width: 0;
  font-size: 0.75rem;
  line-height: 1.6;
}

.footer-disclaimer {
  margin-top: 4px;
  color: var(--color-text-muted);
}

.footer-bottom__logo {
  justify-self: center;
}

.footer-bottom__logo img {
  display: block;
  height: 46px;
  width: auto;
}

.footer-bottom__links {
  justify-self: end;
  display: flex;
  gap: 12px;
  font-size: 0.75rem;
}

.footer-bottom__links a {
  transition: var(--transition);
}

.footer-bottom__links a:hover {
  color: var(--color-primary);
}

/* ===== 響應式 ===== */
@media (max-width: 1024px) {
  .footer-main {
    flex-direction: column;
    gap: 32px;
  }

  .footer-nav {
    flex-wrap: wrap;
    gap: 32px 40px;
  }

  .footer-col {
    flex: 1 1 28%;
  }

  .footer-contact {
    width: 100%;
    max-width: 420px;
  }
}

@media (max-width: 768px) {
  .footer-main {
    padding: 36px 0 28px;
  }

  .footer-nav {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 24px 16px;
  }

  /* 三欄並排需縮小字級，避免標題與長項目擠壓換行 */
  .footer-col h4 {
    margin-bottom: 12px;
    font-size: 0.8125rem;
  }

  .footer-link {
    padding: 4px 0;
    font-size: 0.75rem;
  }

  .footer-bottom {
    grid-template-columns: 1fr;
    justify-items: center;
    gap: 16px;
    text-align: center;
  }

  .footer-bottom__legal,
  .footer-bottom__links {
    justify-self: center;
  }

  .footer-bottom__logo {
    order: -1;
  }

  /* 產品詳情頁移動端不展示多欄網站頁尾，改用底部操作欄承載行動入口 */
  .footer--tour-detail {
    display: none;
  }
}
</style>
